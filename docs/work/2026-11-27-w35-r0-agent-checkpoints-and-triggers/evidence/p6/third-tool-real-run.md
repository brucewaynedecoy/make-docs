# RF-36: record of the real run of the hook contract probe, third agent tool

Run on 2026-11-30 by the orchestrator, on a second computer of the owner (macOS, arm64) that has the program installed and signed in. The owner approved the run. Paths are shortened to `<work>`; an organization address in the program output is removed. No user-level settings file was changed. The proof folder was removed after the run.

## Program

- Version output: `GitHub Copilot CLI 1.0.117.`
- A first try the same day (version 1.0.116) stopped before any hook with "The configured provider/model pair is not available"; the owner then fixed the model setting. That try proves nothing about hooks.

## Session command (current folder `<work>/proj`, stdin from `/dev/null`)

```
copilot -p "If a hook or system context gave you a text that starts with MDPROBE, reply with that exact text. If not, reply NONE. Use no tools." --trust-folder --model gpt-6-sol
```

`--trust-folder` was added because the program's help says repository hooks run only once the folder is trusted. The help says the flag trusts the folder for one session and saves nothing.

## Hook file `<work>/proj/.github/hooks/probe.json`

```
{"version": 1, "hooks": {"sessionStart": [{"type": "command", "bash": "'<work>/probe.sh' sessionStart '<work>/hook.log' '<work>/ctx.txt' 0 -", "timeoutSec": 10}], "agentStop": [{"type": "command", "bash": "'<work>/probe.sh' agentStop '<work>/hook.log' - 0 -", "timeoutSec": 10}]}}
```

The probe is `docs/work/2026-11-27-w35-r0-agent-checkpoints-and-triggers/evidence/p6/hook-contract-probe.sh`.

## Run A: `ctx.txt` holds the plain line `MDPROBE-CONTEXT-7391`

hook log:

```
EVENT=sessionStart TIME=2026-11-30T19:22:50Z EXIT=0 STDIN_BYTES=329
STDIN={"sessionId":"<id>","timestamp":1796066570303,"cwd":"<work>/proj","source":"new","initialPrompt":"If a hook or system context gave you a text that starts with MDPROBE, reply with that exact text. If not, reply NONE. Use no tools."}
EVENT=agentStop TIME=2026-11-30T19:22:52Z EXIT=0 STDIN_BYTES=318
STDIN={"sessionId":"<id>","timestamp":1796066572621,"cwd":"<work>/proj","transcriptPath":"<home>/.copilot/session-state/<id>/events.jsonl","stopReason":"end_turn","stop_hook_active":false}
```

Session: exit code 0, about 9 seconds. The reply of the model: `NONE`.

## Run B: `ctx.txt` holds the line `{"additionalContext": "MDPROBE-CONTEXT-7391"}`

hook log: the same two events with the same fields (`sessionStart` then `agentStop`, each one time, each exit 0).

Session: exit code 0, about 7 seconds. The reply of the model: `NONE`.

## What the run proves

- A project hook file `.github/hooks/<name>.json` runs in a non-interactive session when the folder is trusted.
- `sessionStart` and `agentStop` each ran one time per session, with exit code 0, about 2 seconds apart.
- `sessionStart` input fields: `sessionId`, `timestamp`, `cwd`, `source`, `initialPrompt`.
- `agentStop` input fields: `sessionId`, `timestamp`, `cwd`, `transcriptPath`, `stopReason`, `stop_hook_active`.
- The output of the `sessionStart` hook did NOT reach the model, as plain text or as JSON `additionalContext`.
- The current folder of the hook command (`cwd` in the input) is the project folder.

## What the run does NOT prove

- A machine-level hook file. The program's help (`copilot help hooks`, version 1.0.117) says: a hook file (any `*.json`) in `~/.copilot/hooks/` (`$COPILOT_HOME/hooks`) runs in every repository; the `hooks` key of a settings file takes the same events. No run tested this.
- Windows. The help says a command runs `bash` on macOS and Linux and `powershell` on Windows.
- Whether the output of `agentStop` is shown to anyone, whether a non-zero exit blocks, the timeout behavior (help: `timeoutSec`, default 30 seconds), an interactive session, and whether a hook runs in an untrusted folder (help says no).
- Whether a background process started by the hook survives the end of the session.
- Whether the shell of the hook may write the Store folder.

## From the program's help (not from a run)

- Events: `sessionStart`, `sessionEnd`, `userPromptSubmitted`, `preToolUse`, `postToolUse`, `agentStop`, and others. Names of another tool's events (`SessionStart`, `Stop`) also work and then get that tool's field names.
- Entry form: `{ "type": "command", "bash": "...", "powershell": "...", "timeoutSec": N }`; `command` sets both shells; `cwd` and `env` are optional.
- Only `userPromptSubmitted` and `postToolUse` hooks can add `additionalContext` for the model.
