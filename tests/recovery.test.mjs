import {test} from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
import {recoverBuild} from '../scripts/recovery.mjs';import {sourceFingerprint} from '../scripts/execution.mjs';
function fixture(){const p=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'apple-recovery-')));const id='11111111-1111-4111-8111-111111111111',state=path.join(p,'.apple-blueprint'),run=path.join(state,'runs',id),app=path.join(state,'artifacts',id,'Fixture.app');
 fs.mkdirSync(run,{recursive:true});fs.mkdirSync(app,{recursive:true});fs.writeFileSync(path.join(p,'source.txt'),'original');fs.writeFileSync(path.join(app,'binary'),'synthetic-artifact');
 fs.writeFileSync(path.join(state,'build.lock'),JSON.stringify({id,pid:2000000000}));fs.writeFileSync(path.join(run,'request.json'),JSON.stringify({project:p,fingerprint:sourceFingerprint(p)}));fs.writeFileSync(path.join(run,'runtime.json'),JSON.stringify({pid:2000000000,processGroup:2000000000}));fs.writeFileSync(path.join(run,'worker.json'),JSON.stringify({status:'built',retainedArtifact:app,retainedContent:sourceFingerprint(app,{ignoreBuildDirectories:false})}));return {p,state,run,app};}
test('recovery refuses live owners, then adopts one receipt without rebuilding and retains lock evidence',()=>{const f=fixture();try{
 const lock=JSON.parse(fs.readFileSync(path.join(f.state,'build.lock')));fs.writeFileSync(path.join(f.state,'build.lock'),JSON.stringify({...lock,pid:process.pid}));assert.equal(recoverBuild({project:f.p,confirmRecover:true}).status,'blocked');
 fs.writeFileSync(path.join(f.state,'build.lock'),JSON.stringify(lock));assert.equal(recoverBuild({project:f.p}).status,'recoverable');assert.equal(fs.existsSync(path.join(f.run,'receipt.json')),false);
 const r=recoverBuild({project:f.p,confirmRecover:true});assert.equal(r.recovered,true);assert.equal(r.rebuild,false);assert.ok(fs.existsSync(path.join(f.run,'recovered-build.lock')));assert.equal(recoverBuild({project:f.p,confirmRecover:true}).status,'no-pending-lock');
 }finally{fs.rmSync(f.p,{recursive:true,force:true});}});
test('recovery preserves changed inputs and artifacts rather than declaring success',()=>{for(const target of ['source','artifact']){const f=fixture();try{
 fs.writeFileSync(target==='source'?path.join(f.p,'source.txt'):path.join(f.app,'binary'),'changed');assert.throws(()=>recoverBuild({project:f.p,confirmRecover:true}),/changed/);assert.ok(fs.existsSync(path.join(f.state,'build.lock')));assert.equal(fs.existsSync(path.join(f.run,'receipt.json')),false);
 }finally{fs.rmSync(f.p,{recursive:true,force:true});}}});

test('controller dies after promotion, then concurrent CLI resumes commit exactly one receipt', async () => {
 const {spawn} = await import('node:child_process');
 const {fileURLToPath} = await import('node:url');
 const cli = fileURLToPath(new URL('../scripts/blueprint.mjs',import.meta.url));
 const f = fixture();

 function run(program, args, env = process.env) {
  return new Promise((resolve,reject) => {
   const proc = spawn(program,args,{env,stdio:['ignore','pipe','pipe']});
   let stdout='', stderr='';
   proc.stdout.setEncoding('utf8').on('data',chunk=>{stdout+=chunk;});
   proc.stderr.setEncoding('utf8').on('data',chunk=>{stderr+=chunk;});
   proc.once('error',reject);
   proc.once('close',(status,signal)=>resolve({status,signal,stdout,stderr}));
  });
 }

 try {
  const lock = path.join(f.state,'build.lock');
  const receiptPath = path.join(f.run,'receipt.json');
  const artifactBefore = sourceFingerprint(f.app,{ignoreBuildDirectories:false});
  const crash = await run(process.execPath,['-e',`
    const fs=require('node:fs');
    const file=process.argv[1];
    const owner=JSON.parse(fs.readFileSync(file,'utf8'));
    fs.writeFileSync(file,JSON.stringify({...owner,pid:process.pid}));
    process.kill(process.pid,'SIGKILL');
  `,lock]);
  assert.equal(crash.signal,'SIGKILL');
  assert.equal(fs.existsSync(receiptPath),false);

  // An unexpected PATH-based compiler launch leaves a marker before failing.
  const guardBin = path.join(f.state,'bin');
  fs.mkdirSync(guardBin);
  const compilerMarker = path.join(f.state,'compiler-started');
  for (const name of ['swift','swiftc','xcrun','xcodebuild','xtool'])
   fs.writeFileSync(path.join(guardBin,name),'#!/bin/sh\nprintf attempted > "$RINGOX_COMPILER_MARKER"\nexit 99\n',{mode:0o700});
  const env = {...process.env,PATH:guardBin+path.delimiter+process.env.PATH,RINGOX_COMPILER_MARKER:compilerMarker};
  const args = [cli,'recover-build','--project',f.p,'--confirmRecover','true'];
  const results = await Promise.all([run(process.execPath,args,env),run(process.execPath,args,env)]);
  const successful = results.filter(r=>r.status===0).map(r=>JSON.parse(r.stdout));
  assert.equal(successful.filter(r=>r.recovered===true).length,1);
  const receipt = JSON.parse(fs.readFileSync(receiptPath,'utf8'));
  assert.equal(receipt.rebuild,false);
  assert.equal(fs.existsSync(compilerMarker),false);
  assert.deepEqual(sourceFingerprint(f.app,{ignoreBuildDirectories:false}),artifactBefore);
  assert.equal(fs.readdirSync(path.dirname(f.run)).length,1);
  assert.equal(fs.existsSync(path.join(f.run,'recovered-build.lock')),true);
  const replay = await run(process.execPath,args,env);
  assert.equal(JSON.parse(replay.stdout).status,'no-pending-lock');
  assert.deepEqual(JSON.parse(fs.readFileSync(receiptPath,'utf8')),receipt);
 } finally { fs.rmSync(f.p,{recursive:true,force:true}); }
});
