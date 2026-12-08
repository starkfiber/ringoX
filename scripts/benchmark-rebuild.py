#!/usr/bin/env python3
"""Compare Swift debug builds on an isolated, newly generated Fieldnotes project."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import statistics
import tempfile
import subprocess
import time

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('project', type=Path, help='Fresh disposable Fieldnotes project')
parser.add_argument('--samples', type=int, default=5, choices=range(1, 11))
parser.add_argument('--max-job-gib', type=int, default=4, choices=range(1, 5))
options = parser.parse_args()
project = options.project.resolve(strict=True)
slot = Path(os.environ['TMPDIR']).resolve(strict=True).parent
cache = Path(os.environ['XDG_CACHE_HOME']).resolve(strict=True)
if not slot.name.startswith('slot-') or cache != slot / 'cache':
    raise SystemExit('Run inside an admitted CachePlus job')
config = json.loads((project / 'blueprint.json').read_text())
config.pop('macBuildDriver', None)
if config != {
    'version': 1, 'name': 'Fieldnotes', 'bundleID': 'com.example.fieldnotes',
    'platform': 'macos', 'engine': 'macos-swift',
}:
    raise SystemExit('Expected an isolated generated Fieldnotes project')
sources = sorted((project / 'Sources/Fieldnotes').glob('*.swift'))
target = slot / 'target'
target.mkdir(exist_ok=True)
work = target / f'fieldnotes-{time.time_ns()}'
work.mkdir()
arch = os.uname().machine
originals = {source: source.read_bytes() for source in sources}
edited = project / 'Sources/Fieldnotes/App.swift'
old_title = b'.navigationTitle("Fieldnotes")'
if len(sources) != 6 or originals[edited].count(old_title) != 1:
    raise SystemExit('Expected the generated six-file Fieldnotes fixture')

driver = work / 'driver'
driver.mkdir()
scratch = work / 'package'
env = dict(os.environ, CLANG_MODULE_CACHE_PATH=str(driver / 'clang'),
           SWIFTPM_MODULECACHE_OVERRIDE=str(work / 'package-modules'))
commands = {
    'swiftc': ['/usr/bin/xcrun', 'swiftc', '-parse-as-library', '-target',
               f'{arch}-apple-macos15.0', '-Onone', '-g',
               *map(str, sources), '-module-cache-path', str(driver / 'modules'),
               '-o', str(driver / 'Fieldnotes')],
    'swiftpm': ['/usr/bin/xcrun', 'swift', 'build', '--scratch-path', str(scratch),
                '--configuration', 'debug', '--product', 'Fieldnotes', '--disable-automatic-resolution'],
}
outputs = {'swiftc': driver / 'Fieldnotes', 'swiftpm': scratch / 'debug/Fieldnotes'}

kernel = project / 'Sources/FieldnotesRF2/tag-membership.c'

def build(engine, stage, marker=None):
    start = time.perf_counter()
    command = commands[engine]
    if engine == 'swiftc' and kernel.is_file():
        object_file = driver/'tag-membership.o'
        subprocess.run(['/usr/bin/xcrun', 'clang', '-target', f'{arch}-apple-macos15.0',
                        '-O2', '-c', str(kernel), '-o', str(object_file)], check=True, timeout=30)
        command = [*command, '-I', str(kernel.parent/'include'), str(object_file)]
    with tempfile.TemporaryFile(dir=slot / 'tmp') as log:
        process = subprocess.Popen(command, cwd=project, env=env,
                                   stdout=log, stderr=subprocess.STDOUT)
        while True:
            try:
                process.wait(timeout=0.5)
                break
            except subprocess.TimeoutExpired:
                usage = subprocess.check_output(['/usr/bin/du', '-sk', str(slot)], text=True)
                if int(usage.split()[0]) >= options.max_job_gib * 1024**2 or time.perf_counter() - start > 120:
                    process.kill()
                    process.wait()
                    raise RuntimeError('Benchmark reached its storage or time limit')
        elapsed = round(time.perf_counter() - start, 4)
        if process.returncode:
            log.seek(0)
            raise RuntimeError(log.read().decode(errors='replace'))
    artifact = outputs[engine].read_bytes()
    if marker is not None and marker not in artifact:
        raise RuntimeError(f'{engine} output omits the current SwiftUI title')
    return {'engine': engine, 'stage': stage, 'seconds': elapsed,
            'artifactSHA256': hashlib.sha256(artifact).hexdigest()}

samples = []
try:
    for engine in commands:
        samples.append(build(engine, 'fresh'))
    for index in range(options.samples):
        title = f'Fieldnotes benchmark {index + 1:02d}'.encode()
        edited.write_bytes(originals[edited].replace(old_title, b'.navigationTitle("' + title + b'")'))
        order = list(commands)
        if index % 2:
            order.reverse()
        for engine in order:
            samples.append(build(engine, 'edit', title))
    for engine in commands:
        samples.append(build(engine, 'unchanged', title))
finally:
    edited.write_bytes(originals[edited])

print(json.dumps({
    'host': f'macOS {arch}',
    'samples': samples,
    'editMedianSeconds': {
        engine: round(statistics.median(row['seconds'] for row in samples
                                 if row['engine']==engine and row['stage']=='edit'), 4)
        for engine in commands
    },
    'scope': 'Debug executable builds, excludes app packaging/signing/launch. Matching title marker verifies edit propagation, not binary equivalence.',
}, indent=2))
