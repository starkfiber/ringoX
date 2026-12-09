import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {runProcess, findExecutable, projectPath, physicalFree, requireString, assertWritableTree} from './execution.mjs';
import {verifyTagMatches} from './rf2-bridge.mjs';

const file = fileURLToPath(import.meta.url);
const sibling = name => fileURLToPath(new URL(name, import.meta.url));
const hash = value => crypto.createHash('sha256').update(value).digest('hex');
const digestPattern = /^[a-f0-9]{64}$/;
const runPattern = /^[a-z0-9][a-z0-9-]{0,63}$/;
const channels = ['app-store-connect', 'mac-notary'];
const safeVersion = /^[0-9]+(?:\.[0-9]+){0,2}$/;
const maxArtifact = 4 * 1024 ** 3;
const stateFile = 'state.json';

function cleanFile(value) {
  requireString(value, 'file');
  if (!path.isAbsolute(value) || fs.realpathSync(value) !== value) throw Error('Use an absolute file path without symlinks');
  const st = fs.lstatSync(value);
  if (!st.isFile() || st.size > maxArtifact) throw Error('Expected a regular file within the 4 GiB artifact limit');
  return st;
}

export async function artifactDigest(filename) {
  cleanFile(filename);
  const fd = fs.openSync(filename, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW);
  try {
    const before = fs.fstatSync(fd, {bigint: true});
    const digest = crypto.createHash('sha256');
    let size = 0;
    for await (const part of fs.createReadStream(null, {fd, autoClose: false})) {
      size += part.length;
      if (size > maxArtifact) throw Error('Artifact grew beyond its limit');
      digest.update(part);
    }
    const after = fs.fstatSync(fd, {bigint: true});
    if (before.size !== after.size || before.mtimeNs !== after.mtimeNs ||
        before.ctimeNs !== after.ctimeNs || BigInt(size) !== before.size) throw Error('Artifact changed during hashing');
    return {sha256: digest.digest('hex'), bytes: size};
  } finally { fs.closeSync(fd); }
}

function archiveMetadata(archive) {
  const python = findExecutable('python3');
  const result = python && runProcess(python, [sibling('release-inspect.py'), archive], {timeout: 8000});
  if (!result?.ok) throw Error('Could not inspect a supported single-app IPA or ZIP export');
  return JSON.parse(result.stdout);
}

function profile(channel, env) {
  if (channel === 'mac-notary') {
    const name = env.RINGOX_NOTARY_PROFILE;
    return /^[\w .-]{1,80}$/.test(name ?? '') ? {name} : null;
  }
  const {RINGOX_ASC_KEY_ID: key, RINGOX_ASC_ISSUER: issuer, RINGOX_ASC_APP_ID: app} = env;
  if (!/^[A-Z0-9]{10}$/.test(key ?? '') || !/^[a-f0-9-]{36}$/i.test(issuer ?? '') ||
      !/^\d{1,24}$/.test(app ?? '')) return null;
  const keyName = 'AuthKey_' + key + '.p8';
  const candidates = [env.API_PRIVATE_KEYS_DIR, ...['private_keys', '.private_keys', '.appstoreconnect/private_keys'].map(
    location => env.HOME ? path.join(env.HOME, location) : null)].filter(Boolean);
  const present = candidates.some(dir => path.isAbsolute(dir) && fs.statSync(path.join(dir, keyName), {throwIfNoEntry:false})?.isFile());
  return present ? {key, issuer, app} : null;
}

function readGit(project, ...args) {
  const r = runProcess('/usr/bin/git', ['-C', project, ...args], {timeout: 4000});
  if (!r.ok) throw Error('Release planning needs a readable Git checkout');
  return r.stdout.trim();
}

async function inspectSignedApp(metadata, app, expectedTeamID, symbols) {
  requireString(app,'signedApp');
  if (!path.isAbsolute(app) || fs.realpathSync(app)!==app || !app.endsWith('.app') || !fs.statSync(app).isDirectory()) {
    throw Error('Use an absolute signed app directory without symlinks');
  }
  const isMac = metadata.platform === 'macos';
  const verified = runProcess('/usr/bin/codesign',['--verify','--deep','--strict',app]);
  const display = runProcess('/usr/bin/codesign',['-dv','--verbose=4',app]);
  const team = display.stderr.match(/^TeamIdentifier=(.+)$/m)?.[1];
  const identifier = display.stderr.match(/^Identifier=(.+)$/m)?.[1];
  if (!verified.ok || !display.ok || identifier !== metadata.bundleID ||
      team !== expectedTeamID || !/^[A-Z0-9]{10}$/.test(expectedTeamID ?? '')) {
    throw Error('Signed app signature, bundle or team does not match the release');
  }
  const base = isMac ? path.join(app,'Contents') : app;
  const binary = path.join(base,...(isMac ? ['MacOS'] : []),metadata.executable);
  const resources = path.join(base,'_CodeSignature','CodeResources');
  if ((await artifactDigest(binary)).sha256 !== metadata.executableSHA256 ||
      (await artifactDigest(resources)).sha256 !== metadata.resourcesSHA256 ||
      (await artifactDigest(path.join(base,'Info.plist'))).sha256 !== metadata.infoSHA256) {
    throw Error('Signed app bytes do not match the archive');
  }
  const entitlements = runProcess('/usr/bin/codesign',['-d','--entitlements','-',app]);
  if (!entitlements.ok || /<key>get-task-allow<\/key>\s*<true\s*\/>/.test(entitlements.stdout)) {
    throw Error('Unable to verify distribution entitlements or the app is debuggable');
  }
  if (symbols) {
    requireString(symbols,'symbols');
    if (!path.isAbsolute(symbols) || fs.realpathSync(symbols)!==symbols) throw Error('Use an absolute dSYM path without symlinks');
    function uuids(item) {
      const result = runProcess('/usr/bin/xcrun',['dwarfdump','--uuid',item]);
      if (!result.ok) throw Error('Could not read debug symbol UUIDs');
      return [...result.stdout.matchAll(/^UUID: ([a-f0-9-]{36}) \(([^)]+)\)/gim)]
        .map(match=>match[1].toUpperCase()+':'+match[2]).sort();
    }
    const executableIDs = uuids(binary);
    if (!executableIDs.length || JSON.stringify(executableIDs)!==JSON.stringify(uuids(symbols))) {
      throw Error('Debug symbols do not match the signed executable');
    }
  }
  return {signatureVerified:true, entitlementsSHA256:hash(entitlements.stdout), debugSymbolsVerified:Boolean(symbols)};
}

// Apple App Store Connect requirements checked 2026-12-09.
export function iosUploadFindings(versions) {
  if (!Array.isArray(versions) || !versions.length ||
      versions.some(version=>version?.platform!==2 || !Array.isArray(version.sdk) || !Array.isArray(version.minimum))) {
    return ['IOS_DEVICE_BUILD_METADATA_REQUIRED'];
  }
  const findings = [];
  if (versions.some(version=>version.sdk[0]<26)) findings.push('IOS_UPLOAD_SDK_BELOW_26');
  if (versions.some(version=>version.minimum[0]<13)) findings.push('IOS_UPLOAD_DEPLOYMENT_TARGET_BELOW_13');
  return findings;
}

export async function releasePlan(args, env = process.env) {
  const project = projectPath(args.project);
  cleanFile(args.archive);
  if (!channels.includes(args.channel)) throw Error('Unsupported release channel');
  const {bundleID} = JSON.parse(fs.readFileSync(assertWritableTree(project, 'blueprint.json'), 'utf8'));
  requireString(bundleID, 'bundleID', /^[a-z0-9.-]+$/i);
  const before = await artifactDigest(args.archive);
  const metadata = archiveMetadata(args.archive);
  const content = await artifactDigest(args.archive);
  if (before.sha256 !== content.sha256) throw Error('Artifact changed during release validation');
  const commit = readGit(project, 'rev-parse', 'HEAD');
  const dirty = readGit(project, 'status', '--porcelain', '--untracked-files=normal') !== '';
  const target = profile(args.channel, env);
  const platform = args.channel === 'mac-notary' ? 'macos' : 'ios';
  const findings = [];
  if (platform==='ios') findings.push(...iosUploadFindings(metadata.buildVersions));
  if (metadata.bundleID !== bundleID || metadata.platform !== platform) findings.push('ARCHIVE_IDENTITY_MISMATCH');
  if (!safeVersion.test(metadata.version ?? '') || !safeVersion.test(metadata.build ?? '')) findings.push('INVALID_VERSION');
  if (!metadata.signatureResourcesPresent) findings.push('SIGNATURE_RESOURCES_MISSING');
  if (args.requirePrivacyManifest && !metadata.privacyManifestPresent) findings.push('PRIVACY_MANIFEST_REQUIRED');
  if (dirty) findings.push('DIRTY_GIT_CHECKOUT');
  let validation = null;
  if (args.signedApp) {
    validation = await inspectSignedApp(metadata,args.signedApp,args.expectedTeamID,args.symbols);
    if (args.expectedEntitlementsSHA256 && args.expectedEntitlementsSHA256 !== validation.entitlementsSHA256) {
      findings.push('ENTITLEMENTS_CHANGED');
    }
  } else {
    if (args.expectedTeamID || args.symbols || args.expectedEntitlementsSHA256) throw Error('Provide signedApp to validate team, entitlement baseline or symbols');
    findings.push('SIGNED_APP_VALIDATION_REQUIRED');
  }
  const plan = {schema:1, channel:args.channel, commit, content, metadata,
    requirePrivacyManifest:args.requirePrivacyManifest ?? false, validation, findings, targetPin:target ? hash(JSON.stringify(target)) : null};
  return {status:findings.length ? 'blocked' : 'planned', plan, planSHA256:hash(JSON.stringify(plan)),
    readyForDelivery: Boolean(target && !findings.length),
    deliveryGates: target ? [] : ['APPLE_DELIVERY_CREDENTIALS_NOT_CONFIGURED'],
    availableGiB:Math.floor(physicalFree()/1024**3),
    limitation:'Archive metadata and signature resources are local checks. The recorded Git revision is the planning checkout, not a build attestation. Provider validation is separate.'};
}

function runDirectory(args) {
  const project = projectPath(args.project);
  const id = requireString(args.id, 'id', runPattern);
  return assertWritableTree(project, `.ringox/releases/${id}`);
}

function syncDir(directory) {
  const fd = fs.openSync(directory, 'r');
  try { fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
}

function saveState(run, state) {
  const tmp = path.join(run, '.state-' + crypto.randomUUID());
  const fd = fs.openSync(tmp, 'wx', 0o600);
  try { fs.writeFileSync(fd, JSON.stringify(state) + '\n'); fs.fsyncSync(fd); }
  finally { fs.closeSync(fd); }
  fs.renameSync(tmp, path.join(run, stateFile));
  syncDir(run);
}

function loadState(run) {
  const st = fs.lstatSync(run);
  if (!st.isDirectory() || st.isSymbolicLink() || st.uid !== process.getuid() || st.mode & 0o077) throw Error('Unsafe release directory');
  const state = path.join(run, stateFile);
  const info = cleanFile(state);
  if (info.size > 65536) throw Error('Oversized release state');
  const saved = JSON.parse(fs.readFileSync(state,'utf8'));
  if (hash(JSON.stringify(saved.plan)) !== saved.planSHA256) throw Error('Release plan digest mismatch');
  if (saved.receipt && (saved.receipt.planSHA256 !== saved.planSHA256 ||
      saved.receipt.artifactSHA256 !== saved.plan.content.sha256 ||
      saved.receiptSHA256 !== hash(JSON.stringify(saved.receipt)))) throw Error('Release receipt digest mismatch');
  return saved;
}

function stagedPath(run, plan) {
  return path.join(run, plan.content.sha256 + (plan.metadata.platform === 'ios' ? '.ipa' : '.zip'));
}

export async function releaseStage(args, env = process.env) {
  const planned = await releasePlan(args, env);
  if (planned.status !== 'planned' || planned.planSHA256 !== args.planSHA256) throw Error('Release plan blocked or changed');
  const run = runDirectory(args);
  if (physicalFree() < planned.plan.content.bytes + 1024**3) throw Error('Too little space to retain the release artifact');
  await promoteArtifact(run, args.archive, planned.plan, planned.planSHA256);
  return releaseStatus(args);
}

export async function promoteArtifact(run, archive, plan, planSHA256) {
  fs.mkdirSync(path.dirname(run), {mode:0o700,recursive:true});
  fs.mkdirSync(run, {mode:0o700});
  const dest = stagedPath(run, plan);
  fs.copyFileSync(archive, dest, fs.constants.COPYFILE_EXCL);
  fs.chmodSync(dest, 0o400);
  if ((await artifactDigest(dest)).sha256 !== plan.content.sha256) throw Error('Archive changed during promotion');
  const fd = fs.openSync(dest, 'r');
  try { fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
  saveState(run, {plan, planSHA256, phase:'staged', stagedAt:new Date().toISOString()});
}

export async function releaseStatus(args) {
  const run = runDirectory(args);
  const s = loadState(run);
  const observed = await artifactDigest(stagedPath(run,s.plan));
  if (observed.sha256 !== s.plan.content.sha256) throw Error('Staged release artifact changed');
  return {status:s.receipt?'completed':s.phase, channel:s.plan.channel,
    commit:s.plan.commit, artifactSHA256:s.plan.content.sha256, planSHA256:s.planSHA256,
    version:s.plan.metadata.version, build:s.plan.metadata.build, providerState:s.lastObservation?.status ?? null,
    stagedAt:s.stagedAt ?? null, submittedAt:s.submittedAt ?? null,
    providerCheckedAt:s.lastObservation?.at ?? null, uploadAttempts:s.uploadAttempts ?? 0, receipt:s.receipt ?? null,
    receiptSHA256:s.receiptSHA256 ?? null,
    bastionPlan:{op:'sum_u32', values:[Number(observed.sha256===s.plan.content.sha256),
      Number(Boolean(s.receipt)),Number(Boolean(s.receipt?.rf2?.status==='verified'))]}};

}

// Called only inside the lock worker. A provider can be injected by local tests,
// but CLI and MCP always select the fixed Apple adapter.
export async function deliver(run, approved, provider, {rf2 = false} = {}) {
  const s = loadState(run);
  if (s.planSHA256 !== approved || !digestPattern.test(approved)) throw Error('Explicit plan digest required');
  const artifact = stagedPath(run, s.plan);
  const content = await artifactDigest(artifact);
  if (content.sha256 !== s.plan.content.sha256) throw Error('Staged release artifact changed');
  if (s.receipt) return {status:'completed', receipt:s.receipt, receiptSHA256:s.receiptSHA256};
  const gate = rf2 ? verifyTagMatches({
    matches:[s.planSHA256 === approved, content.sha256 === s.plan.content.sha256].map(Number).join(''),
    expectedCount:2,
  }) : null;
  let observed;
  if (s.phase === 'staged') {
    await provider.validate(artifact, s.plan);
    s.phase = 'submission-uncertain';
    s.uploadAttempts = 1;
    s.submittedAt = new Date().toISOString();
    saveState(run, s);
    const external = await provider.submit(artifact, s.plan);
    if (external?.id) {
      s.external = {id:external.id};
      s.phase = 'processing';
      saveState(run,s);
    }
  }
  observed = await provider.observe(s, artifact);
  const status = new Set(['accepted','rejected','processing','processing-or-rejected','operator-reconciliation-required']).has(observed?.status)
    ? observed.status : 'unknown';
  s.lastObservation = {status, at:new Date().toISOString()};
  if (status !== 'accepted') {
    saveState(run,s);
    return {status:s.phase, providerState:status, uploadAttempts:s.uploadAttempts};
  }
  if (!/^[a-z0-9-]{1,100}$/i.test(observed.id ?? '')) throw Error('Invalid provider receipt identity');
  if (s.external && s.external.id !== observed.id) throw Error('Provider receipt does not match the submission');
  s.receipt = {planSHA256:approved, artifactSHA256:content.sha256, channel:s.plan.channel,
    providerReceiptSHA256:hash(observed.id), evidence:observed.evidence, rf2:gate,
    completedAt:new Date().toISOString()};
  s.receiptSHA256=hash(JSON.stringify(s.receipt));
  s.phase='completed';
  saveState(run,s);
  return {status:'completed', receipt:s.receipt, receiptSHA256:s.receiptSHA256};
}

function appleProvider(plan, env = process.env) {
  const credentials = profile(plan.channel,env);
  if (!credentials || hash(JSON.stringify(credentials)) !== plan.targetPin) throw Error('Apple credential configuration absent or changed since planning');
  const ios = plan.channel === 'app-store-connect';
  const tool = ios ? 'altool' : 'notarytool';
  const auth = ios ? ['--api-key',credentials.key,'--api-issuer',credentials.issuer] : ['--keychain-profile',credentials.name];
  function call(args, timeout = 30000) {
    const result = runProcess('/usr/bin/xcrun',[tool,...args,...auth,'--output-format','json'],{timeout});
    if (!result.ok) return null;
    try { return JSON.parse(result.stdout); } catch { return null; }
  }
  function safeProviderID(value) {
    return typeof value === 'string' && /^[a-z0-9-]{1,100}$/i.test(value) ? value : null;
  }
  return {
    async validate(artifact) {
      const checked = ios ? call(['--validate-app','-f',artifact,'-t','ios'],120000) : call(['history','--no-progress']);
      if (!checked || checked['product-errors']?.length) throw Error('Apple validation or credential check failed before upload');
    },
    async submit(artifact) {
      const row = ios ? call(['--upload-app','-f',artifact,'-t','ios'],600000)
        : call(['submit',artifact,'--no-progress'],600000);
      const id = safeProviderID(ios ? row?.deliveryId ?? row?.['delivery-id'] : row?.id);
      return id ? {id} : null;
    },
    async observe(state, artifact) {
      let id = state.external?.id;
      if (ios) {
        // Without a delivery ID, Apple lookup by version cannot prove which bytes were uploaded.
        if (!id) return {status:'operator-reconciliation-required'};
        const r = call(['--build-status','--delivery-id',id]);
        const status = String(r?.processingState ?? r?.status ?? '').toUpperCase();
        return ['VALID','PROCESSED'].includes(status) ? {status:'accepted',id,evidence:'apple-delivery-id'} :
          {status:status ? 'processing-or-rejected' : 'unknown'};
      }
      if (!id) {
        const matches = call(['history','--no-progress'])?.history?.filter(
          row => row.name === path.basename(artifact)) ?? [];
        if (matches.length !== 1) return {status:'operator-reconciliation-required'};
        id = safeProviderID(matches[0].id);
      }
      if (!id) return {status:'unknown'};
      const response = call(['info',id,'--no-progress']);
      return response?.id === id && response.status === 'Accepted' ?
        {status:'accepted', id, evidence:'apple-notary-submission'} :
        {status:response?.status === 'Invalid' ? 'rejected' : 'processing'};
    },
  };
}

export async function stapleRelease(args) {
  const run = runDirectory(args);
  const s = loadState(run);
  if (s.planSHA256 !== args.planSHA256 || s.receipt?.evidence !== 'apple-notary-submission') {
    throw Error('Stapling requires the exact accepted notarization receipt');
  }
  await releaseStatus(args);
  await inspectSignedApp(s.plan.metadata,args.signedApp,args.expectedTeamID);
  const output = path.join(run,'Notarized.app');
  fs.mkdirSync(output,{mode:0o700});
  const copy = runProcess('/usr/bin/ditto',[args.signedApp,output],{timeout:120000});
  if (!copy.ok) throw Error('Copy failed. Inspect the retained partial output');
  await inspectSignedApp(s.plan.metadata,output,args.expectedTeamID);
  const stapled = runProcess('/usr/bin/xcrun',['stapler','staple',output],{timeout:120000});
  if (!stapled.ok || !runProcess('/usr/bin/xcrun',['stapler','validate',output],{timeout:30000}).ok) {
    throw Error('Stapling or ticket validation failed. Inspect the retained output');
  }
  return {status:'stapled', planSHA256:s.planSHA256, output};
}

export function releaseDeliver(args) {
  const run = runDirectory(args);
  loadState(run);
  if (process.platform !== 'darwin') throw Error('Apple delivery requires macOS');
  const python = findExecutable('python3');
  if (!python) throw Error('Python 3 is required for the release lock');
  return new Promise((resolve,reject)=>{
    const child = spawn(python,[sibling('release-lock.py'),process.execPath,file],{stdio:['pipe','pipe','ignore']});
    let output='';
    child.stdout.on('data',chunk=>{
      output+=chunk;
      if (output.length>65536) child.kill();
    });
    child.on('error',reject);
    child.on('close',code=>{
      try {
        const result = JSON.parse(output);
        if (code !== 0) throw Error(result.message ?? 'Release worker failed; check local release status');
        resolve(result);
      } catch (error) { reject(error); }
    });
    child.stdin.on('error',error=>{if(error.code!=='EPIPE')reject(error);});
    child.stdin.end(JSON.stringify({run,planSHA256:args.planSHA256,rf2:args.rf2??false}));
  });
}

if (process.argv[1] === file && process.argv[2] === '--worker') {
  try {
    const args = JSON.parse(process.argv[3]);
    const state = loadState(args.run);
    const provider = state.receipt ? null : appleProvider(state.plan);
    console.log(JSON.stringify(await deliver(args.run,args.planSHA256,provider,args)));
  } catch(error) {
    console.log(JSON.stringify({message:error.message}));
    process.exitCode=1;
  }
}
