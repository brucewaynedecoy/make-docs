# P10 comparison commands

Base: `8a6f006e`. Candidate: that base plus the uncommitted P10 diff. The base was extracted with `git archive HEAD` into a temporary directory and used the same installed dependency tree. No branch, worktree, real Store or host config was changed for baseline testing.

Run `sh checks.sh <checkout> <output>` on each checkout; for P10 also set `P10_EXTRA_TEST=packages/cli/tests/w36-p10-routing.test.ts`. The script records build, typecheck and the complete requested test selection with `--testTimeout=60000`. All homes and npm prefix are temporary and MAKE_DOCS_HOME is nonempty.

Corrective checks, each with a new nonempty temporary HOME and MAKE_DOCS_HOME:

```sh
node node_modules/vitest/vitest.mjs run --testTimeout=60000 packages/cli/tests/w36-p10-routing.test.ts packages/cli/tests/w36-patterns.test.ts
node node_modules/vitest/vitest.mjs run --testTimeout=60000 packages/cli/tests/p3-operation-surfaces.test.ts
```

The second command ran independently on both base and candidate to isolate the mixed-matrix Store-state failures. The comparison records counts, file outcomes, exact failed case names and first failure messages without machine paths.

Final Store-free checks use the built CLI with isolated nonempty homes: `project checkpoint` and `project paths validate --target <checkout>`. Checkpoint reports no Store configured and synced nothing. Path validation returned valid=true, 1,216 files, no findings or I/O errors. This is content validation, not installation evidence.
