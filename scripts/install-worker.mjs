import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {verifyApp} from './device.mjs';
import {runProcess,findExecutable,sourceFingerprint,sameInputs} from './execution.mjs';
const file=process.argv[2];
try {
  const args=JSON.parse(fs.readFileSync(file,'utf8')),check=verifyApp(args);
  if(check.status!=='verified'||check.bundleID!==args.expectedBundleID||check.teamID!==args.expectedTeamID||check.profile?.expired!==false)throw Error('Signature or identity changed before packaging');
  const tmp=process.env.TMPDIR;if(!tmp||!process.env.XDG_CACHE_HOME)throw Error('CachePlus environment required');
  const packaging=path.join(tmp,'ipa-'+path.basename(path.dirname(file)));fs.mkdirSync(path.join(packaging,'Payload'),{recursive:true,mode:0o700});
  fs.cpSync(check.app,path.join(packaging,'Payload',path.basename(check.app)),{recursive:true,errorOnExist:true,force:false});
  const stagedApp=path.join(packaging,'Payload',path.basename(check.app));
  const staged=verifyApp({app:stagedApp});if(staged.status!=='verified'||staged.content.sha256!==check.content.sha256)throw Error('Staged signed artifact differs from the checked original');
  const ipa=path.join(packaging,'Application.ipa');
  const packed=runProcess('/usr/bin/ditto',['-c','-k','--norsrc','--noextattr','--keepParent',path.join(packaging,'Payload'),ipa],{timeout:30000});
  if(!packed.ok)throw Error('IPA packaging failed');
  const members=runProcess('/usr/bin/unzip',['-Z1',ipa]);
  if(!members.ok||members.stdout.split('\n').some(name=>name.split('/').some(part=>part.startsWith('._')||part==='__MACOSX')))throw Error('IPA contains unsupported AppleDouble metadata');
  const pkg=findExecutable('pkg-config');
  if(!pkg)throw Error('pkg-config and installed libimobiledevice development libraries are required');
  const flags=runProcess(pkg,['--cflags','--libs','libimobiledevice-1.0','libplist-2.0']);
  if(!flags.ok)throw Error('Native installation library development files are unavailable');
  const compiler='/usr/bin/clang',bridgeSource=fileURLToPath(new URL('./install-bridge.c',import.meta.url)),bridge=path.join(packaging,'install-bridge');
  const compiled=runProcess(compiler,['-std=c11','-Wall','-Wextra','-Werror',...flags.stdout.trim().split(/\s+/),bridgeSource,'-o',bridge],{timeout:30000});
  if(!compiled.ok)throw Error('Native installation adapter compilation failed: '+compiled.stderr.slice(-1500));
  const started=Date.now();
  const stagingID=crypto.randomUUID();
  const installed=runProcess(bridge,[args.udid,stagedApp,stagingID],{timeout:115000});
  const events=installed.stdout.split('\n').filter(Boolean).map(line=>{try{return JSON.parse(line);}catch{return {stage:'invalid-output'};}});
  const unchanged=sameInputs(sourceFingerprint(check.app,{ignoreBuildDirectories:false}),check.content);
  const receipt={status:installed.ok&&unchanged?'installed':'failed',backend:'libimobiledevice',operation:args.update?'replace':'install',installerVerb:'native-install',elapsedMs:Date.now()-started,events,stagingID,deviceStagingCleaned:events.some(e=>e.stage==='staging-cleanup'&&[0,8].includes(e.code)),bridgeSHA256:crypto.createHash('sha256').update(fs.readFileSync(bridgeSource)).digest('hex'),exitCode:installed.code,sourceStable:unchanged,
    bundleID:check.bundleID,ipaBytes:fs.statSync(ipa).size,dataPreservation:'not-tested'};
  if(!installed.ok){
    receipt.errorCode=installed.code===124||installed.error==='ETIMEDOUT'?'INSTALL_COMPLETION_UNKNOWN':'DEVICE_INSTALL_FAILED';
    receipt.retrySafe=false;
    receipt.diagnostic=(installed.stderr+'\n'+installed.stdout).slice(-2000).replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,'[EMAIL REDACTED]');
    if(receipt.diagnostic.includes('maximum number of installed apps using a free developer profile')){
      receipt.errorCode='DEVICE_FREE_APP_LIMIT';receipt.requiredAction='Use a paid developer team, or preserve and explicitly approve removing a different free-signed app. Never uninstall automatically.';
    }
  }
  fs.writeFileSync(path.join(path.dirname(file),'receipt.json'),JSON.stringify(receipt,null,2),{flag:'wx',mode:0o600});
  if(!installed.ok||!unchanged)process.exitCode=1;
} catch(error){process.stderr.write(error.message+'\n');process.exitCode=1;}
