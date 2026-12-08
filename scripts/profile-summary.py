"""Decode only non-secret profile identity/expiry fields from stdin; never emit devices or certificates."""
import datetime
import json
import plistlib
import sys

p = plistlib.loads(sys.stdin.buffer.read())
expiration = p.get('ExpirationDate')
if isinstance(expiration, datetime.datetime):
    if expiration.tzinfo is None:
        expiration = expiration.replace(tzinfo=datetime.timezone.utc)
    expired = expiration <= datetime.datetime.now(datetime.timezone.utc)
    expiration = expiration.isoformat()
else:
    expiration, expired = None, True
print(json.dumps({'expiration': expiration, 'expired': expired, 'teamIDs': p.get('TeamIdentifier'),
                  'applicationIdentifier': p.get('Entitlements', {}).get('application-identifier')}))
