import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {spawn, execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {fileURLToPath} from 'node:url';
import {artifactDigest, promoteArtifact, releaseStatus} from '../scripts/release.mjs';
import {listTools,callTool} from '../scripts/client.mjs';

const exec = promisify(execFile);
const fixture = fileURLToPath(new URL('fixtures/release-worker.mjs', import.meta.url));
const lock = fileURLToPath(new URL('../scripts/release-lock.py', import.meta.url));
const digest = value => createHash('sha256').update(value).digest('hex');

test('release tools publish explicit export, stage, delivery, status and staple operations', async () => {
  const tools = await listTools();
  for (const name of ['plan','stage','deliver','status','staple']) {
    const tool = tools.find(t=>t.name===`ringox_release_${name}`);
    assert.ok(tool);
    assert.ok(!Object.hasOwn(tool.inputSchema.properties,'url'));
  }
  await assert.rejects(callTool('ringox_release_deliver',{project:'/unused',id:'case'}),/Missing planSHA256/);
});

test('WhatIF: process death after provider accepts, concurrent resumes, one receipt and no resubmission', {timeout:30000}, async () => {
  const root = await fs.realpath(await fs.mkdtemp(path.join(tmpdir(),'ringox-release-')));
  const run = path.join(root,'.ringox','releases','test');
  const real = process.env.RINGOX_TEST_RELEASE_ARCHIVE;
  const archive = real || path.join(root,'fixture.ipa');
  if (!real) await fs.writeFile(archive,'test archive bytes');
  const content = await artifactDigest(archive);
  const plan = {channel:'test-loopback',content,metadata:{platform:'ios',version:'1.0',build:'1'}};
  const planSHA256 = digest(JSON.stringify(plan));
  await promoteArtifact(run,archive,plan,planSHA256);

  let submissions=0, received=null;
  let accepted;
  const committed = new Promise(resolve=>{accepted=resolve;});
  const server = createServer(async (req,res)=>{
    if (req.method === 'POST') {
      submissions++;
      const hash=createHash('sha256');
      for await (const data of req) hash.update(data);
      if (hash.digest('hex') !== req.headers['x-test-digest']) {
        res.writeHead(400).end();
        return;
      }
      received={status:'accepted',id:'loopback-2026',evidence:'local-provider-verified-digest'};
      accepted(); // Intentionally hold the response after committing the test record.
      return;
    }
    if (req.url==='/receipt') {
      const state=await releaseStatus({project:root,id:'test'});
      res.writeHead(state.status==='completed'?200:503).end();
      return;
    }
    res.setHeader('content-type','application/json');
    res.end(JSON.stringify(received ?? {status:'missing'}));
  });
  const onConnections = new Set();
  server.on('connection',socket=>{onConnections.add(socket);socket.on('close',()=>onConnections.delete(socket));});
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  const target = `http://127.0.0.1:${server.address().port}`;
  const workers = new Set();
  function start(rf2=Boolean(process.env.RINGOX_RF2_BIN && process.env.RINGOX_RF2_SHA256)) {
    const child=spawn('python3',[lock,process.execPath,fixture],{
      env:{...process.env,RINGOX_TEST_PROVIDER:target},stdio:['pipe','pipe','inherit'],
    });
    workers.add(child);
    let output='';
    child.stdout.on('data',chunk=>{output+=chunk;});
    const done=once(child,'close').then(([code,signal])=>{workers.delete(child);return {code,signal,output};});
    child.stdin.end(JSON.stringify({run,planSHA256,rf2}));
    return {child,done};
  }
  try {
    const first=start();
    let timer;
    try {
      await Promise.race([committed,first.done.then(r=>{throw Error('Worker exited before provider commit: '+r.output);}),
        new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Provider commit timed out')),5000);})]);
    } finally { clearTimeout(timer); }
    assert.equal(first.child.kill('SIGKILL'),true);
    assert.equal((await first.done).signal,'SIGKILL');
    assert.equal((await releaseStatus({project:root,id:'test'})).status,'submission-uncertain');
    const twin=await Promise.all([start().done,start().done]);
    const responses=twin.map(result=>{
      assert.equal(result.code,0,result.output);
      return JSON.parse(result.output);
    });
    assert.ok(responses.some(result=>result.status==='completed'));
    assert.ok(responses.every(result=>['completed','busy'].includes(result.status)));
    assert.equal(submissions,1);
    const state=await releaseStatus({project:root,id:'test'});
    assert.equal(state.receipt.artifactSHA256,content.sha256);
    assert.equal(state.receipt.evidence,'local-provider-verified-digest');
    const replay=await start().done;
    assert.equal(JSON.parse(replay.output).receiptSHA256,state.receiptSHA256);
    assert.deepEqual(await artifactDigest(archive),content);
    assert.equal(submissions,1);
    const verified = {artifactSHA256:content.sha256,receiptSHA256:state.receiptSHA256,
      deliveries:submissions,receipts:1,compilerInvocations:0,rf2:state.receipt.rf2,resumeStates:responses.map(r=>r.status)};
    if (process.env.RINGOX_TEST_WHATIF_CLI) {
      const cli=process.env.RINGOX_TEST_WHATIF_CLI;
      const evidence=process.env.RINGOX_TEST_WHATIF_CASE;
      await exec(process.execPath,[cli,'plan','--question','Check release status after an interrupted Fieldnotes upload',
        '--target',target+'/','--kind','concurrent','--users','2','--out',evidence]);
      const scenario=path.join(evidence,'scenario.json');
      const spec=JSON.parse(await fs.readFile(scenario,'utf8'));
      spec.endpoints=[{method:'GET',path:'/receipt',expectedStatuses:[200]}];
      spec.budget={maxRequests:4,concurrency:2,timeoutMs:2000,maxDurationMs:5000};
      await fs.writeFile(scenario,JSON.stringify(spec));
      await exec(process.execPath,[cli,'run','--case',evidence,'--ack-target',target+'/']);
      const check=await exec(process.execPath,[cli,'verify','--case',evidence]);
      verified.whatif=JSON.parse(check.stdout);
    }
    console.log(JSON.stringify(verified));
    // A changed retained artifact must refuse even when a receipt exists.
    const staged=path.join(run,content.sha256+'.ipa');
    await fs.chmod(staged,0o600);
    await fs.appendFile(staged,'changed');
    await assert.rejects(releaseStatus({project:root,id:'test'}),/artifact changed/);
  } finally {
    for (const worker of workers) worker.kill('SIGKILL');
    for (const socket of onConnections) socket.destroy();
    await new Promise(resolve=>server.close(resolve));
    await fs.rm(root,{recursive:true,force:true});
  }
});

test('iOS upload gate checks each executable slice and separates SDK and deployment versions', async () => {
  const {iosUploadFindings}=await import('../scripts/release.mjs');
  const current={platform:2,minimum:[16,0,0],sdk:[26,5,0]};
  assert.deepEqual(iosUploadFindings([current]),[]);
  assert.deepEqual(iosUploadFindings([current,{...current,sdk:[16,0,0]}]),['IOS_UPLOAD_SDK_BELOW_26']);
  assert.deepEqual(iosUploadFindings([{...current,minimum:[12,9,0]}]),['IOS_UPLOAD_DEPLOYMENT_TARGET_BELOW_13']);
  assert.deepEqual(iosUploadFindings([current,{...current,platform:7}]),['IOS_DEVICE_BUILD_METADATA_REQUIRED']);
  assert.deepEqual(iosUploadFindings([null]),['IOS_DEVICE_BUILD_METADATA_REQUIRED']);
});

test('IPA inspector reads real load-command layouts rather than trusting Info.plist SDK labels', async () => {
  const root = await fs.realpath(await fs.mkdtemp(path.join(tmpdir(),'ringox-archive-metadata-')));
  const inspector=fileURLToPath(new URL('../scripts/release-inspect.py',import.meta.url));
  const archive=path.join(root,'fixture.ipa');
  try {
    await exec('python3',['-c',`
import plistlib, struct, sys, zipfile

def thin(platform, sdk):
    command = struct.pack("<6I", 0x32, 24, platform, 16 << 16, sdk << 16, 0)
    return struct.pack("<8I", 0xfeedfacf, 0x100000c, 0, 2, 1, len(command), 0, 0) + command

a, b = thin(2, 26), thin(2, 16)
offset = 48
fat = (struct.pack(">2I", 0xcafebabe, 2)
       + struct.pack(">5I", 0x100000c, 0, offset, len(a), 0)
       + struct.pack(">5I", 0x100000c, 2, offset+len(a), len(b), 0)
       + a + b)
with zipfile.ZipFile(sys.argv[1], "w") as z:
    z.writestr("Payload/Test.app/Info.plist", plistlib.dumps({
        "CFBundleExecutable":"Test", "CFBundleIdentifier":"com.example.test",
        "CFBundleShortVersionString":"1.0", "CFBundleVersion":"1", "DTSDKName":"iphoneos26.5",
    }))
    z.writestr("Payload/Test.app/Test",fat)
`,archive]);
    const result=await exec('python3',[inspector,archive]);
    assert.deepEqual(JSON.parse(result.stdout).buildVersions,[
      {platform:2,minimum:[16,0,0],sdk:[26,0,0]},
      {platform:2,minimum:[16,0,0],sdk:[16,0,0]},
    ]);
  } finally { await fs.rm(root,{recursive:true,force:true}); }
});
