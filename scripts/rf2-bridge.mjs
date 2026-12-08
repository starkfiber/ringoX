import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { isAbsolute } from 'node:path';
import { spawnSync } from 'node:child_process';

export const rf2TagsTool = {
  name: 'ringox_rf2_tag_check',
  description: 'Verify a bounded native tag-query result with a configured RF² executable. Supply a 0/1 mask from the filter; note contents and paths are not inputs.',
  inputSchema: {
    type: 'object',
    properties: {
      matches: {type: 'string', pattern: '^[01]{1,512}$', maxLength: 512},
      expectedCount: {type: 'integer', minimum: 0, maximum: 512},
    },
    required: ['matches', 'expectedCount'],
    additionalProperties: false,
  },
  annotations: {readOnlyHint: true, destructiveHint: false},
};

export function verifyTagMatches({matches, expectedCount}, env = process.env) {
  const binary = env.RINGOX_RF2_BIN;
  const pin = env.RINGOX_RF2_SHA256;
  if (!binary || !isAbsolute(binary) || !/^[a-f0-9]{64}$/i.test(pin ?? '')) {
    throw Error('Configure RINGOX_RF2_BIN and RINGOX_RF2_SHA256 for a reviewed local RF² executable');
  }
  if (createHash('sha256').update(readFileSync(binary)).digest('hex') !== pin.toLowerCase()) {
    throw Error('RF² executable does not match its configured SHA-256');
  }
  const messages = [
    {jsonrpc:'2.0', id:1, method:'initialize', params:{
      protocolVersion:'2024-11-05', capabilities:{}, clientInfo:{name:'ringoX', version:'1'},
    }},
    {jsonrpc:'2.0', method:'notifications/initialized'},
    {jsonrpc:'2.0', id:2, method:'tools/call', params:{name:'rf2_run', arguments:{
      source:'rf2 v1 checked\nnonzero input\n', data:Array.from(matches, Number),
    }}},
  ];
  const result = spawnSync(binary, ['mcp'], {
    input:messages.map(message=>JSON.stringify(message)).join('\n')+'\n',
    encoding:'utf8', timeout:5000, maxBuffer:65536,
  });
  if (result.error || result.status !== 0) throw Error('Native RF² process failed or timed out');
  const replies = result.stdout.trim().split('\n').map(line=>JSON.parse(line));
  const runtime = replies.find(reply=>reply.id===1)?.result?.serverInfo;
  const observed = replies.find(reply=>reply.id===2)?.result?.structuredContent?.value;
  if (runtime?.name !== 'rf2-native' || !Number.isInteger(observed) || observed<0 || observed>matches.length) {
    throw Error('Invalid native RF² reply');
  }
  if (observed !== expectedCount) throw Error('Native RF² count does not match the expected tag-query count');
  return {status:'verified', runtime:runtime.version, samples:matches.length, matched:observed};
}
