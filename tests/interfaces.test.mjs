import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import readline from 'node:readline';
import http from 'node:http';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
test('fresh stdio MCP initializes, lists 31 tools, handles V3 calls and rejects invalid arguments',async()=>{
 const child=spawn(process.execPath,[root+'scripts/mcp-server.mjs','--stdio'],{stdio:['pipe','pipe','pipe']});
 const pending=new Map();let id=0;const lines=readline.createInterface({input:child.stdout});
 lines.on('line',line=>{const r=JSON.parse(line);pending.get(r.id)?.(r);pending.delete(r.id)});
 function call(method,params={}){const key=++id;return new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('MCP response timed out')),4000);pending.set(key,r=>{clearTimeout(timer);resolve(r)});child.stdin.write(JSON.stringify({jsonrpc:'2.0',id:key,method,params})+'\n')})}
 try{const init=await call('initialize',{protocolVersion:'2024-11-05',capabilities:{},clientInfo:{name:'fixture',version:'1'}});assert.equal(init.result.serverInfo.name,'ringox');const list=await call('tools/list');assert.equal(list.result.tools.length,31);assert.equal(new Set(list.result.tools.map(t=>t.name)).size,31);const measured=await call('tools/call',{name:'ringox_benchmark',arguments:{operation:'route',samples:2}});assert.equal(measured.result.isError,false);const payload=JSON.parse(measured.result.content[0].text);assert.equal(payload.samples,2);const invalid=await call('tools/call',{name:'ringox_benchmark',arguments:{operation:'route',samples:200}});assert.ok(invalid.error||invalid.result?.isError);const unknown=await call('tools/call',{name:'ringox_toolchain',arguments:{secret:'not accepted'}});assert.ok(unknown.error||unknown.result?.isError)}finally{child.stdin.end();child.kill('SIGTERM');lines.close()}
});
test('local workbench rejects writes and foreign Host headers',async()=>{
 const child=spawn(process.execPath,[root+'scripts/dashboard.mjs'],{env:{...process.env,APPLE_BLUEPRINT_PORT:'0'},stdio:['ignore','pipe','pipe']});
 try{const address=await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('server timeout')),4000);child.stdout.once('data',b=>{clearTimeout(timer);resolve(String(b).match(/http:\/\/127\.0\.0\.1:\d+/)[0])})});const home=await fetch(address);assert.equal(home.status,200);assert.match(await home.text(),/Room to build/);const mutation=await fetch(address,{method:'POST'});assert.equal(mutation.status,405);const spoof=await new Promise((resolve,reject)=>{const req=http.get(address,{headers:{Host:'foreign.invalid'}},response=>{response.resume();resolve(response.statusCode)});req.on('error',reject)});assert.equal(spoof,403)}finally{child.kill('SIGTERM')}
});
