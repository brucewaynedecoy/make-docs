import type { ProjectCommit } from "./apply-types";
import { count } from "./render";

export function behindNote({ branch, behind }: ProjectCommit): string[] {
  return behind ? [`Branch ${branch} is ${count(behind, "commit")} behind (last known).`] : [];
}

/** Print once per audience. Only the owner may advance a branch. */
export function behindGuidance(commits: readonly Pick<ProjectCommit, "behind">[], audience: "person" | "agent"): string[] {
  if (!commits.some((commit) => commit.behind)) return [];
  const agent = audience === "agent";
  return [
    "Before staging or committing in each folder marked behind, check again. Local Git counts may be stale.",
    agent ? "If any check fails, paths overlap, branches diverge or Git refuses, stop and report why. Skip that folder." :
      "If any check fails, paths overlap, branches diverge or Git refuses, stop and skip the remaining commands for that folder.",
    "Preserve local work and the index. Run `git status --short --branch --untracked-files=all --ignored=matching`.",
    agent ? "Ask me before running `git fetch`." : "When ready, run `git fetch`.",
    'Record the hash from `git rev-parse "@{upstream}"`. Run `git rev-list --left-right --count "HEAD...@{upstream}"`. The counts are ahead, then behind. If both are positive, the branches diverge.',
    'Compare `git diff --name-only --no-renames "HEAD...@{upstream}" --` with staged, unstaged, untracked and ignored paths, including new Make Docs files and both names of each rename. A listed folder covers every path in it.',
    'Run `git rev-parse "@{upstream}"` again. If the hash changed, stop and repeat the checks.',
    agent ? "If still behind, ask me to fast-forward. Show me `git merge --ff-only --no-autostash --no-overwrite-ignore COMMIT_ID` with the recorded hash in place of COMMIT_ID. Wait for me to do it. Never merge or pull." :
      "If still behind and all checks pass, you can fast-forward with `git merge --ff-only --no-autostash --no-overwrite-ignore COMMIT_ID`. Replace COMMIT_ID with the recorded hash.",
    "After a fast-forward, rerun status and recheck the planned files and their contents before staging or committing.",
  ];
}
