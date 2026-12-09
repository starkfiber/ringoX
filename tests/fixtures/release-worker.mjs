import {createReadStream} from 'node:fs';
import {deliver} from '../../scripts/release.mjs';

const {run,planSHA256,rf2} = JSON.parse(process.argv[3]);
const target = new URL(process.env.RINGOX_TEST_PROVIDER);
if (target.hostname !== '127.0.0.1' || target.protocol !== 'http:') throw Error('Loopback fixture only');
const provider = {
  async validate() {},
  async submit(artifact, plan) {
    const response = await fetch(target, {method:'POST',duplex:'half',
      headers:{'x-test-digest':plan.content.sha256},body:createReadStream(artifact)});
    if (!response.ok) throw Error('Test submission failed');
    return response.json();
  },
  async observe() {
    const response = await fetch(target);
    if (!response.ok) throw Error('Test status failed');
    return response.json();
  },
};
console.log(JSON.stringify(await deliver(run,planSHA256,provider,{rf2})));
