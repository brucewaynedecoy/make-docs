"""Drive the real installed ownership review in a local POSIX terminal."""
import errno
import fcntl
import struct
import termios
import os
import pty
import re
import select
import signal
import sys
import time

pid, master = pty.fork()
if pid == 0:
    fcntl.ioctl(0, termios.TIOCSWINSZ, struct.pack('HHHH', 40, 140, 0, 0))
    os.environ['TERM'] = 'xterm-256color'
    os.execvp(sys.argv[1], sys.argv[1:])
patterns = [
    ('Install the Make Docs git hooks automatically in each new project on this computer?', b'\r'),
    ('Which system resources should also be copied into this project? Provider reads need no Store access.', b'\r'),
    ('Which agent platforms will you use?', b'\r'),
    ('What would you like to do next?', b'\r'),
    ('How should make-docs handle these existing files?', b'\r'),
    ('How should make-docs handle AGENTS.md?', b'\r'),
    ('Apply the reviewed changes to this computer?', b'y\r'),
    ('Apply this reconfiguration?', b'\r'),
]
seen = set()
transcript = ''
started = time.monotonic()
try:
    while time.monotonic() - started < 60:
        ready, _, _ = select.select([master], [], [], 0.2)
        if ready:
            try:
                data = os.read(master, 65536)
            except OSError as error:
                if error.errno == errno.EIO:
                    break
                raise
            if not data:
                break
            transcript += data.decode('utf8', errors='replace')
            plain = re.sub(r'\x1b\[[0-?]*[ -/]*[@-~]', '', transcript)
            for prompt, answer in patterns:
                if prompt in plain and prompt not in seen:
                    seen.add(prompt)
                    time.sleep(0.15)
                    print("Answered: "+prompt, file=sys.stderr, flush=True)
                    os.write(master, answer)
        done, status = os.waitpid(pid, os.WNOHANG)
        if done:
            print(re.sub(r'\x1b\[[0-?]*[ -/]*[@-~]', '', transcript))
            sys.exit(os.waitstatus_to_exitcode(status))
    else:
        os.kill(pid, signal.SIGTERM)
        raise RuntimeError('Interactive ownership review timed out: '+transcript[-3000:])
    _, status = os.waitpid(pid, 0)
    print(re.sub(r'\x1b\[[0-?]*[ -/]*[@-~]', '', transcript))
    sys.exit(os.waitstatus_to_exitcode(status))
finally:
    os.close(master)
