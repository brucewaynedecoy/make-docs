import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const templates = process.argv[2] ?? fileURLToPath(
  new URL("../../packages/skills/decompose-codebase/assets/templates/", import.meta.url),
);

function section(template, heading) {
  const body = readFileSync(path.join(templates, `prd-${template}.md`), "utf8").replaceAll("\r\n", "\n");
  const start = body.split(/^## /m).find((part) => part.startsWith(`${heading}\n`));
  assert.ok(start, `Missing ${heading} in ${template}`);
  return start.slice(heading.length).trim();
}

test("the index lists current product documents in its reading order and map", () => {
  const adaptive = { "05-sensor.md": "subsystem", "06-schema-reference.md": "reference" };
  const productDocs = {
    INDEX_LINK: ["00-index.md"],
    PRODUCT_OVERVIEW_LINK: ["01-product-overview.md"],
    ARCHITECTURE_OVERVIEW_LINK: ["02-architecture-overview.md"],
    RISK_REGISTER_LINK: ["03-open-questions-and-risk-register.md"],
    GLOSSARY_LINK: ["04-glossary.md"],
    ADAPTIVE_DOC_LINKS: Object.keys(adaptive),
  };
  for (const heading of ["Reading Order", "Document Map"]) {
    const rendered = section("index", heading).replace(/\{\{(\w+_LINKS?)\}\}/g, (_, token) =>
      productDocs[token].map((doc) => `[${doc}](${doc})`).join(", "),
    );
    const targets = [...rendered.matchAll(/\]\(([^)]+)\)/g)].map((match) => match[1]);
    const allowed = Object.values(productDocs).flat();
    assert.deepEqual(targets.filter((target) => !allowed.includes(target)), []);
    for (const doc of allowed) {
      const kind = adaptive[doc] ?? "core";
      if (heading === "Reading Order") {
        if (doc === productDocs.INDEX_LINK[0]) continue;
        if (adaptive[doc] && (/\badaptive\b/i.test(rendered) || rendered.toLowerCase().includes(kind))) continue;
      }
      assert.ok(targets.includes(doc), `${heading} omits ${doc}`);
      if (heading === "Document Map") {
        const row = rendered.split("\n").find((line) => line.includes(`(${doc})`));
        assert.ok(row.split("|")[2].includes(kind), `${doc}: missing ${kind} kind`);
      }
    }
  }
});

test("the reading order does not invite editorial change documents into the PRD set", () => {
  const additions = /^\d+\.\s*(?:add|include|list)\s+(?:[^.;\n]*\b(?:and|including)\s+)?(?:change docs|editorial plans)\b/im;
  assert.doesNotMatch(section("index", "Reading Order"), additions);
});

for (const template of ["index", "overview"]) {
  test(`${template} source anchors resolve in the target repository`, (t) => {
    const root = mkdtempSync(path.join(os.tmpdir(), "prd-sources-"));
    t.after(() => rmSync(root, { recursive: true, force: true }));
    const source = "sensor.go";
    writeFileSync(path.join(root, source), "package sensor\n");
    const rendered = section(template, "Source Anchors").replace(/\{\{\w+\}\}/g, source);
    const anchors = [...rendered.matchAll(/`([^`\n]+)`/g)].map((match) => match[1].replace(/:\d+$/, ""));
    assert.ok(anchors.includes(source), "Missing target source");
    assert.deepEqual(anchors.filter((anchor) => !existsSync(path.join(root, anchor))), []);
  });
}

for (const [heading, id] of [
  ["Confirmed Drift", "D-001"],
  ["Open Questions", "Q-001"],
  ["Rebuild Risks", "R-001"],
]) {
  test(`the register item example supports ${id} under ${heading}`, () => {
    const local = section("risk-register", heading);
    const shared = section("risk-register", "Purpose");
    const example = local.match(/^### .+$/m) ?? shared.match(/^### .+$/m);
    assert.ok(example, `Missing item heading for ${heading}`);
    const rules = shared.matchAll(/\b([DQR]-001)\b[^;\n]*?(Confirmed Drift|Open Questions|Rebuild Risks)/g);
    const firstId = local.match(/\b[DQR]-001\b/)?.[0]
      ?? [...rules].find((rule) => rule[2] === heading)?.[1];
    assert.equal(firstId, id, `First ID assigned to ${heading}`);
    const rendered = example[0].replace(/^### (?:\{\{\w+\}\}|<[^>]+>)/, `### ${firstId}`);
    assert.equal(rendered.split(/\s+/)[1], id);
  });
}
