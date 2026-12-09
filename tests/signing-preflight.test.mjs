import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {test} from 'node:test';
import {listTools} from '../scripts/client.mjs';
import {dispatch} from '../scripts/mcp-server.mjs';

const probe = fileURLToPath(new URL('../scripts/signing-preflight.py', import.meta.url));

test('signing decisions gate a full Personal Team and require an exact valid development profile', () => {
  const cases = spawnSync('python3', ['-B', '-c', `
import datetime, hashlib, json, runpy, sys
m = runpy.run_path(sys.argv[1])
assess = m["assess"]
now = datetime.datetime(2026, 12, 9, tzinfo=datetime.timezone.utc)
free, enrolled = "FREETEAM01", "PAIDTEAM01"
device, bundle = "fixture-device", "com.example.notes"
cert = b"fixture only"
identity = {hashlib.sha1(cert).hexdigest().upper()}
apps = [{"Entitlements": {"get-task-allow": True}} for _ in range(3)]
profile = {
    "Platform": ["iOS"], "TeamIdentifier": [enrolled],
    "Entitlements": {"application-identifier": enrolled + "." + bundle, "get-task-allow": True},
    "ExpirationDate": now + datetime.timedelta(days=1),
    "ProvisionedDevices": [device], "DeveloperCertificates": [cert],
}
def check(teams, profiles, *, selected=None, installed=apps, keys=identity, errors=()):
    return assess(bundle, selected, device, teams, installed, keys, profiles, now, errors)
result = {
    "personal": check({free: True}, []),
    "enrolled": check({free: True, enrolled: False}, [profile]),
    "wrongDevice": check({enrolled: False}, [dict(profile, ProvisionedDevices=["other"])]),
    "expired": check({enrolled: False}, [dict(profile, ExpirationDate=now)]),
    "wrongCert": check({enrolled: False}, [dict(profile, DeveloperCertificates=[b"other"])]),
    "wrongTeam": check({enrolled: False}, [profile], selected=free),
    "existing": check({enrolled: False}, [profile], installed=[{"CFBundleIdentifier": bundle}]),
    "failedInventory": check({enrolled: False}, [profile], errors=["DEVICE_INVENTORY_UNAVAILABLE"]),
}
print(json.dumps(result))
`, probe], {encoding: 'utf8', timeout: 8000});
  assert.equal(cases.status, 0, cases.stderr);
  const results = JSON.parse(cases.stdout);
  assert.deepEqual(results.personal.gates, ['PERSONAL_TEAM_APP_LIMIT', 'MATCHING_DEVICE_PROFILE_MISSING']);
  assert.equal(results.enrolled.status, 'ready');
  assert.equal(results.enrolled.matchingProfiles, 1);
  for (const name of ['wrongDevice', 'expired', 'wrongCert']) {
    assert.deepEqual(results[name].gates, ['MATCHING_DEVICE_PROFILE_MISSING']);
  }
  assert.ok(results.wrongTeam.gates.includes('SIGNING_TEAM_NOT_AVAILABLE'));
  assert.deepEqual(results.existing.gates, ['TARGET_ALREADY_INSTALLED']);
  assert.equal(results.failedInventory.status, 'blocked');
  assert.doesNotMatch(cases.stdout, /fixture-device|PAIDTEAM01|FREETEAM01|com\.example\.notes/);
});

test('MCP publishes the read-only preflight and validates its input before probing', async () => {
  const tools = await listTools();
  const preflight = tools.find(tool => tool.name === 'apple_signing_preflight');
  assert.equal(preflight.annotations.readOnlyHint, true);
  const result = await dispatch({jsonrpc: '2.0', method: 'tools/call', params: {
    name: preflight.name, arguments: {project: '/unused', udid: 'invalid-device'},
  }});
  assert.equal(result.isError, true);
  assert.match(result.content[0].text, /Invalid udid/);
});
