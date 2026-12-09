import {appendJournal} from './journal.mjs';
import {recoverBuild} from './recovery.mjs';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import {spawnSync,spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {createStarter} from './starter.mjs';
import {verifyApp,installApp,launchApp} from './device.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const WORKER = fileURLToPath(new URL('cache-build.mjs', import.meta.url));
const FLOOR = 40 * 1024 ** 3;
export const VERSION = '3.0.0-beta.3';
export const POLICY = Object.freeze({minimumFreeGiB:40, shell:false, uninstall:false, remoteStorage:false,
  secretsInReceipts:false, automaticAccountLogin:false, installedAppIdentityChanges:false});

export function qualificationPolicy(project) {
  const configured=path.join(os.homedir(),'.config/ringox/qualification-policy.json');
  const file=fs.existsSync(configured)?configured:path.join(ROOT,'.local','qualification-policy.json');
  try {
    const st=fs.lstatSync(file);if(st.isSymbolicLink()||st.uid!==process.getuid()||(st.mode&0o077)!==0)throw Error('Unsafe qualification policy');
    const p=JSON.parse(fs.readFileSync(file,'utf8'));
    if(p.authorization!=='explicit-user'||!Number.isFinite(Date.parse(p.expiresAt))||Date.parse(p.expiresAt)<=Date.now())return null;
    if(p.minimumFreeGiB!==12||p.maximumJobGiB!==4||!Array.isArray(p.projects))throw Error('Invalid bounded qualification limits');
    if(project&&!p.projects.includes(project))return null;
    const expected=locateCacheBank();
    if(p.bank!==expected||crypto.createHash('sha256').update(fs.readFileSync(expected)).digest('hex')!==p.bankSHA256)throw Error('CachePlus runner pin changed');
    return p;
  } catch(error){if(error.code==='ENOENT')return null;throw error;}
}
export function locateCacheBank(home=os.homedir()) {
  const base=path.join(home,'.codex/plugins/cache/cache/cache');
  try {
    const versions=fs.readdirSync(base).filter(x=>/^\d+\.\d+\./.test(x)).sort((a,b)=>b.localeCompare(a,undefined,{numeric:true}));
    for(const version of versions){const candidate=path.join(base,version,'scripts/bank.py');if(fs.statSync(candidate,{throwIfNoEntry:false})?.isFile())return candidate;}
  } catch(error){if(error.code!=='ENOENT')throw error;}
  return path.join(ROOT,'vendor/cacheplus/bank.py');
}
export function cacheEnvironment(policy) {
  return policy?{...process.env,CACHE_MIN_FREE_GIB:'12',CACHE_RECOVER_TO_GIB:'12',CACHE_LIMIT_GB:'150'}:process.env;
}

export function requireString(value, name, pattern) {
  if(typeof value !== 'string' || !value.trim() || value.length > 4096 || /[\x00-\x1f]/.test(value) || (pattern && !pattern.test(value))) throw Error(`Invalid ${name}`);
  return value;
}
export function projectPath(value) {
  requireString(value,'project');
  if(!path.isAbsolute(value)) throw Error('Project must be an absolute path');
  const result = fs.realpathSync(value);
  if(!fs.statSync(result).isDirectory()) throw Error('Project must be a directory');
  return result;
}
export function assertWritableTree(root, relative) {
  if(path.isAbsolute(relative) || relative.split(path.sep).includes('..')) throw Error('Unsafe relative path');
  if(root.includes('/.chatgpt-projects/') && root.split(path.sep).includes('sources')) throw Error('Synced project sources are read-only');
  let current = root;
  for(const component of relative.split(path.sep).filter(Boolean)) {
    current = path.join(current,component);
    try { if(fs.lstatSync(current).isSymbolicLink()) throw Error(`Refusing symlink: ${current}`); }
    catch(error) { if(error.code !== 'ENOENT') throw error; }
  }
  return current;
}
export function runProcess(command,args,options={}) {
  const result = spawnSync(command,args,{encoding:'utf8',timeout:options.timeout ?? 15000,maxBuffer:4*1024*1024,
    stdio:['ignore','pipe','pipe'],...options,shell:false});
  return {ok:result.status===0 && !result.error,code:result.status,signal:result.signal,
    stdout:result.stdout ?? '',stderr:result.stderr ?? '',error:result.error?.code};
}
export function findExecutable(name) {
  for(const base of (process.env.PATH ?? '').split(path.delimiter)) {
    if(!path.isAbsolute(base)) continue;
    const candidate=path.join(base,name);
    try { fs.accessSync(candidate,fs.constants.X_OK); if(fs.statSync(candidate).isFile()) return fs.realpathSync(candidate); } catch {}
  }
  if(name==='xtool') {
    const candidate=path.join(os.homedir(),'Applications/xtool.app/Contents/Resources/bin/xtool');
    try{fs.accessSync(candidate,fs.constants.X_OK);return fs.realpathSync(candidate);}catch{}
  }
  return null;
}
export function executableDigest(tool) {
  const hash=crypto.createHash('sha256').update(fs.readFileSync(tool));
  if(tool.endsWith('/Contents/Resources/bin/xtool')){
    const binary=path.resolve(path.dirname(tool),'../../MacOS/xtool');hash.update('\0').update(fs.readFileSync(binary));
  }
  return hash.digest('hex');
}
export function physicalFree() {
  const location = process.platform==='darwin' && fs.existsSync('/System/Volumes/Data') ? '/System/Volumes/Data' : os.homedir();
  const s=fs.statfsSync(location); return Number(s.bavail)*Number(s.bsize);
}
export function toolsOnHost(project) {
  const policy=qualificationPolicy(project);
  return {swift:findExecutable('swift'),xtool:findExecutable('xtool'),python:findExecutable('python3'),
    xcodebuild:fs.existsSync('/usr/bin/xcodebuild')?'/usr/bin/xcodebuild':null,
    bank:policy?.bank??locateCacheBank()};
}
export function doctor() {
  const policy=qualificationPolicy(),tools=toolsOnHost(); const free=physicalFree();
  const cache=tools.python && fs.existsSync(tools.bank) ? runProcess(tools.python,[tools.bank,'status'],{env:cacheEnvironment(policy)}) : null;
  let cacheStatus=null;try { if(cache?.ok) cacheStatus=JSON.parse(cache.stdout); } catch {}
  return {version:VERSION,platform:process.platform,freeGiB:Number((free/1024**3).toFixed(2)),policy:POLICY,
    tools,cache:cacheStatus,qualification:policy?{scope:'explicit listed projects only',minimumFreeGiB:12,maximumJobGiB:4,expiresAt:policy.expiresAt}:null,
    effectiveMinimumFreeGiB:policy?.minimumFreeGiB??40,buildAdmitted:free>=(policy?.minimumFreeGiB??40)*1024**3 && cacheStatus?.volume_mounted===true,
    xtool:tools.xtool?{...runProcess(tools.xtool,['--version']),executableSHA256:executableDigest(tools.xtool)}:{ok:false,error:'NOT_INSTALLED'},
    xcode:tools.xcodebuild?runProcess(tools.xcodebuild,['-version']):{ok:false,error:'NOT_INSTALLED'}};
}
function configFor(project) {
  const file=path.join(project,'blueprint.json');
  if(fs.lstatSync(file).isSymbolicLink()) throw Error('Project configuration cannot be a symlink');
  const c=JSON.parse(fs.readFileSync(file,'utf8'));
  if(c.version!==1) throw Error('Unsupported blueprint.json version');
  requireString(c.name,'name',/^[A-Za-z][A-Za-z0-9]{0,63}$/);
  requireString(c.bundleID,'bundleID',/^[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$/);
  if(!['macos-swift','xtool-ios','xcode'].includes(c.engine)) throw Error('Unsupported engine');
  if(c.engine==='macos-swift' && c.platform!=='macos') throw Error('macos-swift requires macos');
  if(c.macBuildDriver!==undefined) {
    if(c.engine!=='macos-swift'||!['swiftc','swiftpm'].includes(c.macBuildDriver)) throw Error('Invalid Mac build driver');
    if(c.macBuildDriver==='swiftpm') {
      const manifest=assertWritableTree(project,'Package.swift');
      if(!fs.statSync(manifest,{throwIfNoEntry:false})?.isFile()) throw Error('SwiftPM requires Package.swift');
    }
  }
  if(c.engine==='xtool-ios' && c.platform!=='ios') throw Error('xtool-ios requires ios');
  if(!['macos','ios','ios-simulator'].includes(c.platform)) throw Error('Unsupported platform');
  if(c.engine==='xcode') {
    requireString(c.scheme,'scheme',/^[A-Za-z0-9 _.-]{1,100}$/);
    if(c.target!==undefined)requireString(c.target,'target',/^[A-Za-z0-9 _.-]{1,100}$/);
    requireString(c.projectFile,'projectFile');
    if(path.isAbsolute(c.projectFile)||c.projectFile.split(/[\\/]/).includes('..')||!(/\.(xcodeproj|xcworkspace)$/.test(c.projectFile))) throw Error('Invalid Xcode project path');
    assertWritableTree(project,c.projectFile);
    if(!fs.existsSync(path.join(project,c.projectFile))) throw Error('Xcode project missing');
  }
  return c;
}
export function sourceFingerprint(project,{ignoreBuildDirectories=true}={}) {
  const records=[],metadata=[];let bytes=0;
  function visit(dir) {
    for(const entry of fs.readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))) {
      if(ignoreBuildDirectories&&['.git','.build','.apple-blueprint','.ringox','node_modules','DerivedData'].includes(entry.name)) continue;
      const abs=path.join(dir,entry.name), rel=path.relative(project,abs);
      if(entry.isSymbolicLink()) throw Error(`Source symlink requires explicit review: ${rel}`);
      if(entry.isDirectory()) visit(abs);
      else if(entry.isFile()) {
        const size=fs.statSync(abs).size;bytes+=size;
        if(records.length>=20000||bytes>128*1024*1024) throw Error('Source exceeds bounded fingerprint budget; review a smaller build target');
        records.push([rel,crypto.createHash('sha256').update(fs.readFileSync(abs)).digest('hex')]);
        const st=fs.statSync(abs,{bigint:true});metadata.push([rel,String(st.dev),String(st.ino),String(st.size),String(st.mtimeNs),String(st.ctimeNs)]);
      }
    }
  }
  visit(project);
  return {sha256:crypto.createHash('sha256').update(JSON.stringify(records)).digest('hex'),metadataSha256:crypto.createHash('sha256').update(JSON.stringify(metadata)).digest('hex'),files:records.length,bytes};
}
export function sameInputs(a,b){return a.sha256===b.sha256&&a.metadataSha256===b.metadataSha256;}
const USB_ID = /^(?:[a-f0-9]{40}|[a-f0-9]{8}-[a-f0-9]{16})$/i;

export function signingPreflight(args, { config, python = findExecutable('python3') } = {}) {
  if (args.udid !== undefined) requireString(args.udid, 'udid', USB_ID);
  config ??= configFor(projectPath(args.project));
  if (config.platform !== 'ios') throw Error('Signing preflight requires a physical iOS target');
  if (config.developmentTeam !== undefined) requireString(config.developmentTeam, 'developmentTeam', /^[A-Z0-9]{10}$/);
  const probe = fileURLToPath(new URL('./signing-preflight.py', import.meta.url));
  if (process.platform === 'darwin' && python) {
    const result = runProcess(python, [probe], {
      input: JSON.stringify([config.bundleID, config.developmentTeam ?? null, args.udid ?? null]),
      stdio: ['pipe', 'pipe', 'pipe'],
      timeout: 25000,
    });
    if (result.ok) {
      return {
        ...JSON.parse(result.stdout),
        engine: config.engine,
        scope: 'Local development signing evidence only. Does not provision, sign, install or verify backend authorization.',
      };
    }
  }
  return {status: 'blocked', gates: ['SIGNING_PROBE_UNAVAILABLE']};
}

export function planBuild(args,{tools,free=physicalFree(),cacheStatus}={}) {
  const project=projectPath(args.project);const config=configFor(project);
  const policy=qualificationPolicy(project);tools??=toolsOnHost(project);const floor=(policy?.minimumFreeGiB??40)*1024**3;
  const gates=[];
  const configuration=args.configuration??'debug';
  if(!['debug','release'].includes(configuration)) throw Error('Invalid configuration');
  if(args.sign!==undefined && typeof args.sign!=='boolean') throw Error('sign must be boolean');
  if(args.retainArtifact!==undefined&&typeof args.retainArtifact!=='boolean')throw Error('retainArtifact must be boolean');
  if(args.sign && config.engine!=='xtool-ios'&&!(config.engine==='xcode'&&config.platform==='ios')) throw Error('Signing requires the xtool or Xcode iOS backend');
  if(args.sign&&config.engine==='xcode'&&(!/^[A-Z0-9]{10}$/.test(config.developmentTeam??'')||config.allowProvisioningUpdates!==true))throw Error('Xcode signing requires an explicit developmentTeam and allowProvisioningUpdates consent in project configuration');
  let deviceSigning;
  if(args.udid!==undefined){
    if(!args.sign || config.engine!=='xcode') throw Error('A device-scoped build requires --sign true and the managed Xcode backend');
    deviceSigning=signingPreflight(args,{config,python:tools.python});
    gates.push(...deviceSigning.gates);
  }
  if(process.platform!=='darwin') gates.push('This release qualifies execution only on macOS');
  if(free<floor) gates.push(`Less than ${policy?.minimumFreeGiB??40} GiB physically free`);
  if(!tools.python||!fs.existsSync(tools.bank)) gates.push('CachePlus bank runner unavailable');
  else {
    if(cacheStatus===undefined){const observed=runProcess(tools.python,[tools.bank,'status'],{env:cacheEnvironment(policy)});try{cacheStatus=observed.ok?JSON.parse(observed.stdout):null;}catch{cacheStatus=null;}}
    if(cacheStatus?.volume_mounted!==true)gates.push('Dedicated CachePlus volume is not confirmed mounted');
  }
  if(config.engine==='xtool-ios'&&!tools.xtool) gates.push('xtool is not installed; no implicit download or account login');
  if(config.engine==='macos-swift'&&!tools.swift) gates.push('Swift compiler unavailable');
  if(config.engine==='xcode'&&!tools.xcodebuild) gates.push('Xcode build tool unavailable');
  if(config.engine==='xtool-ios') {
    for(const generated of ['.build','xtool']) {
      try {fs.lstatSync(path.join(project,generated));gates.push(`Existing ${generated} preserved; review before cache routing`);}catch(error){if(error.code!=='ENOENT')throw error;}
    }
    if(!/^[a-f0-9]{64}$/i.test(config.xtoolSHA256??''))gates.push('Pin the reviewed xtool executable SHA-256 in blueprint.json before execution');
    else if(tools.xtool && executableDigest(tools.xtool)!==config.xtoolSHA256.toLowerCase())gates.push('Installed xtool executable does not match the reviewed pin');
    const yaml=path.join(project,'xtool.yml');
    if(!fs.existsSync(yaml)||!/^skipLSP:\s*true\s*$/m.test(fs.readFileSync(yaml,'utf8')))gates.push('Set top-level skipLSP: true in xtool.yml to prevent implicit IDE configuration writes');
  }
  assertWritableTree(project,'.apple-blueprint');
  const fingerprint=sourceFingerprint(project);
  return {version:VERSION,project,config,configuration,buildDriver:config.engine==='macos-swift'?(config.macBuildDriver??'swiftc'):config.engine,sign:args.sign??false,retainArtifact:args.retainArtifact??false,fingerprint,
    ...(deviceSigning?{deviceSigning}:{}),freeGiB:Number((free/1024**3).toFixed(2)),ready:gates.length===0,gates,
    cacheLabel:`apple-${crypto.createHash('sha256').update(project).digest('hex').slice(0,16)}`,
    warnings:[...(args.sign?['Review the signed artifact identity before installing']:[]),
      ...(config.macBuildDriver==='swiftpm'?['SwiftPM evaluates Package.swift and can execute declared build plugins. Review the package before building.']:[])],
    network:config.engine==='xtool-ios'?'Apple SDK/account access may be required; no source upload is requested':'No automatic provisioning updates',
    policy:POLICY,admission:policy?{minimumFreeGiB:12,maximumJobGiB:4,authorization:policy.authorization,expiresAt:policy.expiresAt}:null};
}
export function runManaged(command,args,{cwd,cancelFile,signal,env=process.env}={}) {
  return new Promise(resolve=>{
    const child=spawn(command,args,{cwd,env,stdio:['ignore','pipe','pipe'],shell:false});
    let outputBytes=0;let spawnError=null;
    const cancel=()=>{try{fs.writeFileSync(cancelFile,'cancel\n',{flag:'wx',mode:0o600});}catch(error){if(error.code!=='EEXIST')spawnError=error.code;}};
    signal?.addEventListener('abort',cancel,{once:true});if(signal?.aborted)cancel();
    child.stdout.on('data',b=>{outputBytes+=b.length;});child.stderr.on('data',b=>{outputBytes+=b.length;});
    child.on('error',error=>{spawnError=error.code;});
    child.on('close',(code,signalName)=>{signal?.removeEventListener('abort',cancel);resolve({ok:code===0&&!spawnError,code,signal:signalName,error:spawnError,outputBytes});});
  });
}
export async function build(args,{signal}={}) {
  const plan=planBuild(args);
  if(!plan.ready) return {status:'blocked',...plan};
  const policy=qualificationPolicy(plan.project),tools=toolsOnHost(plan.project);
  const state=assertWritableTree(plan.project,'.apple-blueprint');fs.mkdirSync(state,{recursive:true,mode:0o700});
  const lock=path.join(state,'build.lock');let fd;
  try {fd=fs.openSync(lock,'wx',0o600);}catch(error){if(error.code==='EEXIST') throw Error('A build lock exists; inspect the owner before retrying');throw error;}
  const id=crypto.randomUUID();const runDir=assertWritableTree(plan.project,`.apple-blueprint/runs/${id}`);let receipt;
  try {
    fs.writeFileSync(fd,JSON.stringify({pid:process.pid,id,startedAt:new Date().toISOString()}));
    fs.mkdirSync(runDir,{recursive:true,mode:0o700});
    const request=path.join(runDir,'request.json');fs.writeFileSync(request,JSON.stringify({...plan,udid:args.udid},null,2),{mode:0o600,flag:'wx'});
    const startedAt=new Date().toISOString();
    // CachePlus owns process-group lifetime and low-space termination. Do not time out only its parent.
    const result=await runManaged(tools.python,[tools.bank,'run',plan.cacheLabel,'--',process.execPath,WORKER,request],{cwd:plan.project,cancelFile:path.join(runDir,'cancel.request'),signal,env:cacheEnvironment(policy)});
    let worker=null;const workerFile=path.join(runDir,'worker.json');if(fs.existsSync(workerFile)) worker=JSON.parse(fs.readFileSync(workerFile,'utf8'));
    const after=sourceFingerprint(plan.project);
    receipt={id,version:VERSION,startedAt,finishedAt:new Date().toISOString(),engine:plan.config.engine,project:plan.project,
      source:plan.fingerprint,sourceAfter:after,sourceStable:sameInputs(after,plan.fingerprint),
      status:signal?.aborted?'cancelled':result.ok&&worker?.status==='built'&&sameInputs(after,plan.fingerprint)?'built':'failed',
      exitCode:result.code,signal:result.signal,processError:result.error??null,worker,
      outputRetained:!!worker?.retainedArtifact,freeGiBAfter:Number((physicalFree()/1024**3).toFixed(2)),
      note:'Input content and inode/change timestamps matched at boundaries; this is not an atomic filesystem snapshot. Generated artifacts are disposable; promote unique deliverables explicitly before cache reclaim. Built does not mean visually or device verified.'};
    // Logs are intentionally not persisted: tool output can contain credentials or project content.
    fs.writeFileSync(path.join(runDir,'receipt.json'),JSON.stringify(receipt,null,2),{mode:0o600,flag:'wx'});
    return {...receipt,receiptPath:path.join(runDir,'receipt.json')};
  } finally {if(fd!==undefined)fs.closeSync(fd);fs.unlinkSync(lock);}
}
export function listDevices() {
  const xtool=toolsOnHost().xtool;
  if(!xtool) return {status:'blocked',reason:'xtool is not installed'};
  const result=runProcess(xtool,['devices','--no-wait']);
  return {status:result.ok?'observed':'failed',backend:'xtool',...result};
}
export function designReview(args) {
  const project=projectPath(args.project);const fingerprint=sourceFingerprint(project);
  const findings=[];const swift=[];
  function scan(dir){for(const e of fs.readdirSync(dir,{withFileTypes:true})){
    if(['.git','.build','.apple-blueprint','.ringox','node_modules'].includes(e.name))continue;
    const p=path.join(dir,e.name);if(e.isDirectory())scan(p);else if(e.isFile()&&p.endsWith('.swift'))swift.push(p);
  }}scan(project);
  const checks=[[/NavigationView\s*\{/,'legacy-navigation','Review NavigationStack/NavigationSplitView for modern navigation'],
    [/\.onTapGesture/,'gesture-semantics','Review whether a Button provides better keyboard and accessibility behavior'],
    [/\.font\(\.system\(size:/,'fixed-type','Check Dynamic Type and text clipping at large sizes'],
    [/\.animation\([^\n]*\)\s*$/m,'animation-scope','Confirm animation has a value or explicit state transition']];
  for(const file of swift) {const source=fs.readFileSync(file,'utf8');for(const [pattern,id,message]of checks){const match=pattern.exec(source);if(match)findings.push({id,file:path.relative(project,file),line:source.slice(0,match.index).split('\n').length,message,kind:'heuristic-review-lead'});}}
  return {status:'source-reviewed',fingerprint,files:swift.length,findings,
    requiresVisualChecks:['light/dark','large text','keyboard/focus','VoiceOver','reduce motion','loading/empty/error/retry','narrow and wide layout'],
    visualAcceptance:'not-tested',note:'No aesthetic score or accessibility pass is inferred from source patterns.'};
}
export function dispatchExecution(name,args,context={}) {
  const keys={apple_recover_build:['project','confirmRecover'],apple_doctor:[],apple_create_app:['directory','name','bundleID','platform','dryRun','expectedPlanSHA256'],apple_signing_preflight:['project','udid'],apple_build_plan:['project','configuration','sign','retainArtifact','udid'],apple_build:['project','configuration','sign','retainArtifact','udid'],apple_devices:[],apple_design_review:['project'],apple_verify_app:['app'],apple_install:['app','expectedBundleID','expectedTeamID','udid','backend','confirmInstall','project','update'],apple_launch:['platform','app','bundleID','udid']}[name];
  if(!keys||!args||typeof args!=='object'||Array.isArray(args))throw Error('Invalid operation or arguments');
  for(const key of Object.keys(args))if(!keys.includes(key))throw Error(`Unexpected ${key}`);
  if(name==='apple_doctor')return doctor();
  if(name==='apple_create_app')return createStarter(args);
  if(name==='apple_signing_preflight')return signingPreflight(args);
  if(name==='apple_build_plan')return planBuild(args);
  if(name==='apple_build')return build(args,context).then(result=>{if(result.receiptPath)result.audit=appendJournal(result.project,'build',{status:result.status,id:result.id,sourceStable:result.sourceStable});return result;});
  if(name==='apple_devices')return listDevices();
  if(name==='apple_design_review')return designReview(args);
  if(name==='apple_verify_app')return verifyApp(args);
  if(name==='apple_recover_build')return recoverBuild(args);
  if(name==='apple_install')return installApp(args).then(result=>{if(args.project&&result.receiptPath)result.audit=appendJournal(args.project,'install',{status:result.status,sourceStable:result.sourceStable});return result;});
  if(name==='apple_launch')return launchApp(args);
  throw Error('Unknown execution tool');
}
