"""Run one command in a real terminal, send keys, and count the questions.

Input: one JSON file with command, cwd, answers, otherwise, and timeout. Output: one JSON line.
A question is a prompt that waits for a person. A redraw of the same prompt is not a new question.
"""
import codecs
import errno
import fcntl
import json
import os
import pty
import re
import select
import signal
import struct
import subprocess
import sys
import termios
import time

with open(sys.argv[1], encoding='utf8') as handle:
    spec = json.load(handle)
# A second PTY lets us really close stdin without hanging up stdout or sending
# SIGHUP to the process. Ctrl+D in raw mode is just a key.
close_input = spec.get('closeInput')
if close_input:
    writer, reader = pty.openpty()
pid, master = pty.fork()
if pid == 0:
    if close_input:
        os.close(writer)
        os.dup2(reader, 0)
        os.close(reader)
    os.chdir(spec['cwd'])
    os.environ['TERM'] = 'xterm-256color'
    os.execvp(spec['command'][0], spec['command'])
if close_input:
    os.close(reader)
fcntl.ioctl(master, termios.TIOCSWINSZ, struct.pack('HHHH', 60, 200, 0, 0))

ANSI = re.compile(r'\x1b\[[0-?]*[ -/]*[@-~]|\x1b[()][A-Z0-9]|\x1b[=>]')
# The prompt library marks a waiting question with a filled diamond. npm asks in plain text.
WAITING = re.compile(r'◆ +([^\r\n]+)|(Ok to proceed\? \(y\)|[^\r\n]+\[[yYnN]/[yYnN]\])\s*$')
ENDED = re.compile(r'[◇■] +([^\r\n]+)')
raw, answered, last, questions, unexpected = '', 0, None, [], None
started = time.monotonic()
ended = timed_out = False
quiet = 0.0
decoder = codecs.getincrementaldecoder('utf8')(errors='replace')
before_answer = None
interrupted = None
while not ended and unexpected is None:
    if time.monotonic() - started > spec.get('timeout', 60) or (interrupted and time.monotonic() - interrupted > 3):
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
        raw += decoder.decode(data, final=ended)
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
    if title == last and not closed and 'maxQuestions' not in spec:
        continue
    questions.append(title)
    last = title
    choices = spec.get('answers', [])
    if 'maxQuestions' in spec:
        choices = choices[len(questions)-1:len(questions)]
    keys = next((item['keys'] for item in choices if re.search(item['match'], title)), spec.get('otherwise'))
    if keys is None or len(questions) > spec.get('maxQuestions', float('inf')):
        unexpected = title
        break
    if spec.get('observe'):
        try:
            check = subprocess.run(spec['observe'], capture_output=True, timeout=20, text=True)
            before_answer = check.stdout.strip()
            if check.returncode or before_answer != spec['expectedDigest']:
                unexpected = 'Computer changed before approval or observation failed: ' + check.stderr
                break
        except subprocess.TimeoutExpired:
            timed_out = True
            break
    answered = len(text)
    if close_input:
        os.close(writer)
    else:
        os.write(master, keys.encode())
        if keys == '\x03' and 'maxQuestions' in spec:
            interrupted = time.monotonic()
if not ended:
    try:
        os.killpg(pid, signal.SIGKILL)
    except ProcessLookupError:
        pass
_, status = os.waitpid(pid, 0)
os.close(master)
print(json.dumps({'exitCode': os.waitstatus_to_exitcode(status), 'questions': questions, 'unexpected': unexpected,
                  'secondsAfterInterrupt': time.monotonic() - interrupted if interrupted else None,
                  'timedOut': timed_out, 'beforeAnswer': before_answer,
                  'text': ANSI.sub('', raw), 'afterAnswer': ANSI.sub('', raw)[answered:]}))
