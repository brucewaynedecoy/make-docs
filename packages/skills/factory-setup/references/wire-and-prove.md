# Wire and Prove

Use this reference for setup Step 4. Give each role a tool because of what it proved it can do, not because of its name (`match-by-capability`).

## Which Capabilities Each Role Needs

Take each role and its capability IDs from the workflow type's `## Roles` table, and add any capability that the person's choices need:

- the front desk needs `message-person` and `receive-answer` for a messaging channel, or only `read-write-files` for "wait in session";
- the wake tool needs `wake-on-schedule` or `wake-on-event`, for that wake method;
- a builder for software work needs `edit-code`;
- a separate working copy for each worker needs `isolate-working-copy`.

Then give each role a tool that proved every capability that the role needs. One tool can fill more than one role. A reviewer is never the session that built the work, so a reviewer is a fresh agent even when its tool also builds.

## The Smallest Setup

The smallest setup is one agent tool that proves `read-write-files`, `run-commands`, `launch-agent`, `wait-for-agent`, and `read-agent-result` (`smallest-setup`). That one tool is the front desk and the foreman. Builders and reviewers are fresh subagents that it starts. The human channel is "wait in session", and the wake method is `person`.

Bind each role to that tool:

```json
{
  "roles": { "front-desk": "tool-a", "foreman": "tool-a", "builder": "tool-a", "reviewer": "tool-a" },
  "worktreeMethod": "none",
  "channelRef": null,
  "wakeMethod": "person",
  "wakeRef": null,
  "knownLosses": ["No tool can wake on its own, so the factory runs only while a session is open."]
}
```

## A Multi-Tool Setup

When more tools are present, setup uses them. Give each role the tool that proved what the role needs. The roles stay the same whatever the tools are called. For example, tool C is the front desk because it proved `message-person` and `receive-answer`, tool D is the foreman because it proved the five foreman capabilities, tool E is the builder because it also proved `edit-code`, tool F is the reviewer, and tool G wakes the foreman because it proved `wake-on-schedule`.

The human channel account and the wake target are references that hold no secret, such as a channel name. They go in `channelRef` and `wakeRef`. Never put a key, a token, an address with a secret in it, or any other never-log item there.

## How to Prove Each Capability

Prove each capability of each tool that you bind to a role. Use the method in the contract's capability catalog. Use a scratch file with a new name that no other file uses, and remove it at the end. Never change or remove a file that was already there.

| Capability | Proof |
| --- | --- |
| `read-write-files` | Write a small scratch file with known text, read it back, compare the text, and delete the file. |
| `run-commands` | Run a harmless command with a known output. Check the output and the exit status. |
| `launch-agent` | Start one fresh agent with a tiny brief. Record that a task handle came back. |
| `wait-for-agent` | Wait on that handle until the agent says that it is done, with no help from the person. |
| `read-agent-result` | Read the result through the handle. Check that it holds the code word that the brief asked for. |
| `wake-on-schedule` | Set one wake a short time ahead. Check that the woken session started and wrote one line to a scratch file. Remove the test wake. |
| `wake-on-event` | Cause one test event. Check that the woken session started and wrote one line to a scratch file. |
| `message-person` | Send one test message through the channel. Ask the person whether they got it, and whether an alert told them or they opened the channel themselves. When no alert told them, put "an alert to the person" on the "does not cover" list. |
| `receive-answer` | Ask the person to answer the test message with a code word. Check that the exact code word came back. |
| `isolate-working-copy` | Make a working copy, change a file in it, show that the main copy did not change, and remove the working copy. |
| `edit-code` | Make one given small change. Show that the diff holds only that change and that the project's checks ran. |

A code word is a short made-up word for this proof only. Never record it, a brief, or a result's text in a proof.

## Record Each Proof

Record one proof for each capability of each bound tool (`proof-record`). Each proof holds:

- `capabilityId`: the capability;
- `method`: how setup proved it, as one short line;
- `toolVersion`: the version that the tool reported when the proof ran, or `null`;
- `provedAt`: the proof time, as an ISO-8601 time;
- `result`: `proved` when the proof passed, `unproved` when the docs claim it but setup could not run the proof, or `contradicted` when setup ran the proof and the tool failed it;
- `notCovered`: each part that the proof did not test, one short line each, for example "waits longer than one session".

Be honest in the "does not cover" list. Each line on it becomes a known loss that the person must accept. A role never depends on an `unproved` or `contradicted` capability (`unproved-stays-visible`). When a needed capability is `unproved` or `contradicted`, pick another tool, or tell the person what the workflow cannot do.

Save the tools and their proofs on this machine with `factory_tools_save`, or with the CLI. This command takes no project:

```text
make-docs factory tools save --tools-json <file>
```

The file holds a list of tools. Each tool has `toolId`, `kind`, `label`, `state` (`available`, `missing`, or `blocked`), `reportedVersion`, `capabilities`, `proofs`, and `expectedVersion`. Use `null` as the `expectedVersion` of a new tool. For a tool that the Store already holds, use the record version (`version`) that `factory tools list` shows for it, or that the last save result gives for it. Never take it from the `.make-docs/factory/tools.md` copy. When the save is refused with `version-conflict`, use the version that the refusal names (`details.currentVersion`), and retry with the full list of proofs that you ran in this setup. A free-text value is one line of at most 120 characters. The CLI refuses a value that looks like a credential or an environment setting with `never-log-field`, and names the field, never the value.

## Before You Save a Tool Again

Every project on this machine uses the same tool records (`machine-records-shared`). So a save of a tool that the Store already holds can make a `ready` workflow `drifted`, in this project or in another one. This happens when the workflow binds the tool to a role and the save changes a tool fact that the workflow's plan holds:

- the tool's state or its reported version;
- for a capability that the role needs: the proof result, the tool version of the proof, or the "does not cover" list. A result that changes to `contradicted` gives the reason code `proof-contradicted`. A proof tool version that is not the version that the tool reports gives `tool-version-changed`. Each other change of this kind gives `binding-changed`: a new "does not cover" list, a result that changes to `unproved`, a proof tool version of `null`, or a proof that the save leaves out.

A new proof time or a new method line alone does not drift a workflow. A proof of a capability that no role of that workflow needs does not drift it.

Before you save the tool again:

1. Read which workflows bind it. For each project that `make-docs project list` shows, run `make-docs factory workflow list --project <name>`. Then run `make-docs factory workflow show <workflow> --project <name> --json` for each workflow. In that JSON, `binding.roles` shows the tool of each role. When a project has no name, use its project ID as the `--project` value, or name its checkout with `--target-root <checkout>`.
2. Tell the person which of those workflows the save will drift. Say that each one takes no new work until it is saved again and passes a new test task.
3. Offer the [rerun](save-and-test.md#rerun) of each one after the save. When the person does not want that, do not change a fact that those workflows hold, or stop and save nothing.

When the old facts are saved again, the plan matches the `ready` revision again, and the workflow is `ready` with no new step.

## A New Tool Version

A proof holds only for the tool version that it names (`reprove-on-version-change`). When a bound tool reports a new version, the workflow is `drifted` with the reason code `tool-version-changed`, and it takes no new work. To make it `ready` again:

1. Run each proof of that tool again under the new version, and save the proofs with `factory tools save`.
2. Save the workflow with `factory workflow save`. This makes a new plan revision.
3. Run a new test task under that revision, and save it with `factory proof save`.

If the old version comes back first, the plan matches the `ready` revision again. The workflow is `ready` with no new step.

## Other Changes to a Tool

- When a bound tool is gone, save it as `missing`. The workflow drifts with `tool-missing`.
- When a bound tool lost a permission that it needs, such as an app permission or a sign-in, save it as `blocked`. The workflow drifts with `permission-lost`. Getting the permission back is a manual step for the person.
- When a proof that passed now fails, save it as `contradicted`. The workflow drifts with `proof-contradicted`.

Never fix a sign-in, a permission, a payment, or an install yourself.

## Bind the Requested Selection

Saved workflows (`factory pattern`) hold only shared settings (the `factory:` block in `.make-docs/config.yaml`). Take each role's `selection: {provider, model, effort}` from the person's choices or the shared settings of the adopted saved workflow. Each part is a value or `tool-default`; omitted parts mean `tool-default`. Keep the saved workflow's preferences through adoption, then bind a destination tool separately. A saved workflow carries no permission and no part of your setup (this computer's part, in the Store).

Check the tool's own recorded selection catalog before saving the workflow. A plan digest includes selection. On `model-not-in-catalog` or `effort-not-supported`, use the named part and listed entries to correct the configuration or refresh the catalog from the tool's own listing. Never substitute another provider, model or effort.

Ask the person to accept any attestation loss at setup. Put `<role>:model-unattested` in the `knownLosses` list of your setup for an unattested provider or model, and `<role>:effort-unattested` for effort. Save your setup and the plan before running the job: acceptance is scoped to that workflow, role, setup digest (`bindingDigest`) and plan revision. A self-report is never attestation, and a mismatch can never be accepted as a loss.
