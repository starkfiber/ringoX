"""Hold an advisory lock across exec; the kernel releases it on worker death."""
import fcntl
import json
import os
import stat
import sys

request = sys.stdin.buffer.read(65537)
if len(request) > 65536:
    raise ValueError("Request too large")
args = json.loads(request)
directory = args["run"]
run = os.open(directory, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW)
current = os.fstat(run)
if current.st_uid != os.getuid() or current.st_mode & 0o077:
    raise ValueError("Release directory must be private")
lock = os.open(".lock", os.O_RDWR | os.O_CREAT | os.O_NOFOLLOW, 0o600, dir_fd=run)
st = os.fstat(lock)
if not stat.S_ISREG(st.st_mode) or st.st_uid != os.getuid() or st.st_nlink != 1 or st.st_mode & 0o077:
    raise ValueError("Unsafe release lock")
try:
    fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
except BlockingIOError:
    print(json.dumps({"status": "busy"}))
    sys.exit(0)
os.set_inheritable(lock, True)
os.execv(sys.argv[1], [sys.argv[1], sys.argv[2], "--worker", request.decode("utf-8")])
