import test from 'node:test';
import assert from 'node:assert/strict';
import {callTool} from '../scripts/client.mjs';
import {verifyTagMatches} from '../scripts/rf2-bridge.mjs';

test('tag check requires a pinned local runtime and schema-valid bounded input', async () => {
  assert.throws(()=>verifyTagMatches({matches:'0110',expectedCount:2},{}),/Configure/);
  await assert.rejects(callTool('ringox_rf2_tag_check',{matches:'0120',expectedCount:2}),/Invalid matches/);
  await assert.rejects(callTool('ringox_rf2_tag_check',{matches:'1'.repeat(513),expectedCount:2}),/Invalid matches/);
  await assert.rejects(callTool('ringox_rf2_tag_check',{matches:'0110',expectedCount:2,program:'arbitrary'}),/Unexpected program/);
});

test('configured native RF² counts tag matches and detects an incorrect expected count', {
  skip:!process.env.RINGOX_RF2_BIN || !process.env.RINGOX_RF2_SHA256,
}, async () => {
  const actual = await callTool('ringox_rf2_tag_check',{matches:'0110',expectedCount:2});
  assert.equal(actual.status,'verified');
  assert.equal(actual.matched,2);
  await assert.rejects(callTool('ringox_rf2_tag_check',{matches:'0110',expectedCount:3}),/does not match/);
  assert.throws(()=>verifyTagMatches({matches:'0110',expectedCount:2},{...process.env,RINGOX_RF2_SHA256:'0'.repeat(64)}),/configured SHA-256/);
});
