import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {callTool} from '../scripts/client.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
test('bundled UI kit and host guide are callable, bounded and match actual starter files',async()=>{
 const result=await callTool('ringox_guide',{topic:'kit'});assert.equal(result.network,false);assert.equal(result.kit.files.length,6);assert.ok(result.markdown.includes('Reduce Motion'));for(const file of result.kit.files)assert.ok(fs.existsSync(root+'templates/native/'+file));
 const host=await callTool('ringox_guide',{topic:'hosts'});assert.ok(host.markdown.includes('Windows through WSL'));assert.ok(host.markdown.includes('not qualified'));
 await assert.rejects(()=>callTool('ringox_guide',{topic:'../../private'}));await assert.rejects(()=>callTool('ringox_guide',{topic:'kit',path:'/private'}));
});
test('iOS and Mac projects contain the complete kit without platform or identity leakage',async()=>{
 const parent=fs.mkdtempSync(path.join(os.tmpdir(),'ringox-kit-'));
 try{for(const platform of ['ios','macos']){const directory=path.join(parent,platform);const made=await callTool('apple_create_app',{directory,name:'Fieldnotes',bundleID:'com.example.fieldnotes',platform});assert.equal(made.config.engine,platform==='ios'?'xtool-ios':'macos-swift');assert.equal(made.config.macBuildDriver,platform==='macos'?'swiftpm':undefined);for(const file of ['App.swift','Models.swift','Store.swift','DesignSystem.swift','Editor.swift','Detail.swift'])assert.deepEqual(fs.readFileSync(path.join(directory,'Sources/Fieldnotes',file)),fs.readFileSync(root+'templates/native/'+file));assert.ok(fs.readFileSync(directory+'/NATIVE-KIT.md','utf8').includes('Preferences are local app state, not a backup.'));assert.equal(fs.existsSync(directory+'/xtool.yml'),platform==='ios');assert.ok(fs.readFileSync(directory+'/Package.swift','utf8').includes('.iOS(.v17)'))}}finally{fs.rmSync(parent,{recursive:true,force:true})}
});
test('all guide topics work through CLI, and invalid choices do not return private file content',()=>{
 for(const topic of ['kit','hosts','start','ios','integrations']){const r=spawnSync(process.execPath,[root+'scripts/blueprint.mjs','guide','--topic',topic],{encoding:'utf8'});assert.equal(r.status,0,r.stderr);assert.equal(JSON.parse(r.stdout).topic,topic)}
 const bad=spawnSync(process.execPath,[root+'scripts/blueprint.mjs','guide','--topic','/etc/passwd'],{encoding:'utf8'});assert.notEqual(bad.status,0);assert.ok(!bad.stdout.includes('root:'));
});
test('documentation website content is generated from current source guides',()=>{
 const r=spawnSync(process.execPath,[root+'scripts/docs-site.mjs','--check'],{encoding:'utf8'});assert.equal(r.status,0,r.stderr);const content=JSON.parse(fs.readFileSync(root+'site/docs/content.json'));assert.equal(content.pages.length,8);for(const p of content.pages)assert.equal(p.markdown,fs.readFileSync(root+'docs/'+p.file,'utf8'));
});
