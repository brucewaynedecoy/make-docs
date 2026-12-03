import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const templates = process.argv[2] ?? fileURLToPath(
  new URL("../../packages/skills/decompose-codebase/assets/templates/", import.meta.url),
);
const productFiles = {
  "00-index.md": ["index", "core"],
  "01-product-overview.md": ["overview", "core"],
  "02-architecture-overview.md": ["architecture", "core"],
  "03-open-questions-and-risk-register.md": ["risk-register", "core"],
  "04-glossary.md": ["glossary", "core"],
  "05-sensor.md": ["subsystem", "subsystem"],
  "06-schema-reference.md": ["reference", "reference"],
  "07-alerts.md": ["subsystem", "capability"],
};

function templateBody(template) {
  return readFileSync(path.join(templates, `prd-${template}.md`), "utf8").replaceAll("\r\n", "\n");
}

function section(template, heading) {
  const body = templateBody(template);
  const start = body.split(/^## /m).find((part) => part.startsWith(`${heading}\n`));
  assert.ok(start, `Missing ${heading} in ${template}`);
  return start.slice(heading.length).trim();
}

test("the document map offers the core and adaptive kinds and covers the reading links", () => {
  const [header, , ...rows] = section("index", "Document Map").split("\n")
    .filter((line) => line.trimStart().startsWith("|"))
    .map((line) => line.trim().slice(1, -1).split("|").map((cell) => cell.trim()));
  const doc = header.indexOf("Document");
  const kind = header.indexOf("Kind");
  assert.ok(doc >= 0 && kind >= 0, "Missing Document or Kind column");

  const core = [];
  const adaptive = new Set();
  const documents = new Set();
  const references = (body) => [...body.matchAll(/\{\{\w+\}\}|\[[^\]\n]*\]\(([^)]+)\)/g)]
    .map((match) => match[1]?.replace(/^\.\//, "") ?? match[0]);
  for (const row of rows) {
    const refs = references(row[doc]);
    assert.ok(refs.length, `Missing document in ${row[doc]}`);
    const kinds = row[kind].replaceAll("`", "").split(/[,/]|\bor\b|\band\b/).map((v) => v.trim()).filter(Boolean);
    for (const ref of refs) {
      if (!ref.startsWith("{{")) {
        const file = productFiles[ref];
        assert.ok(file && kinds.includes(file[1]), `Unexpected product document or kind: ${ref}`);
      }
      documents.add(ref);
    }
    if (kinds.length === 1 && kinds[0] === "core") core.push(...refs);
    else {
      for (const value of kinds) adaptive.add(value);
    }
  }
  assert.equal(core.length, 5);
  assert.equal(new Set(core).size, 5);
  assert.deepEqual(adaptive, new Set(["capability", "subsystem", "reference"]));
  const reading = new Set(references(section("index", "Reading Order")));
  for (const ref of reading) assert.ok(documents.has(ref), `Unmapped reading link ${ref}`);
  const omitted = core.filter((ref) => !reading.has(ref));
  assert.ok(omitted.length <= 1, "Missing core reading links");
  // When the index identifies itself, only its self-link may be omitted.
  const self = core.find((ref) => ref === "00-index.md" || ref === "{{INDEX_LINK}}");
  if (self && omitted.length) assert.equal(omitted[0], self);
});

for (const template of ["index", "overview"]) {
  test(`${template} source anchors resolve in the target repository`, (t) => {
    const root = mkdtempSync(path.join(os.tmpdir(), "prd-sources-"));
    t.after(() => rmSync(root, { recursive: true, force: true }));
    const source = "sensor.go";
    writeFileSync(path.join(root, source), "package sensor\n");
    const rendered = section(template, "Source Anchors").replace(/\{\{\w+\}\}/g, source);
    const bullets = rendered.split("\n").filter((line) => /^\s*[-*+]\s/.test(line)).join("\n");
    const anchors = [...bullets.matchAll(/`([^`\n]+)`/g)].map((match) => match[1].replace(/:\d+$/, ""));
    assert.ok(anchors.length, "Missing source anchor example");
    for (const anchor of anchors) {
      const target = path.resolve(root, anchor);
      assert.ok(!path.isAbsolute(anchor) && target.startsWith(root + path.sep), anchor);
      assert.ok(statSync(target, { throwIfNoEntry: false })?.isFile(), `Missing source: ${anchor}`);
    }
  });
}

const itemIds = { "Confirmed Drift": "D-001", "Open Questions": "Q-001", "Rebuild Risks": "R-001" };
function itemHeadings(heading, id) {
  const examples = section("risk-register", heading).match(/^### .+$/gm)
    ?? section("risk-register", "Purpose").match(/^### .+$/gm);
  assert.ok(examples, `Missing item heading for ${heading}`);
  return examples.map((example) => example.replace(/^### (?:\{\{\w+\}\}|<[^>]+>)/, `### ${id}`));
}
for (const [heading, id] of Object.entries(itemIds)) {
  test(`the register item example supports ${id} under ${heading}`, () => {
    for (const example of itemHeadings(heading, id)) assert.equal(example.split(/\s+/)[1], id);
  });
}

const packedCli = process.argv[3];
test("packed validators accept product outputs and reject an editorial PRD", {
  skip: packedCli ? false : "supply the packed CLI entry point to check generated outputs",
}, (t) => {
  const root = mkdtempSync(path.join(os.tmpdir(), "prd-output-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  function write(file, body) {
    const target = path.join(root, file);
    mkdirSync(path.dirname(target), { recursive: true });
    writeFileSync(target, body);
  }
  function check(command, expectedExit) {
    const run = spawnSync(process.execPath, [packedCli, "check", command, "--target-root", root, "--json"], {
      encoding: "utf8", env: { ...process.env, MAKE_DOCS_HOME: path.join(root, ".store") },
    });
    if (run.error) throw run.error;
    assert.equal(run.status, expectedExit, run.stderr || run.stdout);
    return JSON.parse(run.stdout);
  }

  write("sensor.go", "package sensor\n");
  const files = Object.keys(productFiles);
  const link = (file) => `[${file}](${file})`;
  const mapRows = files.map((file) => `| ${link(file)} | ${productFiles[file][1]} |`);
  // The fixture author supplies section contents. The installed template supplies each file's section structure.
  const contents = {
    "## Document Map": ["| Document | Kind |", "| --- | --- |", ...mapRows].join("\n"),
    "## Reading Order": files.filter((file) => file !== "00-index.md").map(link).join("\n"),
  };
  for (const [heading, id] of Object.entries(itemIds)) {
    contents[`## ${heading}`] = itemHeadings(heading, id)[0].replace(/<[^>]+>$/, "Calibration") + "\n\n`sensor.go`";
  }
  for (const [file, [template]] of Object.entries(productFiles)) {
    const body = templateBody(template);
    const title = body.split("\n")[0].replace("{{PRODUCT_NAME}}", "Sensor")
      .replace("{{NUMBER}}", file.slice(0, 2)).replace("{{TITLE}}", file.slice(3, -3));
    const headings = body.match(/^## .+$/gm);
    const sections = headings.map((h) => `${h}\n\n${contents[h] ?? "Sensor readings come from `sensor.go`."}`);
    write(`docs/prd/${file}`, [title, ...sections].join("\n\n"));
  }
  const plan = "docs/plans/2026-01-01-w1-r0-sensor/00-overview.md";
  write(plan, "# Revise calibration documentation\n");
  const work = "docs/work/2026-01-01-w1-r0-sensor";
  write(`${work}/00-index.md`, "## Purpose\nCalibration.\n## Phase Map\nSensor.\n## Usage Notes\nRead the overview.\n");
  write(`${work}/01-calibration.md`, "## Purpose\nCalibrate.\n## Overview\nSensor.\n## Source PRD Docs\n- [Sensor](../../prd/05-sensor.md)\n## Stage 1 - Calibration\n### Tasks\n- [ ] T1: Check sensor.\n### Acceptance criteria\n- Stable reading.\n### Dependencies\n- None.\n");
  assert.equal(check("decomposition", 0).status, "passed");
  assert.equal(check("prd", 0).prdFilesScanned, files.length);

  const editorial = "docs/prd/08-revise-calibration.md";
  copyFileSync(path.join(root, plan), path.join(root, editorial));
  const index = "docs/prd/00-index.md";
  const body = readFileSync(path.join(root, index), "utf8");
  write(index, body.replace(contents["## Document Map"], `${contents["## Document Map"]}\n| ${link(path.basename(editorial))} | revision |`));
  const { diagnostics } = check("prd", 1);
  assert.ok(diagnostics.some((d) => d.code === "PRD-AUTH-001" && d.path === editorial));
  assert.ok(diagnostics.some((d) => d.code === "PRD-AUTH-003" && d.path === index));
});
