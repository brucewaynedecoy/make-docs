import {
  canonicalJson,
  fingerprintEntry,
  type HarnessReceiptEntry,
  type NativeEntryValue,
} from "./contract";
import { CODEX_ID, CODEX_KEY, inspectCodex } from "./codex-mcp";

export type LegacyProof = "reconstructed" | "identity-only" | "unreadable";
export type Integrity = "as-recorded" | "changed" | "missing" | "unknown";
export interface CodexOwnershipReport {
  receiptIdentity: boolean;
  receiptState:
    | "semantic-receipt"
    | "legacy-receipt"
    | "receipt-unreadable"
    | "none";
  legacyProof?: LegacyProof;
  fieldIntegrity: {
    command: Integrity;
    args: Integrity;
    id: Integrity;
    key: Integrity;
  };
  fieldPermission: { command: boolean; args: boolean };
}
export interface CodexSemantic {
  format: "codex-mcp-semantic-v1";
  command: NativeEntryValue;
  args: NativeEntryValue;
  env: { id: NativeEntryValue; keySha256: NativeEntryValue };
}
export function semantic(value: NativeEntryValue): CodexSemantic {
  return (typeof value === "string"
    ? inspectCodex(value).value
    : value) as unknown as CodexSemantic;
}
export function proveCodexOwnership(
  entry: HarnessReceiptEntry | undefined,
  current: ReturnType<typeof inspectCodex>,
  desired: CodexSemantic,
  keyValid: boolean,
  record?: { id: string; keySha256: string },
): { report: CodexOwnershipReport; recorded?: CodexSemantic } {
  let recorded: CodexSemantic | undefined;
  let receiptState: CodexOwnershipReport["receiptState"] = entry
    ? "receipt-unreadable"
    : "none";
  let legacyProof: LegacyProof | undefined;
  if (entry && typeof entry.value !== "string") {
    const value = entry.value as unknown as CodexSemantic;
    if (
      validSemanticReceipt(value) &&
      fingerprintEntry(entry.value) === entry.entryFingerprint
    ) {
      recorded = value;
      receiptState = "semantic-receipt";
    }
  } else if (entry && typeof entry.value === "string") {
    legacyProof = "unreadable";
    try {
      const old = inspectCodex(entry.value),
        table = old.table,
        env = table?.env;
      // The caller-identity-only writer predates connection keys. It goes through U1,
      // even when its raw fingerprint is computable. It never enters the key-block proof.
      if (
        typeof table?.command === "string" &&
        Array.isArray(table.args) &&
        table.args.every((a: unknown) => typeof a === "string") &&
        typeof env?.[CODEX_ID] === "string" &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(env[CODEX_ID]) &&
        env[CODEX_KEY] === "<redacted-mcp-connection-key>"
      ) {
        const exact = [
          "# make-docs:begin harness-access codex mcp",
          "[mcp_servers.make_docs]",
          `command = ${JSON.stringify(table.command)}`,
          `args = ${JSON.stringify(table.args)}`,
          "[mcp_servers.make_docs.env]",
          `${CODEX_ID} = ${JSON.stringify(env[CODEX_ID])}`,
          `${CODEX_KEY} = "<redacted-mcp-connection-key>"`,
          "# make-docs:end harness-access codex mcp",
        ].join("\n");
        if (entry.value === exact) {
          recorded = semantic(old.value);
          receiptState = "legacy-receipt";
          legacyProof = "identity-only";
          if (keyValid && current.table?.env?.[CODEX_ID] === env[CODEX_ID]) {
            const reconstructed = entry.value.replace(
              '"<redacted-mcp-connection-key>"',
              JSON.stringify(current.table.env[CODEX_KEY]),
            );
            if (fingerprintEntry(reconstructed) === entry.entryFingerprint)
              legacyProof = "reconstructed";
            else {
              recorded = undefined;
              receiptState = "receipt-unreadable";
              legacyProof = "unreadable";
            }
          }
        }
      }
    } catch {
      /* U1: keep no identity, then use only the independent Store key proof. */
    }
  }
  const now = current.value ? semantic(current.value) : undefined;
  const integrity = (field: "command" | "args"): Integrity =>
    now?.[field] == null
      ? "missing"
      : !recorded
        ? "unknown"
        : canonicalJson(now[field]) === canonicalJson(recorded[field])
          ? "as-recorded"
          : "changed";
  const id: Integrity =
    now?.env.id == null
      ? "missing"
      : !recorded
        ? "unknown"
        : now.env.id === recorded.env.id
          ? "as-recorded"
          : "changed";
  const key: Integrity =
    now?.env.keySha256 == null
      ? "missing"
      : !recorded
        ? "unknown"
        : receiptState === "semantic-receipt"
          ? now.env.keySha256 === recorded.env.keySha256
            ? "as-recorded"
            : "changed"
          : legacyProof === "reconstructed"
            ? "as-recorded"
            : record?.id === recorded.env.id
              ? record.keySha256 === now.env.keySha256
                ? "as-recorded"
                : "changed"
              : "unknown";
  // A person can add, change, or take away a profile only with a key that works with this Store. With no such
  // key, arguments that differ from the receipt stay protected, also when they equal the plain `mcp` that setup
  // writes by default. Then a new key is never written into a launch that the receipt does not record. The
  // planner and the ownership report both read this one rule.
  const argsChangedWithoutKey = integrity("args") === "changed" && !keyValid;
  const permitted = (field: "command" | "args") =>
    !!recorded
      ? !(field === "args" && argsChangedWithoutKey) &&
        (integrity(field) === "missing" ||
          integrity(field) === "as-recorded" ||
          canonicalJson(now?.[field] ?? null) === canonicalJson(desired[field]))
      : keyValid &&
        canonicalJson(now?.[field] ?? null) === canonicalJson(desired[field]);
  return {
    report: {
      receiptIdentity: !!recorded,
      receiptState,
      ...(legacyProof ? { legacyProof } : {}),
      fieldIntegrity: {
        command: integrity("command"),
        args: integrity("args"),
        id,
        key,
      },
      fieldPermission: {
        command: permitted("command"),
        args: permitted("args"),
      },
    },
    ...(recorded ? { recorded } : {}),
  };
}

function validSemanticReceipt(value: CodexSemantic): boolean {
  return !!value && value.format === 'codex-mcp-semantic-v1' && Object.keys(value).sort().join(',') === 'args,command,env,format'
    && typeof value.command === 'string' && Array.isArray(value.args) && value.args.every(arg => typeof arg === 'string')
    && !!value.env && Object.keys(value.env).sort().join(',') === 'id,keySha256'
    && typeof value.env.id === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value.env.id)
    && typeof value.env.keySha256 === 'string' && /^[0-9a-f]{64}$/.test(value.env.keySha256);
}
