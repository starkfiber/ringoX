import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {createStarter} from '../scripts/starter.mjs';
import {executableDigest,locateCacheBank} from '../scripts/execution.mjs';

test('iOS starter exports a library product required by real xtool planning',()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'blueprint-ios-regression-'));
  try{const app=path.join(dir,'Phone');createStarter({directory:app,name:'Phone',bundleID:'com.example.phone',platform:'ios'});
    const p=fs.readFileSync(path.join(app,'Package.swift'),'utf8');assert.ok(p.includes('.library(name:'));assert.ok(p.includes('.target(name:'));assert.equal(p.includes('.executableTarget'),false);
    assert.match(fs.readFileSync(path.join(app,'xtool.yml'),'utf8'),/^skipLSP: true$/m);
  }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
test('bundled xtool pin covers its CLI wrapper and real Mach-O, not wrapper alone',()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'blueprint-tool-pin-'));
  try{const bin=path.join(dir,'Tool.app/Contents/Resources/bin/xtool'),macho=path.join(dir,'Tool.app/Contents/MacOS/xtool');
    fs.mkdirSync(path.dirname(bin),{recursive:true});fs.mkdirSync(path.dirname(macho),{recursive:true});fs.writeFileSync(bin,'#!/bin/sh\n');fs.writeFileSync(macho,'synthetic-first-binary');
    const first=executableDigest(bin);fs.writeFileSync(macho,'synthetic-other-binary');assert.notEqual(executableDigest(bin),first);
  }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
test('profile expiry parser handles actual plist Date values and does not emit device IDs',()=>{
  const script=fileURLToPath(new URL('../scripts/profile-summary.py',import.meta.url));
  const xml='<?xml version="1.0"?><plist version="1.0"><dict><key>ExpirationDate</key><date>2099-01-01T00:00:00Z</date><key>TeamIdentifier</key><array><string>ABCDEFGHIJ</string></array><key>ProvisionedDevices</key><array><string>synthetic-private-device</string></array><key>Entitlements</key><dict><key>application-identifier</key><string>ABCDEFGHIJ.com.example.test</string></dict></dict></plist>';
  const result=spawnSync('/usr/bin/python3',[script],{input:xml,encoding:'utf8'});assert.equal(result.status,0,result.stderr);
  const p=JSON.parse(result.stdout);assert.equal(p.expired,false);assert.equal(p.applicationIdentifier,'ABCDEFGHIJ.com.example.test');assert.equal(result.stdout.includes('synthetic-private-device'),false);
});

test('CachePlus discovery chooses installed numeric version and falls back without inventing a mount',()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'blueprint-cache-discovery-'));
  try{for(const v of ['0.4.0','0.10.0']){const p=path.join(dir,'.codex/plugins/cache/cache/cache',v,'scripts/bank.py');fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,'# fixture');}
    assert.match(locateCacheBank(dir),/0\.10\.0\/scripts\/bank\.py$/);
    assert.equal(locateCacheBank(path.join(dir,'empty')),fileURLToPath(new URL('../vendor/cacheplus/bank.py',import.meta.url)));
  }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
