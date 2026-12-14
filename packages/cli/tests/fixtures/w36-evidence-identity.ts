/** W36 R0 P6 H1: fixed MD-4 vectors shared by P6, P7 and P8. */
export const evidenceIdentityFixture = {
  "event": {
    "kind": "validation",
    "payload": {
      "status": "passed",
      "commands": [
        "npm test"
      ]
    }
  },
  "eventDigest": "sha256:0e289f511d96d0bea8e319a36d3a5dc49a0599721b0ffd89b4db7cbd667d4037",
  "components": [
    {
      "kind": "validation",
      "payload": {
        "status": "passed",
        "commands": [
          "npm test"
        ]
      }
    },
    {
      "kind": "review",
      "payload": {
        "status": "passed",
        "required": true
      }
    },
    {
      "kind": "notes",
      "payload": {
        "text": "First note"
      }
    },
    {
      "kind": "notes",
      "payload": {
        "text": "Second note"
      }
    },
    {
      "kind": "finding-resolution",
      "payload": {
        "findingId": "F1",
        "outcome": "resolved",
        "reason": "fixed"
      }
    }
  ],
  "checkpointDigest": "sha256:d492fa901864caf206f4df760a9513b629244c7fc7a12fd69ca2cd4df57ca558",
  "checkpointId": "cp-1",
  "childIds": [
    "cp-1:validation",
    "cp-1:review",
    "cp-1:note:1",
    "cp-1:note:2",
    "cp-1:resolve:F1"
  ],
  "roundId": "fa-1:r2",
  "firstSubject": "wave#W1 R0 P1",
  "promotedSubject": "wu-1",
  "changedPayloadDigest": "sha256:dd6ef6d37ebe31e8564e50ba0872efbf939132f629328ea45dc8f39a0883813b",
  "changedKindDigest": "sha256:fd3204db78020988b1028e104a9e1b124a54b95d3f7d964840a7daccb6687ad0"
} as const;

export { canonicalEvidenceJson, payloadDigest, checkpointDigest, evidenceChildId } from "../../src/store/evidence-identity";
