// A44 must hit a real Windows sharing violation. Use ConPTY for approval and
// FileShare.Read to let the planner read the files but prevent replacement.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import path from 'node:path';
import { stripVTControlCharacters } from 'node:util';
import { assertInside } from '../fleet/guard.mjs';
import { save } from './candidate.mjs';

// ConPTY may render the prompt marker as ASCII. Never answer the earlier
// "Did you already update..." advice or another operation's confirmation.
export function isLockedCopyPrompt(output) {
  return /(?:^|[\r\n])[◆*][ \t]+Update 1 copy of Make Docs now\?/.test(stripVTControlCharacters(output));
}

export async function lockedCopy(fleet) {
  if (process.platform !== 'win32') return { skipped: 'requires Windows file sharing and ConPTY' };
  const { spawn: openTerminal } = await import('node-pty');
  const c = fleet.computer('locked-copy', [{ name: 'nvm', version: '2.2.1' }]);
  const cwd = c.home;
  const env = { ...c.env, LOCK_SCRIPT: assertInside(fleet.root, c.copy().script), LOCK_CMD: assertInside(fleet.root, c.copy().command) };
  fleet.assertGitNearby(cwd, env);
  const shell = path.join(process.env.SystemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
  const holder = spawn(shell, ['-NoProfile', '-NonInteractive', '-Command', `
    $ErrorActionPreference='Stop'
    $a=[IO.File]::Open($env:LOCK_SCRIPT,'Open','Read','Read')
    $b=[IO.File]::Open($env:LOCK_CMD,'Open','Read','Read')
    [Console]::WriteLine('locked')
    [Console]::ReadLine() | Out-Null
    $b.Dispose()
    $a.Dispose()
  `], { cwd, env });
  const closed = once(holder, 'close');
  try {
    const ready = await Promise.race([once(holder.stdout, 'data'), closed.then(() => { throw new Error('Lock failed'); })]);
    assert.match(ready[0].toString(), /locked/);
    const [file, ...args] = c.commandLine({ npx: 'latest' });
    const term = openTerminal(file, [...args, 'update'], { env, cwd, cols: 200, rows: 60, useConpty: true });
    let output = '', answered = false;
    const timer = setTimeout(() => term.kill(), 120000);
    let code;
    try {
      code = await new Promise(resolve => {
        term.onExit(event => resolve(event.exitCode));
        term.onData(data => {
          output += data;
          if (!answered && isLockedCopyPrompt(output)) {
            answered = true;
            term.write('\r');
          }
        });
      });
    } finally { clearTimeout(timer); }
    const text = stripVTControlCharacters(output);
    save(fleet.root, 'A44/terminal.txt', text);
    assert(answered, 'Did not reach approval');
    assert.equal(code, 1);
    assert.match(text.replace(/\s+/g, ' '), /Another program uses a file of this copy.*Close your agent apps\. Then run the same command again\./i);
  } finally {
    holder.stdin.end('\n');
    await closed;
  }
}
