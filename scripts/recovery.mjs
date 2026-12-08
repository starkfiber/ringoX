import fs from 'node:fs';
import path from 'node:path';
import {projectPath,assertWritableTree,sourceFingerprint,sameInputs,VERSION} from './execution.mjs';
const alive=pid=>{if(!Number.isSafeInteger(pid)||pid===0)return true;try{process.kill(pid,0);return true;}catch(e){return e.code!=='ESRCH';}};
export function recoverBuild(args){
 const project=projectPath(args.project),state=assertWritableTree(project,'.apple-blueprint');
 const lock=path.join(state,'build.lock');if(!fs.existsSync(lock))return {status:'no-pending-lock',project,rebuild:false};
 const before=fs.lstatSync(lock);if(!before.isFile()||before.isSymbolicLink())throw Error('Unsafe build lock');
 const raw=fs.readFileSync(lock,'utf8'),owner=JSON.parse(raw);
 if(!Number.isSafeInteger(owner.pid)||owner.pid<=0)throw Error('Invalid controller owner');
 if(!/^[a-f0-9-]{36}$/.test(owner.id))throw Error('Invalid run owner');
 const dir=assertWritableTree(project,`.apple-blueprint/runs/${owner.id}`);
 if(alive(owner.pid))return {status:'blocked',reason:'Build controller may still be alive',rebuild:false};
 const request=JSON.parse(fs.readFileSync(path.join(dir,'request.json'),'utf8'));
 if(request.project!==project)throw Error('Project binding mismatch');
 const runtime=JSON.parse(fs.readFileSync(path.join(dir,'runtime.json'),'utf8'));
 if(!Number.isSafeInteger(runtime.pid)||runtime.pid<=0||!Number.isSafeInteger(runtime.processGroup)||runtime.processGroup<=0||alive(runtime.pid)||alive(-runtime.processGroup))return {status:'blocked',reason:'Worker ownership is unresolved',rebuild:false};
 const worker=JSON.parse(fs.readFileSync(path.join(dir,'worker.json'),'utf8'));
 if(worker.status!=='built'||!worker.retainedArtifact||!worker.retainedContent)throw Error('No complete retained artifact to recover; keep uncertain work intact');
 const expected=path.join(state,'artifacts',owner.id);
 if(path.dirname(worker.retainedArtifact)!==expected||!worker.retainedArtifact.endsWith('.app'))throw Error('Artifact ownership mismatch');
 assertWritableTree(project,path.relative(project,worker.retainedArtifact));
 const sourceAfter=sourceFingerprint(project);
 if(!sameInputs(sourceAfter,request.fingerprint))throw Error('Source changed since interrupted build');
 const content=sourceFingerprint(worker.retainedArtifact,{ignoreBuildDirectories:false});
 if(content.sha256!==worker.retainedContent.sha256)throw Error('Retained artifact changed');
 if(args.confirmRecover!==true)return {status:'recoverable',id:owner.id,rebuild:false,artifact:worker.retainedArtifact,requiresConfirmation:true};
 const guard=path.join(state,'recovery.lock');const fd=fs.openSync(guard,'wx',0o600);
 try{
  if(fs.lstatSync(lock).ino!==before.ino||fs.readFileSync(lock,'utf8')!==raw)throw Error('Build lock changed during recovery');
  const receipt=path.join(dir,'receipt.json');
  const result={id:owner.id,version:VERSION,status:'built',startedAt:owner.startedAt??runtime.startedAt??new Date().toISOString(),recovered:true,rebuild:false,project,source:request.fingerprint,sourceAfter,sourceStable:true,worker,outputRetained:true,finishedAt:new Date().toISOString(),note:'Recovered completed retained output after controller interruption. No compiler was started.'};
  if(fs.existsSync(receipt)){
   const old=JSON.parse(fs.readFileSync(receipt,'utf8'));
   if(old.id!==owner.id||old.recovered!==true||old.worker?.retainedContent?.sha256!==content.sha256)throw Error('Conflicting receipt; preserved for inspection');
  }else fs.writeFileSync(receipt,JSON.stringify(result,null,2)+'\n',{flag:'wx',mode:0o600});
  if(fs.existsSync(path.join(dir,'recovered-build.lock')))throw Error('Previous lock record exists; inspect it');
  fs.renameSync(lock,path.join(dir,'recovered-build.lock'));
  return {...JSON.parse(fs.readFileSync(receipt,'utf8')),receiptPath:receipt};
 }finally{fs.closeSync(fd);fs.unlinkSync(guard);}
}
