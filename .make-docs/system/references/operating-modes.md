# Operating Modes

A mode changes question cadence only. It grants no authority and demotes no mandatory stop. Follow [decision-authority.md](decision-authority.md) for scope applicability, overlap, write bases, overrules and recovery.

## Select and start

Use, in order: explicit current owner words naming a mode and scope; current words asking for critical questions only and logging the rest (infer decision-log for that task until its end and say so); the readable governing scopes' mode; otherwise check-in. Nested scopes use the most specific; incomparable modes disagreeing mean check-in. Earlier-session words are not current. An unreadable Store proves neither presence nor absence of a scope: say the scope state could not be read. An inapplicable scope is not used; say why once.

Record clear current words through `make-docs decision scope start` with target, delegation, mode, source, also_stop and end. Repeat scope, end, delegated categories and stops in one line and begin without another confirmation. Add the required inferred expires-at for an end the Store cannot observe. Ask one question only if target or end is truly missing. Current instructions hold even if capture fails: stop only that write and say once that durable capture is unavailable.

## Questions and stops

In check-in, ask owner-type choices now in the project's `interaction.question_style`. Defaults are one coherent decision at a time, recommendation first, real alternatives only, no fixed option count. In decision-log, pick the best design inside every governing scope's delegation, log background, pick, option not picked and reason, and continue. Outside delegation, ask. Routine engineering choices retain their existing authority. Continue independent authorized work while questions wait.

Read `interaction.stop_categories` from `.make-docs/config.yaml`: mandatory categories and every applicable scope's also_stop are mandatory in both modes. No category is on by default. Advisory categories ask in check-in and log a note in decision-log; they grant no permission. Existing project/run/stage gates and factory floor or added workflow events still stop. Exactly authorized actions are reported without asking again; name the actual authority source. Decision-log discretion never counts as permission. Invalid config names its field and is an error, never a silent default; no default_mode key exists.

When the owner gives the exact choice, credit the owner in the report. If you log that answer, use `owner-answer` with basis `owner` and name the message in `basisSource`. Keep any separate choice you made under delegation in its own entry. Never invent an alternative for the owner.

## Switch, resume and end

A same-target instruction changes the scope and version; a different target ends the old scope and starts another. Keep the old log and open questions. On resume read governing scopes and page through their logs before deciding; the read writes nothing. Show one line with mode, scope, end, total logged picks, stops and document rework. Do not ask again what the log answers. Use `make-docs project checkpoint`.

At an end condition or revoke stop using that delegation immediately. Send the end report and record scope end; capture failure stops only capture. A Store-computed end still needs the report and scope-end record with reason end-condition. Never extend a scope yourself. Ended/revoked delegation does not revive on reopen. Apply winning overrules to the resume line and report; future-only changes the pick, rework-needed names affected units and documents and proposes repair, and no rollback happens automatically.

## End report

Give results first, then **Needs your decision** (including blocked mandatory stops), then **Done, reversible**, then convenience picks and their redo cost. Explain each item from zero: background, pick, option not picked, reason, and how to reverse it with an overrule. Internal IDs belong in supporting detail. Include the full log, paging the Store as needed; a convenience pick must carry its flag and redo cost. Check-in uses the normal acceptance request.

Without CLI or usable Store, put the full log in this conversation's end report, including pick, option not picked, reason and how to reverse each choice, and explicitly state durable capture was unavailable. A project file alone never satisfies the report. Write no local operational fallback file, claim no Store record, and explain that a next agent has only this conversation. Current instructions still hold; with none, use check-in. Store access errors stop only the affected operation, while independent authorized work continues.
