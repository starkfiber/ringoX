// Private worker: invoked by CachePlus, never advertised as a standalone bypass.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {spawn} from 'node:child_process';
import {planBuild,sourceFingerprint,sameInputs,assertWritableTree,toolsOnHost,physicalFree} from './execution.mjs';
import {spawnSync} from 'node:child_process';

async function main() {
  const request=process.argv[2];
  if(!request||!path.isAbsolute(request)) throw Error('Expected an absolute build request');
  const original=JSON.parse(fs.readFileSync(request,'utf8'));
  const plan=planBuild({project:original.project,configuration:original.configuration,sign:original.sign,retainArtifact:original.retainArtifact,udid:original.udid});
  if(!plan.ready || !sameInputs(plan.fingerprint,original.fingerprint)) throw Error('Admission or source changed before build');
  const tmp=process.env.TMPDIR,cache=process.env.XDG_CACHE_HOME;
  if(!tmp||!cache||path.basename(path.dirname(tmp.replace(/\/$/,'')))!==`slot-${plan.cacheLabel}`) throw Error('Worker requires its exact CachePlus slot');
  const slot=fs.realpathSync(path.dirname(tmp.replace(/\/$/,'')));
  if(fs.realpathSync(cache)!==path.join(slot,'cache')) throw Error('Cache directory does not belong to slot');
  fs.writeFileSync(path.join(path.dirname(request),'runtime.json'),JSON.stringify({pid:process.pid,processGroup:process.pid,startedAt:new Date().toISOString()}),{flag:'wx',mode:0o600});
  const output=path.join(slot,'target',`build-${crypto.randomUUID()}`);fs.mkdirSync(output,{recursive:true,mode:0o700});
  const env={...process.env,CLANG_MODULE_CACHE_PATH:path.join(cache,'clang'),SWIFTPM_MODULECACHE_OVERRIDE:path.join(cache,'swift-modules'),XTL_TMPDIR:path.join(tmp,'xtool')};
  const commands=[];let stopped=false;let active=null;let forceCancel=null;let stopReason=null;let samples=0;let peakAllocatedKiB=0;let ownedStaging=null;let stagingKiB=0;
  const stop=()=>{stopped=true;};process.on('SIGTERM',stop);process.on('SIGINT',stop);
  const cancellation=setInterval(()=>{
    let overBudget=false;
    if(plan.admission&&++samples%5===0){
      if(physicalFree()<plan.admission.minimumFreeGiB*1024**3||Date.parse(plan.admission.expiresAt)<=Date.now()){overBudget=true;stopReason='Qualification free-space/expiry guard';}
      if(samples%25===0){const size=spawnSync('/usr/bin/du',['-sk',slot,...(ownedStaging?[ownedStaging]:[])],{encoding:'utf8',timeout:10000});const kib=size.stdout.trim().split('\n').reduce((sum,line)=>sum+Number.parseInt(line),0);peakAllocatedKiB=Math.max(peakAllocatedKiB,kib||0);if(size.status!==0||!Number.isFinite(kib)||kib>plan.admission.maximumJobGiB*1024**2){overBudget=true;stopReason='Qualification job-size guard';}}
    }
    if(!stopped&&(overBudget||fs.existsSync(path.join(path.dirname(request),'cancel.request')))){
      stopped=true;
      try{process.kill(-process.pid,'SIGTERM');}catch{active?.kill('SIGTERM');}
      forceCancel=setTimeout(()=>{try{process.kill(-process.pid,'SIGKILL');}catch{active?.kill('SIGKILL');}},5000);
    }
  },200);cancellation.unref();
  async function execute(command,args,timeout=10*60*1000) {
    if(stopped) throw Error('Build cancelled');
    const start=performance.now();
    const result=await new Promise((resolve,reject)=>{
      const child=spawn(command,args,{cwd:plan.project,env,stdio:['ignore','pipe','pipe'],shell:false});active=child;
      // Children remain in CachePlus's worker process group so the bank can stop the entire tree.
      let bytes=0;let timeoutHit=false;let captured='';
      const timer=setTimeout(()=>{timeoutHit=true;try{process.kill(-process.pid,'SIGTERM');}catch{child.kill('SIGTERM');}},timeout);
      const force=setTimeout(()=>{if(timeoutHit)try{process.kill(-process.pid,'SIGKILL');}catch{child.kill('SIGKILL');}},timeout+5000);
      const collect=chunk=>{bytes+=chunk.length;captured=(captured+chunk.toString()).slice(-65536);};
      child.stdout.on('data',collect);child.stderr.on('data',collect);
      child.on('error',error=>{clearTimeout(timer);clearTimeout(force);active=null;reject(error);});
      child.on('close',(code,signal)=>{clearTimeout(timer);clearTimeout(force);active=null;
        // Private project-local diagnostics, never returned by HTTP or put into receipts.
        const text=captured.replace(/-----BEGIN[^\n]*PRIVATE KEY-----[\s\S]*?(?:-----END[^\n]*PRIVATE KEY-----|$)/g,'[PRIVATE KEY REDACTED]').replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,'[EMAIL REDACTED]').replace(/(authorization\s*[:=]\s*(?:bearer|basic)\s+|password\s*[:=]\s*)\S+/gi,'$1[REDACTED]');
        const diagnostic=assertWritableTree(plan.project,`${path.relative(plan.project,path.dirname(request))}/diagnostics.log`);
        fs.appendFileSync(diagnostic,`\n[${path.basename(command)}]\n${text}\n`,{mode:0o600});
        resolve({code,signal,timeoutHit,outputBytes:bytes});});
    });
    commands.push({command:path.basename(command),elapsedMs:Math.round(performance.now()-start),...result});
    if(result.code!==0||result.timeoutHit||stopped) throw Error(`Build step failed: ${path.basename(command)} (${result.code??result.signal})`);
  }
  const tools=toolsOnHost(plan.project);const ownedLinks=[];let artifact=null;let receipt;
  function cleanupLinks() {
    while(ownedLinks.length) {
      const {link,target}=ownedLinks.pop();
      if(fs.lstatSync(link).isSymbolicLink()&&fs.readlinkSync(link)===target)fs.unlinkSync(link);
      else throw Error('Generated output link changed; left untouched for review');
    }
  }
  function cleanupStaging(){
    if(!ownedStaging)return;
    const marker=path.join(ownedStaging,'.blueprint-owner');
    if(fs.readFileSync(marker,'utf8')!==path.basename(path.dirname(request)))throw Error('Packaging staging ownership changed; preserved');
    const entries=fs.readdirSync(ownedStaging);if(entries.some(name=>name!=='.blueprint-owner'&&name!=='.xtool-tmp'&&!name.endsWith('.app')))throw Error('Unexpected packaging staging contents; preserved');
    fs.rmSync(ownedStaging,{recursive:true});ownedStaging=null;
  }
  try {
    if(plan.config.engine==='macos-swift') {
      artifact=path.join(output,`${plan.config.name}.app`);
      const contents=path.join(artifact,'Contents');
      fs.mkdirSync(path.join(contents,'MacOS'),{recursive:true});
      const binary=path.join(contents,'MacOS',plan.config.name);
      if(plan.buildDriver==='swiftpm') {
        const scratch=path.join(cache,'mac-swiftpm');
        fs.mkdirSync(scratch,{recursive:true});
        if(fs.realpathSync(scratch)!==scratch)throw Error('Unsafe SwiftPM cache path');
        await execute('/usr/bin/xcrun',['swift','build','--scratch-path',scratch,
          '--configuration',plan.configuration,'--product',plan.config.name,'--disable-automatic-resolution']);
        const product=fs.realpathSync(path.join(scratch,plan.configuration,plan.config.name));
        if(!product.startsWith(scratch+path.sep)||!fs.statSync(product).isFile())throw Error('SwiftPM product is outside the build cache');
        fs.copyFileSync(product,binary,fs.constants.COPYFILE_EXCL);
      } else {
        const sources=[];
        function scan(dir){
          for(const entry of fs.readdirSync(dir,{withFileTypes:true})){
            const file=path.join(dir,entry.name);
            if(entry.isDirectory())scan(file);
            else if(entry.isFile()&&file.endsWith('.swift'))sources.push(file);
          }
        }
        scan(path.join(plan.project,'Sources'));
        if(!sources.length)throw Error('No Swift source files');
        const triple=`${process.arch==='arm64'?'arm64':'x86_64'}-apple-macos15.0`;
        const kernelDirectory=path.join(plan.project,'Sources','FieldnotesRF2');
        const kernel=path.join(kernelDirectory,'tag-membership.c');
        const linkInputs=[];
        if(fs.existsSync(kernel)) {
          const object=path.join(output,'tag-membership.o');
          await execute('/usr/bin/xcrun',['clang','-target',triple,'-O2','-c',kernel,'-o',object]);
          linkInputs.push('-I',path.join(kernelDirectory,'include'),object);
        }
        await execute('/usr/bin/xcrun',['swiftc','-parse-as-library','-target',triple,...linkInputs,
          ...sources,'-module-cache-path',path.join(cache,'swift-modules'),'-o',binary,...(plan.configuration==='release'?['-O']:['-Onone','-g'])]);
      }
      fs.writeFileSync(path.join(contents,'Info.plist'),`<?xml version="1.0" encoding="UTF-8"?><plist version="1.0"><dict><key>CFBundleIdentifier</key><string>${plan.config.bundleID}</string><key>CFBundleExecutable</key><string>${plan.config.name}</string><key>CFBundleName</key><string>${plan.config.name}</string><key>CFBundlePackageType</key><string>APPL</string><key>CFBundleShortVersionString</key><string>1.0</string><key>CFBundleVersion</key><string>1</string><key>NSHighResolutionCapable</key><true/></dict></plist>`);
      await execute('/usr/bin/codesign',['--force','--sign','-',artifact]);
      await execute('/usr/bin/codesign',['--verify','--strict',artifact]);
    } else if(plan.config.engine==='xcode') {
      const sdk={macos:'macosx',ios:'iphoneos','ios-simulator':'iphonesimulator'}[plan.config.platform];
      const destination={macos:'generic/platform=macOS',ios:'generic/platform=iOS','ios-simulator':'generic/platform=iOS Simulator'}[plan.config.platform];
      const configuration=plan.configuration==='debug'?'Debug':'Release';
      const selection=plan.config.target?['-target',plan.config.target,
        `SYMROOT=${path.join(output,'DerivedData/Build/Products')}`,`OBJROOT=${path.join(output,'DerivedData/Build/Intermediates.noindex')}`,
        `CONFIGURATION_BUILD_DIR=${path.join(output,'DerivedData/Build/Products',`${configuration}-${sdk}`)}`,
        `SHARED_PRECOMPS_DIR=${path.join(cache,'precompiled')}`]:['-scheme',plan.config.scheme,'-destination',destination,'-derivedDataPath',path.join(output,'DerivedData')];
      await execute(tools.xcodebuild,[plan.config.projectFile.endsWith('.xcworkspace')?'-workspace':'-project',path.join(plan.project,plan.config.projectFile),...selection,
        '-configuration',configuration,'-sdk',sdk,'-resultBundlePath',path.join(output,'Build.xcresult'),
        '-clonedSourcePackagesDirPath',path.join(cache,'packages'),'-disableAutomaticPackageResolution',
        ...(plan.sign?['-allowProvisioningUpdates','CODE_SIGNING_ALLOWED=YES','CODE_SIGN_STYLE=Automatic',`DEVELOPMENT_TEAM=${plan.config.developmentTeam}`]:['CODE_SIGNING_ALLOWED=NO']),
        `CLANG_MODULE_CACHE_PATH=${path.join(cache,'clang')}`,'build']);
      const products=path.join(output,'DerivedData','Build','Products'),apps=[];
      for(const folder of fs.readdirSync(products,{withFileTypes:true}))if(folder.isDirectory()){
        const dir=path.join(products,folder.name);for(const entry of fs.readdirSync(dir,{withFileTypes:true}))if(entry.isDirectory()&&entry.name.endsWith('.app'))apps.push(path.join(dir,entry.name));
      }
      if(apps.length!==1)throw Error('Expected exactly one app target; use an isolated app scheme');artifact=apps[0];
    } else {
      for(const [name,folder]of [['.build','xtool-build']]) {
        const link=assertWritableTree(plan.project,name),target=path.join(output,folder);fs.mkdirSync(target);
        fs.symlinkSync(target,link,'dir');ownedLinks.push({link,target});
      }
      // xtool's generated manifest uses ../.. for RootPackage. A symlinked xtool/
      // changes that meaning. Keep its tiny packaging stage adjacent to source,
      // meter it, then move the product into the bank before completing the job.
      ownedStaging=assertWritableTree(plan.project,'xtool');fs.mkdirSync(ownedStaging,{mode:0o700});
      fs.writeFileSync(path.join(ownedStaging,'.blueprint-owner'),path.basename(path.dirname(request)),{flag:'wx',mode:0o600});
      await execute(tools.xtool,['dev','build','--configuration',plan.configuration,...(plan.sign?['--sign']:[])]);
      const products=path.join(output,'xtool-products');fs.mkdirSync(products);
      const apps=fs.readdirSync(ownedStaging).filter(name=>name.endsWith('.app'));
      if(apps.length!==1)throw Error('Expected exactly one packaged app from xtool');
      const size=spawnSync('/usr/bin/du',['-sk',ownedStaging],{encoding:'utf8',timeout:10000});stagingKiB=Number.parseInt(size.stdout)||0;
      fs.cpSync(path.join(ownedStaging,apps[0]),path.join(products,apps[0]),{recursive:true,errorOnExist:true,force:false});
      artifact=path.join(products,apps[0]);
    }
    cleanupStaging();
    cleanupLinks();
    const after=sourceFingerprint(plan.project);
    if(!sameInputs(after,plan.fingerprint)) throw Error('Project inputs changed during build; no stable-source success claimed');
    receipt={status:'built',engine:plan.config.engine,buildDriver:plan.buildDriver,output,artifact,artifactContent:artifact?sourceFingerprint(artifact,{ignoreBuildDirectories:false}):null,commands,source:after,signing:plan.config.engine==='macos-swift'?'ad-hoc-local':plan.sign?(plan.config.engine==='xtool-ios'?'xtool-identity-rewrite':'xcode-development'):'unsigned',visualAcceptance:'not-tested'};
    if(plan.retainArtifact) {
      if(!artifact||!artifact.endsWith('.app'))throw Error('Only a packaged app can be retained');
      const relative=`.apple-blueprint/artifacts/${path.basename(path.dirname(request))}/${path.basename(artifact)}`;
      const destination=assertWritableTree(plan.project,relative);fs.mkdirSync(path.dirname(destination),{recursive:true,mode:0o700});
      fs.cpSync(artifact,destination,{recursive:true,errorOnExist:true,force:false});
      const retained=sourceFingerprint(destination,{ignoreBuildDirectories:false});
      if(retained.sha256!==receipt.artifactContent.sha256)throw Error('Retained app digest mismatch');
      receipt.retainedArtifact=destination;receipt.retainedContent=retained;
    }
  } catch(error) {
    receipt={status:'failed',reason:stopReason??error.message,commands,output,visualAcceptance:'not-tested'};process.exitCode=1;
  } finally {
    clearInterval(cancellation);if(forceCancel)clearTimeout(forceCancel);
    try {cleanupStaging();cleanupLinks();}catch(error){receipt={...receipt,status:'failed',reason:error.message};process.exitCode=1;}
    process.removeListener('SIGTERM',stop);process.removeListener('SIGINT',stop);
  }
  const usage=spawnSync('/usr/bin/du',['-sk',slot],{encoding:'utf8',timeout:10000});
  receipt.cacheUsage={allocatedKiB:Number.parseInt(usage.stdout)||null,peakSampledKiB:peakAllocatedKiB,transientProjectPackagingKiB:stagingKiB,admission:plan.admission};
  fs.writeFileSync(path.join(path.dirname(request),'worker.json'),JSON.stringify(receipt,null,2),{mode:0o600,flag:'wx'});
}
main().catch(error=>{process.stderr.write(error.message+'\n');process.exitCode=1;});
