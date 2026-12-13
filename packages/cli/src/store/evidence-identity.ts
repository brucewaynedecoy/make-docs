import { createHash } from "node:crypto";

/** MD-4 Digest: sorted object keys, request-order arrays, compact UTF-8 JSON. */
export function canonicalEvidenceJson(value: unknown): string {
  if (value === null || typeof value === "string" || typeof value === "boolean") return JSON.stringify(value);
  if (typeof value === "number" && Number.isFinite(value)) return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonicalEvidenceJson).join(",")}]`;
  if (typeof value === "object" && value && Object.getPrototypeOf(value) === Object.prototype) {
    return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${canonicalEvidenceJson((value as Record<string, unknown>)[key])}`).join(",")}}`;
  }
  throw new Error("Evidence must contain JSON values only.");
}
export function evidenceDigest(value: unknown): string {
  return `sha256:${createHash("sha256").update(canonicalEvidenceJson(value), "utf8").digest("hex")}`;
}
export const payloadDigest = (kind: string, payload: unknown): string => evidenceDigest({ kind, payload });
// Separate Stores can independently change the same subject at the same version.
export function correctionEventId(subjectId:string,version:number,payload:unknown):string {
  return `${subjectId}:${version}:${evidenceDigest(payload).slice(7)}`;
}
export const checkpointDigest = (components: readonly {kind: string; payload: unknown}[]): string => evidenceDigest({ components });
export function evidenceChildId(requestId: string, suffix: string): string {
  const id = `${requestId}:${suffix}`;
  if (!/^[A-Za-z0-9._:-]{1,160}$/.test(id)) throw new Error("Child event IDs must contain 1 to 160 characters of A-Z, a-z, 0-9, dot, underscore, colon or hyphen.");
  return id;
}
