import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {runManaged} from '../scripts/execution.mjs';

test('WhatIF managed process: real failure stays failure; output is counted without retaining private text',async()=>{
  const result=await runManaged(process.execPath,['-e','process.stdout.write("synthetic-private-canary");process.exitCode=7']);
  assert.equal(result.ok,false);assert.equal(result.code,7);assert.equal(result.outputBytes,24);
  assert.equal(JSON.stringify(result).includes('synthetic-private-canary'),false);
});
test('WhatIF cancellation: owned marker reaches a real cooperative process and its exit is awaited',async()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'blueprint-cancel-'));
  const cancelFile=path.join(dir,'cancel.request'),controller=new AbortController();
  try {
    const code='const fs=require("node:fs");const file=process.argv[1];const timer=setInterval(()=>{if(fs.existsSync(file)){clearInterval(timer);process.exitCode=9;}},10);';
    const result=runManaged(process.execPath,['-e',code,cancelFile],{cancelFile,signal:controller.signal});
    controller.abort();const finished=await result;
    assert.equal(fs.readFileSync(cancelFile,'utf8'),'cancel\n');assert.equal(finished.code,9);assert.equal(finished.ok,false);
  } finally {fs.rmSync(dir,{recursive:true,force:true});}
});
