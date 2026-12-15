"""Run one command in a real terminal, send keys, and count the questions.

Input: one JSON file with command, cwd, answers, otherwise, and timeout. Output: one JSON line.
A question is a prompt that waits for a person. A redraw of the same prompt is not a new question.
"""
import errno
import fcntl
import json
import os
import pty
import re
import select
import signal
import struct
import sys
import termios
import time

with open(sys.argv[1], encoding='utf8') as handle:
    spec = json.load(handle)
pid, master = pty.fork()
if pid == 0:
    os.chdir(spec['cwd'])
    os.environ['TERM'] = 'xterm-256color'
    os.execvp(spec['command'][0], spec['command'])
fcntl.ioctl(master, termios.TIOCSWINSZ, struct.pack('HHHH', 60, 200, 0, 0))

ANSI = re.compile(r'\x1b\[[0-?]*[ -/]*[@-~]|\x1b[()][A-Z0-9]|\x1b[=>]')
# The prompt library marks a waiting question with a filled diamond. npm asks in plain text.
WAITING = re.compile(r'◆ +([^\r\n]+)|(Ok to proceed\? \(y\))\s*$')
ENDED = re.compile(r'[◇■] +([^\r\n]+)')
raw, answered, last, questions, unexpected = '', 0, None, [], None
started = time.monotonic()
ended = timed_out = False
quiet = 0.0
while not ended and unexpected is None:
    if time.monotonic() - started > spec.get('timeout', 60):
        timed_out = True
        break
    ready, _, _ = select.select([master], [], [], 0.1)
    if ready:
        quiet = 0.0
        try:
            data = os.read(master, 65536)
        except OSError as error:
            if error.errno != errno.EIO:
                raise
            data = b''
        ended = not data
        raw += data.decode('utf8', errors='replace')
        continue
    quiet += 0.1
    if quiet < 0.25:
        continue
    text = ANSI.sub('', raw)
    matches = list(WAITING.finditer(text, answered))
    if not matches:
        continue
    title = (matches[-1].group(1) or matches[-1].group(2)).strip()
    closed = any(match.group(1).strip() == title for match in ENDED.finditer(text, answered))
    if title == last and not closed:
        continue
    questions.append(title)
    last = title
    keys = next((item['keys'] for item in spec.get('answers', []) if re.search(item['match'], title)), spec.get('otherwise'))
    if keys is None:
        unexpected = title
        break
    answered = len(text)
    os.write(master, keys.encode())
if not ended:
    os.kill(pid, signal.SIGKILL)
_, status = os.waitpid(pid, 0)
os.close(master)
print(json.dumps({'exitCode': os.waitstatus_to_exitcode(status), 'questions': questions, 'unexpected': unexpected,
                  'timedOut': timed_out, 'text': ANSI.sub('', raw)}))
