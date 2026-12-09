import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {callTool,listTools} from '../scripts/client.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
const cli=(...args)=>spawnSync(process.execPath,[root+'scripts/blueprint.mjs',...args],{encoding:'utf8'});
test('local API exposes the real tool schemas, routes guidance and rejects invalid inputs',async()=>{
 const tools=await listTools();assert.equal(tools.length,26);tools[0].name='client-local-edit';assert.notEqual((await listTools())[0].name,'client-local-edit');
 const route=await callTool('apple_route',{task:'SwiftUI design accessibility'});assert.ok(route.references.includes('design.md'));
 await assert.rejects(()=>callTool('ringox_benchmark',{operation:'route',samples:1000}));
 await assert.rejects(()=>callTool('apple_route',{task:'SwiftUI',unknown:'refuse me'}));
});
test('documented CLI hash/route/integer flags work and fail with useful nonzero status',()=>{
 const hash=cli('hash','--file',root+'LICENSE');assert.equal(hash.status,0,hash.stderr);assert.equal(JSON.parse(hash.stdout).sha256,crypto.createHash('sha256').update(fs.readFileSync(root+'LICENSE')).digest('hex'));
 const bench=cli('bench','--operation','route','--samples','2');assert.equal(bench.status,0,bench.stderr);assert.equal(JSON.parse(bench.stdout).samples,2);
 const bad=cli('bench','--operation','route','--samples','200');assert.notEqual(bad.status,0);
 const route=cli('route','--task','native SwiftUI design');assert.equal(route.status,0,route.stderr);assert.ok(JSON.parse(route.stdout).references.includes('design.md'));
});
test('first-session create/inspect workflow works without compiling or changing an existing project',async()=>{
 const parent=fs.mkdtempSync(path.join(os.tmpdir(),'ringox-walkthrough-')),directory=path.join(parent,'Demo');
 try{const made=await callTool('apple_create_app',{directory,name:'Demo',bundleID:'com.example.demo',platform:'macos'});assert.equal(made.status,'created');assert.equal(made.compiled,false);const inspected=await callTool('apple_inspect_project',{directory});assert.ok(inspected);const before=fs.readFileSync(path.join(directory,'Sources/Demo/App.swift'));await assert.rejects(()=>callTool('apple_create_app',{directory,name:'Other',bundleID:'com.example.other',platform:'macos'}));assert.deepEqual(fs.readFileSync(path.join(directory,'Sources/Demo/App.swift')),before)}finally{fs.rmSync(parent,{recursive:true,force:true})}
});
test('published guides and landing assets resolve; no registry entries advertise absent bundled files',()=>{
 const registry=JSON.parse(fs.readFileSync(root+'skills/ringox/registry.json'));for(const m of registry.modules){const file=path.join(root,'skills/ringox/references',m.reference);assert.ok(fs.statSync(file).size>500,m.reference)}for(const m of registry.specialists??[])assert.ok(fs.existsSync(path.join(root,'skills/ringox',m.path)));
 const html=fs.readFileSync(root+'site/index.html','utf8');for(const match of html.matchAll(/(?:src|href)="([^"#]+)"/g)){const value=match[1];if(!/^(?:https?:|data:)/.test(value))assert.ok(fs.existsSync(path.join(root,'site',value.split('?')[0])),value)}
 const reference=spawnSync(process.execPath,[root+'scripts/reference.mjs','--check'],{encoding:'utf8'});assert.equal(reference.status,0,reference.stderr);
});

test('scaffold preview binds creation to exact files and preserves an existing destination', async () => {
 const parent = fs.mkdtempSync(path.join(os.tmpdir(), 'ringox-plan-'));
 const args = {directory:path.join(parent,'Demo'), name:'Demo', bundleID:'com.example.demo', platform:'ios'};
 try {
  const preview = cli('create', JSON.stringify({...args,dryRun:true}));
  assert.equal(preview.status,0,preview.stderr);
  const plan = JSON.parse(preview.stdout);
  assert.equal(plan.status,'planned');
  assert.equal(fs.existsSync(args.directory),false);
  assert.equal(plan.files.length,16);
  await assert.rejects(callTool('apple_create_app',{...args,platform:'macos',expectedPlanSHA256:plan.planSHA256}),/plan changed/);
  assert.equal(fs.existsSync(args.directory),false);
  const created = await callTool('apple_create_app',{...args,expectedPlanSHA256:plan.planSHA256});
  assert.equal(created.planSHA256,plan.planSHA256);
  for (const entry of plan.files) {
   const bytes = fs.readFileSync(path.join(args.directory,entry.path));
   assert.equal(bytes.length,entry.bytes);
   assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),entry.sha256);
  }
  fs.appendFileSync(path.join(args.directory,'Sources/Demo/App.swift'),'\n// My edit\n');
  await assert.rejects(callTool('apple_create_app',{...args,expectedPlanSHA256:plan.planSHA256}),/already exists/);
  assert.match(fs.readFileSync(path.join(args.directory,'Sources/Demo/App.swift'),'utf8'),/My edit/);
 } finally { fs.rmSync(parent,{recursive:true,force:true}); }
});
