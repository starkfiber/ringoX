#!/usr/bin/env python3
"""Run isolated native store checks inside an explicitly admitted CachePlus job."""
import os
from pathlib import Path
import subprocess
import sys

root = Path(__file__).resolve().parent.parent
if sys.platform != 'darwin' or not os.environ.get('TMPDIR') or not os.environ.get('XDG_CACHE_HOME'):
    raise SystemExit('Use CachePlus on a Mac with the installed Apple toolchain.')
slot = Path(os.environ['TMPDIR']).resolve().parent
if not slot.name.startswith('slot-') or Path(os.environ['XDG_CACHE_HOME']).resolve() != slot / 'cache':
    raise SystemExit('An admitted CachePlus slot is required.')
output = slot / 'target' / 'native-store-checks'
output.parent.mkdir(exist_ok=True)
command = ['xcrun', 'swiftc', '-parse-as-library', '-module-cache-path', str(slot / 'cache' / 'native-tests'),
           str(root / 'templates/native/Models.swift'), str(root / 'templates/native/Store.swift'),
           str(root / 'tests/native/StoreChecks.swift'), '-o', str(output)]
subprocess.run(command, check=True, timeout=90)
subprocess.run([str(output)], check=True, timeout=10)
