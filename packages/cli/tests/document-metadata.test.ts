import { describe, expect, test } from "vitest";
import { readFileSync } from "node:fs";
import {
  LIFECYCLE_DEPARTURES,
  extractIntendedFollowOn,
  parseDocumentMetadata,
  validateGeneratedDocumentMetadata,
} from "../src/document-metadata";
import { createDefaultMakeDocsConfig } from "../src/config";

function documentWith(frontmatter: string, followOnBody: string): string {
  return `---
title: "Generated Design"
kind: "design"
status: "draft"
${frontmatter.trim()}
---

# Generated Design

## Purpose

Capture the decision.

## Intended Follow-On

${followOnBody.trim()}
`;
}

const matchingFollowOn = `follow_on:
  route: "change-plan"
  next_prompt: "make-docs://system/prompt/designs-to-plan-change.prompt.md"
  why: "The design revises an active PRD contract."
  coordinate_handoff: "Carry W16 R1 into the downstream plan."`;

const matchingFollowOnBody = `- Route: \`change-plan\`
- Next Prompt: [Designs to Plan Change](make-docs://system/prompt/designs-to-plan-change.prompt.md)
- Why: The design revises an active PRD contract.
- Coordinate Handoff: Carry W16 R1 into the downstream plan.`;

describe("generated document metadata validation", () => {
  test("parses generated frontmatter and Intended Follow-On rendering", () => {
    const markdown = documentWith(matchingFollowOn, matchingFollowOnBody);
    const parsed = parseDocumentMetadata(markdown);
    const handoff = extractIntendedFollowOn(parsed.body);

    expect(parsed.frontmatter?.kind).toBe("design");
    expect(parsed.frontmatter?.follow_on).toMatchObject({
      route: "change-plan",
      next_prompt: "make-docs://system/prompt/designs-to-plan-change.prompt.md",
    });
    expect(handoff).toMatchObject({
      route: "change-plan",
      next_prompt: "make-docs://system/prompt/designs-to-plan-change.prompt.md",
      why: "The design revises an active PRD contract.",
      coordinate_handoff: "Carry W16 R1 into the downstream plan.",
    });
    expect(validateGeneratedDocumentMetadata(markdown)).toEqual([]);
  });

  test("reports YAML and body follow-on drift for route, prompt, reason, and coordinate handoff", () => {
    const markdown = documentWith(
      matchingFollowOn,
      `- Route: \`baseline-plan\`
- Next Prompt: [Designs to Plan](make-docs://system/prompt/designs-to-plan.prompt.md)
- Why: The design starts a new PRD contract.
- Coordinate Handoff: Use W17 R0 for the downstream plan.`,
    );

    expect(validateGeneratedDocumentMetadata(markdown).map((finding) => finding.code)).toEqual([
      "follow-on-route-mismatch",
      "follow-on-next-prompt-mismatch",
      "follow-on-why-mismatch",
      "follow-on-coordinate-handoff-mismatch",
    ]);
  });

  test("allows configured labels in body prose while YAML metadata stays canonical", () => {
    const config = createDefaultMakeDocsConfig();
    config.labels.documentKinds.design = "Idea";
    config.personas = config.personas.map((persona) =>
      persona.slug === "user" ? { ...persona, label: "Reader" } : persona,
    );
    const markdown = `---
title: "Generated Guide"
kind: "design"
status: "draft"
persona: "user"
${matchingFollowOn}
---

# Generated Guide

## Summary

- Document kind: Idea
- Persona: Reader

## Intended Follow-On

${matchingFollowOnBody}
`;

    const parsed = parseDocumentMetadata(markdown);

    expect(parsed.frontmatter?.kind).toBe("design");
    expect(parsed.frontmatter?.persona).toBe("user");
    expect(validateGeneratedDocumentMetadata(markdown, { config })).toEqual([]);
  });

  test("reports configured label drift against canonical YAML metadata", () => {
    const config = createDefaultMakeDocsConfig();
    config.labels.documentKinds.design = "Idea";
    config.personas = config.personas.map((persona) =>
      persona.slug === "user" ? { ...persona, label: "Reader" } : persona,
    );
    const markdown = `---
title: "Generated Guide"
kind: "design"
status: "draft"
persona: "user"
${matchingFollowOn}
---

# Generated Guide

## Summary

- Document kind: Requirement
- Persona: Maintainer

## Intended Follow-On

${matchingFollowOnBody}
`;

    expect(
      validateGeneratedDocumentMetadata(markdown, { config }).map(
        (finding) => finding.code,
      ),
    ).toEqual([
      "configured-kind-label-mismatch",
      "configured-persona-label-mismatch",
    ]);
  });

  test("rejects configured display labels as metadata route or persona identifiers", () => {
    const config = createDefaultMakeDocsConfig();
    config.personas = config.personas.map((persona) =>
      persona.slug === "agent" ? { ...persona, label: "Automation Team" } : persona,
    );
    const markdown = documentWith(
      `persona: "Automation Team"
follow_on:
  route: "roadmap"
  next_prompt: "make-docs://system/prompt/designs-to-plan-change.prompt.md"
  why: "The design revises an active PRD contract."
  coordinate_handoff: "Carry W16 R1 into the downstream plan."`,
      `- Route: \`roadmap\`
- Next Prompt: [Designs to Plan Change](make-docs://system/prompt/designs-to-plan-change.prompt.md)
- Why: The design revises an active PRD contract.
- Coordinate Handoff: Carry W16 R1 into the downstream plan.`,
    );

    expect(
      validateGeneratedDocumentMetadata(markdown, { config }).map(
        (finding) => finding.code,
      ),
    ).toEqual(["invalid-persona", "invalid-route"]);
  });

  test("accepts every configured lifecycle departure value as machine-readable metadata", () => {
    for (const departure of LIFECYCLE_DEPARTURES) {
      const markdown = documentWith(
        `${matchingFollowOn}
lifecycle:
  default_arc: "design -> plan -> PRD -> work -> implementation"
  departure: "${departure}"
  reason: "Fixture coverage."`,
        matchingFollowOnBody,
      );

      expect(validateGeneratedDocumentMetadata(markdown), departure).toEqual([]);
    }
  });

  test("reports invalid route, lifecycle departure, kind, and source type values", () => {
    const markdown = documentWith(
      `kind: "not-a-kind"
source:
  type: "spreadsheet"
lifecycle:
  default_arc: "design -> plan -> PRD -> work -> implementation"
  departure: "teleport"
  reason: "Fixture coverage."
follow_on:
  route: "improvise"
  next_prompt: "make-docs://system/prompt/designs-to-plan-change.prompt.md"
  why: "The design revises an active PRD contract."
  coordinate_handoff: "Carry W16 R1 into the downstream plan."`,
      `- Route: \`improvise\`
- Next Prompt: [Designs to Plan Change](make-docs://system/prompt/designs-to-plan-change.prompt.md)
- Why: The design revises an active PRD contract.
- Coordinate Handoff: Carry W16 R1 into the downstream plan.`,
    );

    expect(validateGeneratedDocumentMetadata(markdown).map((finding) => finding.code)).toEqual([
      "invalid-kind",
      "invalid-source-type",
      "invalid-lifecycle-departure",
      "invalid-route",
    ]);
  });

  test("keeps unresolved or deferred advisory handoffs valid when YAML and body agree", () => {
    const markdown = documentWith(
      `follow_on:
  route: "change-plan"
  next_prompt: "make-docs://system/prompt/designs-to-plan-change.prompt.md"
  why: "Deferred until the active PRD owner is confirmed."
  coordinate_handoff: "unresolved; planner must resolve before writing."`,
      `- Route: \`change-plan\`
- Next Prompt: [Designs to Plan Change](make-docs://system/prompt/designs-to-plan-change.prompt.md)
- Why: Deferred until the active PRD owner is confirmed.
- Coordinate Handoff: unresolved; planner must resolve before writing.`,
    );

    expect(validateGeneratedDocumentMetadata(markdown)).toEqual([]);
  });

  test("reports missing metadata or body when only one follow-on surface is present", () => {
    expect(
      validateGeneratedDocumentMetadata(documentWith("", matchingFollowOnBody)).map(
        (finding) => finding.code,
      ),
    ).toEqual(["follow-on-metadata-missing"]);

    expect(
      validateGeneratedDocumentMetadata(`---
title: "Generated Design"
kind: "design"
status: "draft"
${matchingFollowOn}
---

# Generated Design
`).map((finding) => finding.code),
    ).toEqual(["follow-on-body-missing"]);
  });

  test("enforces persona frontmatter on persona-scoped asset documents", () => {
    const markdown = `---
title: "Guide Without Persona"
kind: "guide"
status: "draft"
---

# Guide Without Persona
`;

    expect(
      validateGeneratedDocumentMetadata(markdown, {
        config: createDefaultMakeDocsConfig(),
        sourcePath: "docs/assets/user/guide-without-persona.md",
      }).map((finding) => finding.code),
    ).toEqual(["missing-persona"]);
  });

  test("reports audience path and frontmatter persona drift", () => {
    const markdown = `---
title: "Drifted Guide"
kind: "guide"
status: "draft"
persona: "maintainer"
---

# Drifted Guide
`;

    expect(
      validateGeneratedDocumentMetadata(markdown, {
        config: createDefaultMakeDocsConfig(),
        sourcePath: "packages/docs/template/docs/assets/user/drifted-guide.md",
      }).map((finding) => finding.code),
    ).toEqual(["persona-path-mismatch"]);
  });
  test("validates nested current audience assets and explicit legacy inputs", () => {
    const config = createDefaultMakeDocsConfig();
    config.personas.push({ slug: "reviewer", label: "Reviewer", description: "Reviews outputs.", primitive: "user" });
    const markdown = (persona: string) => `---\ntitle: Review\nkind: guide\nstatus: draft\npersona: ${persona}\n---\n# Review\n`;
    for (const sourcePath of ["docs/assets/reviewer/testing/runs/review.md", "docs/assets/library/reviewer/review.md"]) {
      expect(validateGeneratedDocumentMetadata(markdown("reviewer"), { config, sourcePath })).toEqual([]);
      expect(validateGeneratedDocumentMetadata(markdown("maintainer"), { config, sourcePath }).map(f => f.code)).toEqual(["persona-path-mismatch"]);
      expect(validateGeneratedDocumentMetadata(markdown("unknown"), { config, sourcePath }).map(f => f.code)).toEqual(["invalid-persona"]);
    }
    expect(validateGeneratedDocumentMetadata(markdown("reviewer"), { sourcePath: "docs/assets/reviewer/a.md" }).map(f => f.code)).toEqual(["invalid-persona"]);
  });
  test("does not treat shared or retired structural paths as audiences", () => {
    const markdown = "---\ntitle: Shared\nkind: guide\nstatus: draft\n---\n# Shared\n";
    for (const segment of ["project", "archive", "artifacts", "playbooks"]) {
      expect(validateGeneratedDocumentMetadata(markdown, { config: createDefaultMakeDocsConfig(), sourcePath: `docs/assets/${segment}/nested/item.md` })).toEqual([]);
    }
  });

});


test("MA-6: the whole-link design handoff renders consistently upstream and in dogfood", () => {
  const template = readFileSync(new URL("../../docs/template/.make-docs/system/templates/design.md", import.meta.url), "utf8");
  expect(readFileSync(new URL("../../../.make-docs/system/templates/design.md", import.meta.url), "utf8")).toBe(template);
  expect(template).toContain("- Next Prompt: {{NEXT_PROMPT_LINK}}");
  const values: Record<string, string> = {
    TITLE: "Template handoff acceptance", FOLLOW_ON_ROUTE: "baseline-plan",
    PROMPT_FILE: "designs-to-plan.prompt.md",
    NEXT_PROMPT_LINK: "[Planning prompt](make-docs://system/prompt/designs-to-plan.prompt.md)",
    FOLLOW_ON_WHY: "Proceed to planning.",
    COORDINATE_HANDOFF: "unresolved; planner must resolve before writing.",
  };
  const rendered = template.replace(/\{\{([^}]+)\}\}/g, (_match, key: string) => values[key] ?? "none")
    .replace(/## Human Experience Intent[\s\S]*?## Performance Evidence Candidates/, "## Human Experience Intent\n\nImpact: `none`\n\nReason: Template validation.\n\nPreserved experience: The existing handoff.\n\nEvidence required: Metadata validation.\n\n## Performance Evidence Candidates")
    .replace("- Route: `baseline-plan` or `change-plan`", "- Route: `baseline-plan`")
    .replace("- Why: Explain why this design should flow into that planning path.", "- Why: Proceed to planning.")
    .replace(/- Coordinate Handoff:.*$/m, "- Coordinate Handoff: unresolved; planner must resolve before writing.");
  expect(rendered).not.toContain("{{");
  expect(validateGeneratedDocumentMetadata(rendered)).toEqual([]);
});
