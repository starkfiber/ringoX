import {withDeviceLease} from './lease.mjs';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import crypto from 'node:crypto';
import {runProcess,runManaged,planBuild,toolsOnHost,qualificationPolicy,cacheEnvironment,assertWritableTree,findExecutable,requireString,sourceFingerprint} from './execution.mjs';

export function verifyApp(args) {
  requireString(args.app,'app');
  if(!path.isAbsolute(args.app)||!args.app.endsWith('.app'))throw Error('Expected an absolute .app path');
  const app=fs.realpathSync(args.app);
  if(!fs.statSync(app).isDirectory())throw Error('App bundle is not a directory');
  const mac=fs.existsSync(path.join(app,'Contents','Info.plist'));
  const info=path.join(app,mac?'Contents/Info.plist':'Info.plist');
  const data=runProcess('/usr/bin/plutil',['-convert','json','-o','-',info]);
  if(!data.ok)throw Error('Cannot parse app Info.plist');
  const plist=JSON.parse(data.stdout);requireString(plist.CFBundleIdentifier,'bundle identifier');
  const signature=runProcess('/usr/bin/codesign',['--verify','--deep','--strict',app]);
  const details=runProcess('/usr/bin/codesign',['-d','--verbose=4',app]);
  const team=/^TeamIdentifier=(.+)$/m.exec(details.stderr)?.[1]??null;
  const identifier=/^Identifier=(.+)$/m.exec(details.stderr)?.[1]??null;
  let profile=null;
  if(!mac) {
    const decoded=runProcess('/usr/bin/security',['cms','-D','-i',path.join(app,'embedded.mobileprovision')]);
    if(decoded.ok) {
      const python=findExecutable('python3');
      const converted=python?runProcess(python,[fileURLToPath(new URL('./profile-summary.py',import.meta.url))],{input:decoded.stdout,stdio:['pipe','pipe','pipe']}):{ok:false};
      if(converted.ok) {
        profile=JSON.parse(converted.stdout);
      }
    }
  }
  return {status:signature.ok&&identifier===plist.CFBundleIdentifier?'verified':'failed',app,platform:mac?'macos':'ios',
    bundleVersion:plist.CFBundleVersion??null,shortVersion:plist.CFBundleShortVersionString??null,installReady:typeof plist.CFBundleVersion==='string'&&!!plist.CFBundleVersion.trim()&&typeof plist.CFBundleShortVersionString==='string'&&!!plist.CFBundleShortVersionString.trim(),
    bundleID:plist.CFBundleIdentifier,signatureIdentifier:identifier,teamID:team,profile,
    content:sourceFingerprint(app,{ignoreBuildDirectories:false}),note:'Signature validity is not App Review acceptance or proof that an installed app keeps its data.'};
}
export async function installApp(args){requireString(args.udid,'udid',/^[A-Fa-f0-9-]{20,64}$/);return withDeviceLease(args.udid,()=>installAppUnleased(args));}
async function installAppUnleased(args) {
  requireString(args.expectedBundleID,'expectedBundleID');requireString(args.expectedTeamID,'expectedTeamID',/^[A-Z0-9]{10}$/);
  requireString(args.udid,'udid',/^[A-Fa-f0-9-]{20,64}$/);
  if(args.confirmInstall!==true)throw Error('confirmInstall must explicitly be true');
  if(args.update!==undefined&&typeof args.update!=='boolean')throw Error('update must be boolean');
  if(!['devicectl','libimobiledevice'].includes(args.backend))throw Error('Choose a qualified device backend explicitly');
  const check=verifyApp(args);
  if(check.platform!=='ios'||check.status!=='verified'||check.bundleID!==args.expectedBundleID||check.teamID!==args.expectedTeamID)throw Error('App signature, platform, bundle or team identity mismatch');
  if(!check.profile||check.profile.expired||!check.profile.teamIDs?.includes(args.expectedTeamID)||check.profile.applicationIdentifier!==`${args.expectedTeamID}.${args.expectedBundleID}`)throw Error('Missing, expired or mismatched provisioning profile');
  if(!check.installReady)throw Error('App must declare CFBundleVersion and CFBundleShortVersionString before installation');
  const before=check.content.sha256;
  const executable=args.backend==='devicectl'?'/usr/bin/xcrun':findExecutable('ideviceinstaller');
  if(!executable)return {status:'blocked',reason:'Requested device backend is unavailable'};
  if(args.backend==='libimobiledevice') {
    const marker=check.app.indexOf('/.apple-blueprint/');
    const project=args.project??(marker>0?check.app.slice(0,marker):null);
    if(!project)throw Error('An explicit managed project is required for cached IPA packaging');
    const plan=planBuild({project});if(!plan.ready)return {status:'blocked',gates:plan.gates};
    const id=crypto.randomUUID();const dir=assertWritableTree(plan.project,`.apple-blueprint/install-runs/${id}`);fs.mkdirSync(dir,{recursive:true,mode:0o700});
    const request=path.join(dir,'request.json');fs.writeFileSync(request,JSON.stringify({...args,app:check.app}),{flag:'wx',mode:0o600});
    const tools=toolsOnHost(plan.project);
    const result=await runManaged(tools.python,[tools.bank,'run',`${plan.cacheLabel}-install`,'--',process.execPath,fileURLToPath(new URL('./install-worker.mjs',import.meta.url)),request],{cwd:plan.project,env:cacheEnvironment(qualificationPolicy(plan.project))});
    const receipt=path.join(dir,'receipt.json');
    if(!fs.existsSync(receipt))return {status:'failed',exitCode:result.code,reason:'Installer did not commit a receipt'};
    return {...JSON.parse(fs.readFileSync(receipt,'utf8')),receiptPath:receipt};
  }
  const argv=args.backend==='devicectl'?['devicectl','device','install','app','--device',args.udid,check.app]:['-u',args.udid,'install',check.app];
  const result=runProcess(executable,argv,{timeout:120000});
  return {status:result.ok?'installed':'failed',exitCode:result.code,backend:args.backend,bundleID:check.bundleID,
    sourceStable:before===sourceFingerprint(check.app,{ignoreBuildDirectories:false}).sha256,dataPreservation:'not-tested',
    note:'No uninstall or re-sign was performed. Installer success is not a launch or data-preservation test.'};
}
export function launchApp(args) {
  if(args.platform==='macos') {
    const app=verifyApp(args);
    if(app.platform!=='macos'||app.status!=='verified')throw Error('Expected a verified macOS app');
    const result=runProcess('/usr/bin/open',['-n',app.app]);
    return {status:result.ok?'launch-requested':'failed',exitCode:result.code,visualAcceptance:'not-tested'};
  }
  if(args.platform!=='ios')throw Error('platform must be macos or ios');
  requireString(args.bundleID,'bundleID',/^[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$/);
  requireString(args.udid,'udid',/^[A-Fa-f0-9-]{20,64}$/);
  const xtool=findExecutable('xtool');if(!xtool)return {status:'blocked',reason:'xtool is not installed'};
  const result=runProcess(xtool,['launch','--udid',args.udid,args.bundleID],{timeout:30000});
  return {status:result.ok?'launch-requested':'failed',exitCode:result.code,visualAcceptance:'not-tested'};
}
