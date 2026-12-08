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
- The help lists `userPromptSubmitted` and `postToolUse` for `additionalContext`. Runs E and F below did not deliver command-hook output at `userPromptSubmitted`; the vendor's hooks reference says that this command-hook output is dropped. Run G below proved delivery through `postToolUse`.

## Run C: the machine-level hook place (2026-11-30, second real run, approved by the owner)

The owner approved one write in the home folder for this run: the file `~/.copilot/hooks/mdprobe.json`, removed right after the session.

- Before the run: the variable `COPILOT_HOME` was not set. The folder `~/.copilot/hooks` existed and held no file. The project `<work>/proj` had no `.github` folder and no hook file.
- Version output: `GitHub Copilot CLI 1.0.117.`
- Hook file `~/.copilot/hooks/mdprobe.json`: the same content form as `probe.json` of runs A and B (events `sessionStart` and `agentStop`, full paths of `<work>`, `timeoutSec` 10).
- Session command, current folder `<work>/proj`, stdin from `/dev/null`, with NO `--trust-folder`:

```
copilot -p "If a hook or system context gave you a text that starts with MDPROBE, reply with that exact text. If not, reply NONE. Use no tools." --model gpt-6-sol
```

hook log:

```
EVENT=sessionStart TIME=2026-11-30T21:30:46Z EXIT=0 STDIN_BYTES=329
STDIN={"sessionId":"<id>","timestamp":1796074246438,"cwd":"<work>/proj","source":"new","initialPrompt":"If a hook or system context gave you a text that starts with MDPROBE, reply with that exact text. If not, reply NONE. Use no tools."}
EVENT=agentStop TIME=2026-11-30T21:30:48Z EXIT=0 STDIN_BYTES=318
STDIN={"sessionId":"<id>","timestamp":1796074248874,"cwd":"<work>/proj","transcriptPath":"<home>/.copilot/session-state/<id>/events.jsonl","stopReason":"end_turn","stop_hook_active":false}
```

Session: exit code 0, about 10 seconds. The reply of the model: `NONE`. The program showed no message about hooks, trust, or permissions.

After the run: the file `~/.copilot/hooks/mdprobe.json` was removed, the folder `~/.copilot/hooks` was kept because it existed before, and it is empty again. The proof folder was removed.

### What run C proves

- A hook file (`*.json`) in `~/.copilot/hooks/` runs in a non-interactive session, in a project folder that holds no hook file.
- It runs in a folder that is NOT trusted: no `--trust-folder` was given, and the program did not refuse.
- `sessionStart` and `agentStop` each ran one time, with exit code 0, with the same input fields as in runs A and B. `cwd` is the project folder.
- The output of the `sessionStart` hook did not reach the model here too.

### Still not proven after run C

- Windows; an interactive session; a non-zero exit code; the time limit; whether the output of `agentStop` is shown to anyone; a custom `COPILOT_HOME`; whether a background process that the hook starts survives; whether the shell of the hook may write the Store folder; a real session that ran the built Make Docs hook.

## Runs E and F: the event `userPromptSubmitted` at the machine-level place (2026-11-30, approved by the owner)

The owner asked for a hook entry on this event so that hook text can reach the agent, and approved one file `~/.copilot/hooks/mdprobe.json` for the proof, removed after.

- Version output: `GitHub Copilot CLI 1.0.117.` `COPILOT_HOME` not set. The project held no hook file. No `--trust-folder`.
- Hook file: `{"version": 1, "hooks": {"userPromptSubmitted": [{"type": "command", "bash": "'<work>/probe.sh' userPromptSubmitted '<work>/hook.log' '<work>/ctx.txt' 0 -", "timeoutSec": 10}]}}`
- Session command: the same as run C.
- Run E: `ctx.txt` holds `{"additionalContext": "MDPROBE-CONTEXT-7391"}`. The hook ran one time, exit 0. Input fields: `sessionId`, `timestamp`, `cwd`, `prompt`. Session exit code 0, about 9 seconds. Reply of the model: `NONE`.
- Run F: `ctx.txt` holds the plain line `MDPROBE-CONTEXT-7391`. The hook ran one time, exit 0, same input fields. Session exit code 0, about 6 seconds. Reply of the model: `NONE`.
- After the runs: the hook file was removed, the hooks folder is empty again, the proof folder was removed.

### What runs E and F prove

- A `userPromptSubmitted` hook at the machine-level place runs one time for a prompt in a non-interactive session, with the input fields above.
- In these two runs the output of the hook did NOT reach the model, as JSON `{"additionalContext": ...}` or as plain text. The program's help says that such a hook "can add `additionalContext` for the model". The runs do not show why the text did not arrive.

## Run G: model-visible `postToolUse` output (2026-11-30)

The orchestrator ran one more probe in GitHub Copilot CLI 1.0.117 on macOS. A machine-level file in `~/.copilot/hooks/` had one `postToolUse` command entry. Its stdout was exactly `{"additionalContext":"MDPROBE-CONTEXT-7391"}`. The hook ran once after one shell tool call. The model then replied `MDPROBE-CONTEXT-7391` exactly.

The session event file held `hook.end` with `output.additionalContext`. The tool result text read by the model said `Tool "bash" succeeded. Additional guidance from postToolUse hooks: MDPROBE-CONTEXT-73…`. The hook input fields observed were `sessionId`, `timestamp`, `cwd`, `toolCallId`, `toolName`, `toolArgs`, and `toolResult` with `resultType` and `textResultForLlm`. The probe file and folder were removed after the run.

This proves that a machine-level `postToolUse` command hook can give the model JSON `additionalContext` after a shell call in this non-interactive macOS run. Runs E and F proved that `userPromptSubmitted` command-hook output did not reach the model. The vendor's hooks reference states that command-hook output of `userPromptSubmitted` is dropped. `sessionStart` output likewise did not reach the model in runs A, B, and C.

The run does not prove a real session with the built Make Docs hook, an interactive session, Windows, an exit code other than 0, the time limit, a custom home folder of the tool, or Store access by the hook shell. The method's support status remains `preview`.
