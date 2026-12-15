# System Resource Contract

## Purpose

Use this contract to author, identify, list, and read Make Docs system resources.

A system resource is reusable Make Docs content owned by the shipped template. Contracts, prompts, references, and templates are four peer resource types. A peer type has the same identity and catalog standing as each other type.

## Upstream Authority

Author system resources only in these physical upstream package roots:

| Type | Upstream source root |
| --- | --- |
| `contract` | `packages/docs/template/.make-docs/system/contracts/` |
| `prompt` | `packages/docs/template/.make-docs/system/prompts/` |
| `reference` | `packages/docs/template/.make-docs/system/references/` |
| `template` | `packages/docs/template/.make-docs/system/templates/` |

The catalog at `packages/docs/template/.make-docs/system-resources.catalog.json` is the one upstream inventory. Its schema is `packages/docs/template/.make-docs/system-resources.schema.json`. These physical paths are maintainer authoring authority. Provider-backed consumers do not depend on them.

Routers named `AGENTS.md` or `CLAUDE.md` are local instruction surfaces. They are not content resources and do not receive a system-resource URI.

## Stable Identity

Each resource has one stable URI:

`make-docs://system/<type>/<posix-relative-path>`

The type is singular. The path is the file path relative to its type root. A POSIX-relative path uses `/` as the separator on every platform.

The path is case-sensitive. It must not be empty or absolute. It must not contain `.` or `..` segments. It must not expose a package, project, home, or temporary installation path.

## Resource Metadata

The catalog supplies or derives this metadata for each current resource:

| Field | Source |
| --- | --- |
| `uri` | Stable URI derived from type and relative path |
| `type` | Catalog type entry |
| `path` | Path relative to the type root |
| `mediaType` | Catalog default or a later explicit resource override |
| `origin` | Effective source selected by the resolver |
| `providerIdentity` | Installed provider identity |
| `packageIdentity` | Installed package identity |
| `versionOrRef` | Provider version or immutable reference |
| `digest` | Hash algorithm and hash derived from the exact resource bytes |
| `localPath` | Local path when a trusted local source supplied the bytes |
| `provenanceState` | Evidence state for the provider or trusted local source |
| `content` | Exact resource bytes |

Here, a provider is an installed source of resource bytes. Provenance is evidence of where those bytes came from and who owns them.

The catalog and path supply the fields known during authoring. Origin, provider, package, version, digest, local path, provenance, and content fields are derived when the provider inventory is built or read. A catalog entry must not prefill a false provider version, local path, or digest.

## Native MCP Profiles

The shipped catalog requires `mcpResources`, an array of explicit `{ uri, profiles }` entries. Each current system-resource URI occurs once. Its `profiles` array is nonempty and contains only `core`, `setup`, `workflow`, `quality`, `backlog`, or `factory`. Do not infer a profile from a URI, path, filename, or resource type. `all` is the exact union of those six intent profiles; it is not an assignment value.

Before native MCP lists or reads resources, its strict metadata check must match the complete system-provider inventory. Reject missing metadata, missing or extra URIs, duplicate URIs, empty profile arrays, unknown profiles, and duplicate profiles. A legacy or custom fixture catalog without `mcpResources` may remain usable by CLI resource operations. It cannot supply native MCP resources without valid, complete profile metadata.

The selected profile scopes native MCP resource lists and reads. Reject a native read outside that profile before resolving or returning resource bytes. An allowed read keeps the same bytes, media type, and provenance as `all`. Profile exposure does not grant permission or change caller identity, Store access, project access, or write checks.

This metadata belongs to the native MCP adapter. It does not change the canonical CLI resource inventory or list/read results, resource byte digests, or the existing core resource tools. It does not require a local resource projection.

## Provider And Projection

The installed provider is the default list and read source. A project does not need a local copy of a resource.

An explicit, trustworthy local projection may supply the same URI under `.make-docs/system/{contracts,prompts,references,templates}/`. Local projection is optional. It must retain provider, version, URI, path, ownership, and hash evidence. A changed or untrusted local file must not silently replace provider bytes.

## Prompt Boundary

A prompt is a first-class resource. Do not store a current prompt below the reference root. A prompt may route an agent through a workflow, but the governing contract owns reusable rules and constraints.

Do not add prompt inclusion, template mode, reference mode, or another legacy resource selection field. Resource availability does not depend on local projection.

## System Workflow Composition

A system workflow is a named catalog composition of current contract, prompt, reference, and template URIs. It does not create a fifth resource type, generic workflow engine, Playbook, Protocol, Skill requirement, or local projection requirement.

The Unassisted Goal Testing workflow is the first catalog composition. Its stable `naive-uat` ID and resource names remain for compatibility. Its governing policy remains in `make-docs://system/contract/naive-uat-contract.md`.

## Preserved Legacy Files

The catalog may name physically preserved legacy files that are not current resources. A preserved legacy file keeps its bytes for later reviewed migration. Its presence does not give it a URI, provider standing, product capability, or support claim.

The Playbook contract and Playbook defaults remain preserved for the later traced retirement phase. They are not current Make Docs resources.

## Validation

Validation must prove:

- the catalog matches its schema;
- all four types occur exactly once;
- each source root matches its type;
- every current resource derives one unique URI;
- every shipped `mcpResources` entry has a unique current URI and valid nonempty profiles;
- native MCP metadata covers the exact system-provider URI inventory;
- `all` is the exact union of the six intent profiles without duplicate URIs;
- a hidden native resource read returns no resource bytes;
- allowed native reads preserve bytes, media type, and provenance across profiles;
- native filtering preserves canonical CLI resource results and the existing core resource tools;
- every workflow URI resolves in the current inventory;
- routers are excluded from the content inventory;
- preserved legacy files are excluded from current resource identity;
- prompt files live under the prompt root;
- no legacy resource selection field appears as current authority.
