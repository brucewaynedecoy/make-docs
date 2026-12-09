import { describe, it, expect } from "vitest";
import { evidenceIdentityFixture as f } from "./fixtures/w36-evidence-identity";
import { canonicalEvidenceJson, payloadDigest, checkpointDigest, evidenceChildId } from "../src/store/evidence-identity";

describe("W36 R0 P6 H1 canonical identity", () => {
  it("matches fixed schema-shaped event and checkpoint vectors", () => {
    expect(payloadDigest(f.event.kind, f.event.payload)).toBe(f.eventDigest);
    expect(checkpointDigest(f.components)).toBe(f.checkpointDigest);
    expect(canonicalEvidenceJson({z:1,a:{z:2,a:"é"}})).toBe('{"a":{"a":"é","z":2},"z":1}');
  });
  it("binds kind and payload but excludes unit and alias promotion", () => {
    const first = { ...f.event, unit: f.firstSubject };
    const promoted = { ...first, unit: f.promotedSubject };
    expect(payloadDigest(first.kind, first.payload)).toBe(payloadDigest(promoted.kind, promoted.payload));
    expect(payloadDigest("validation", {status:"failed",commands:["npm test"]})).toBe(f.changedPayloadDigest);
    expect(payloadDigest("custom", f.event.payload)).toBe(f.changedKindDigest);
    expect(f.changedKindDigest).not.toBe(f.eventDigest);
    expect(f.changedPayloadDigest).not.toBe(f.eventDigest);
  });
  it("keeps import immutable content and digest", () => {
    const stored = {event_id:"ev-1",unit_key:f.firstSubject,wave_slug:"wave",phase_path:"01.md",target_coordinate:"W1 R0 P1",evidence_kind:f.event.kind,schema:"typed",payload:f.event.payload,payload_digest:f.eventDigest,origin:"recorded",checkpoint_id:null,recorded_at:"2026-12-08T00:00:00.000Z"};
    const imported = JSON.parse(JSON.stringify(stored));
    expect(imported).toEqual(stored);
    expect(payloadDigest(imported.evidence_kind, imported.payload)).toBe(imported.payload_digest);
  });
  it("derives ordered checkpoint and assignment children with the 160 character limit", () => {
    expect(["validation","review","note:1","note:2","resolve:F1"].map(s => evidenceChildId(f.checkpointId,s))).toEqual(f.childIds);
    expect(evidenceChildId("fa-1","r2")).toBe(f.roundId);
    expect(evidenceChildId(f.roundId,"validation")).toBe("fa-1:r2:validation");
    expect(evidenceChildId("x".repeat(158),"a")).toHaveLength(160);
    expect(() => evidenceChildId("x".repeat(159),"a")).toThrow(/160/);
    expect(checkpointDigest([...f.components].reverse())).not.toBe(f.checkpointDigest);
  });
});
