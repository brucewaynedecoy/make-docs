import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import coreLinks from "../../packages/cli/tests/fixtures/prd-core-links.json" with { type: "json" };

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

function mapCells(line) {
  // Keep raw cells so expanding a row preserves padding and escaped pipes.
  return Array.from(line.trim().slice(0, -1).matchAll(/\|((?:\\.|[^\\|])*)/g), (match) => match[1]);
}

function mapTable(body) {
  const [header, , ...rows] = body.split("\n")
    .filter((line) => line.trimStart().startsWith("|"))
    .map((line) => mapCells(line).map((cell) => cell.trim()));
  const doc = header.indexOf("Document");
  const kind = header.indexOf("Kind");
  assert.ok(doc >= 0 && kind >= 0, "Missing Document or Kind column");
  return { doc, kind, rows };
}

function references(body) {
  body = body.replace(/(?<!`)(`+)(?!`).*?(?<!`)\1(?!`)/g, " ");
  for (const [slot, link] of Object.entries(coreLinks)) body = body.replaceAll(`{{${slot}}}`, link);
  return [...body.matchAll(/\{\{\w+\}\}|\[[^\]\n]*\]\(([^)]+)\)/g)]
    .map((match) => match[1]?.replace(/^\.\//, "") ?? match[0]);
}

function mapKinds(cell) {
  return cell.replaceAll("`", "").split(/[,/]|\bor\b|\band\b/).map((v) => v.trim()).filter(Boolean);
}

function concreteKind(cell) {
  const role = cell.replace(/^`([^`]+)`$/, "$1");
  assert.ok(Object.values(productFiles).some(([, kind]) => kind === role), `Expected one concrete kind: ${cell}`);
  return role;
}

test("the document map offers the core and adaptive kinds and covers the reading links", () => {
  const { doc, kind, rows } = mapTable(section("index", "Document Map"));
  const core = [];
  const adaptive = new Set();
  const documents = new Set();
  for (const row of rows) {
    const refs = references(row[doc]);
    assert.ok(refs.length, `Missing document in ${row[doc]}`);
    const kinds = mapKinds(row[kind]);
    const coreRow = kinds.length === 1 && kinds[0] === "core";
    for (const ref of refs) {
      if (!ref.startsWith("{{")) {
        if (coreRow) assert.equal(productFiles[ref]?.[1], "core", `Unexpected core document: ${ref}`);
        else {
          const role = concreteKind(row[kind]);
          const fixtureKind = productFiles[ref]?.[1];
          if (fixtureKind) assert.equal(role, fixtureKind, `Expected ${fixtureKind} for ${ref}`);
          const number = Number(ref.slice(0, 2));
          assert.match(ref, /^(?:\d{2}-[a-z0-9][a-z0-9-]*\/)?\d{2}-[a-z0-9][a-z0-9-]*\.md$/);
          assert.ok(number >= 5 && number <= 97, `Unexpected adaptive document number: ${ref}`);
        }
      }
      documents.add(ref);
    }
    if (coreRow) core.push(...refs);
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
  // Only the index may be omitted. Unbound roles require review when both handles are opaque.
  if (omitted.length && (core.includes("00-index.md") || !omitted[0].startsWith("{{"))) {
    assert.equal(omitted[0], "00-index.md", `Missing core reading link: ${omitted[0]}`);
  }
});

for (const template of ["index", "overview"]) {
  test(`${template} source anchors resolve in the target repository`, (t) => {
    const root = mkdtempSync(path.join(os.tmpdir(), "prd-sources-"));
    t.after(() => rmSync(root, { recursive: true, force: true }));
    const source = "sensor.go";
    writeFileSync(path.join(root, source), "package sensor\n");
    let found = false;
    for (const line of section(template, "Source Anchors").split("\n")) {
      const item = line.trim().replace(/^(?:[-*+]|\d+[.)])\s+/, "");
      const [prefix] = item.split(/(?<=`)\s+[-–—]\s+/, 1);
      const inlineCode = /`([^`]+)`/g;
      const citations = prefix.match(inlineCode) ?? [];
      // A lone literal followed by a dash needs review of the annotation's meaning.
      const explicitCitations = (prefix === item || citations.length > 1)
        && /^[\s,;]*$/.test(prefix.replace(inlineCode, ""));
      for (const match of item.matchAll(inlineCode)) {
        const value = match[1];
        const rendered = value.replace(/\{\{\w+\}\}/g, source);
        const anchor = rendered.replace(/:\d+$/, "");
        const target = path.resolve(root, anchor);
        const inside = !path.isAbsolute(anchor) && target.startsWith(root + path.sep);
        const exists = inside && statSync(target, { throwIfNoEntry: false })?.isFile();
        if ((explicitCitations && match.index < prefix.length) || rendered !== value) {
          assert.ok(exists, `Missing source: ${anchor}`);
        }
        if (exists) found = true;
      }
    }
    assert.ok(found, "Missing source anchor example");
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
  let map = section("index", "Document Map");
  for (const [slot, value] of Object.entries(coreLinks)) map = map.replaceAll(`{{${slot}}}`, value);
  for (const [file, [, role]] of Object.entries(productFiles)) {
    if (role !== "core") map = map.replaceAll(`{{${role.toUpperCase()}_LINK}}`, link(file));
  }
  const { doc, kind, rows } = mapTable(map);
  const coreRefs = rows.filter((row) => mapKinds(row[kind]).includes("core")).flatMap((row) => references(row[doc]));
  const missingCore = files.filter((file) => productFiles[file][1] === "core" && !coreRefs.includes(file));
  const adaptiveSlot = "{{ADAPTIVE_DOC_LINKS}}";
  const aliases = [...new Set(coreRefs.filter((ref) => ref !== adaptiveSlot && /^\{\{\w+\}\}$/.test(ref)))].sort();
  assert.equal(aliases.length, missingCore.length, "Unbound core document slots");
  // Assign distinct fixture links to opaque handles for coverage; their meaning still requires review.
  aliases.forEach((slot, i) => { map = map.replaceAll(slot, link(missingCore[i])); });
  map = map.split("\n").flatMap((line) => {
    if (!line.trimStart().startsWith("|")) return line;
    const cells = mapCells(line);
    if (!cells[doc]?.includes(adaptiveSlot)) return line;
    const roles = mapKinds(cells[kind]);
    assert.ok(roles.length, "Missing adaptive kind");
    return roles.map((role) => {
      const file = files.find((file) => productFiles[file][1] === role);
      assert.ok(file && role !== "core", `Unbound adaptive kind: ${role}`);
      const rendered = [...cells];
      rendered[doc] = cells[doc].replaceAll(adaptiveSlot, link(file));
      rendered[kind] = ` ${role} `;
      return `|${rendered.join("|")}|`;
    });
  }).join("\n");
  assert.doesNotMatch(map, /\{\{\w+_LINKS?\}\}/, "Unbound link slot in Document Map");
  const coverage = new Set();
  for (const row of mapTable(map).rows) {
    assert.doesNotMatch(row[doc], /\{\{|\}\}/, `Unbound document: ${row[doc]}`);
    const role = concreteKind(row[kind]);
    for (const file of references(row[doc])) {
      if (productFiles[file]) {
        assert.equal(role, productFiles[file][1], `Wrong rendered kind for ${file}`);
        coverage.add(file);
      }
    }
  }
  assert.deepEqual(coverage, new Set(files), "Missing rendered fixture documents");
  // The fixture author supplies section contents. The installed template supplies each file's section structure.
  const contents = {
    "## Document Map": map,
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
  const product = check("prd", 0);
  assert.equal(product.status, "passed");
  assert.equal(product.prdFilesScanned, files.length);

  const index = "docs/prd/00-index.md";
  const body = readFileSync(path.join(root, index), "utf8");
  // Decomposition also checks file existence; only fixture documents were written above.
  const fixtureMap = map.split("\n").filter((line) => !line.trimStart().startsWith("|")
    || references(mapCells(line)[doc]).every((file) => coverage.has(file))).join("\n");
  write(index, body.replace(map, () => fixtureMap));
  assert.equal(check("decomposition", 0).status, "passed");

  const editorial = "docs/prd/08-revise-calibration.md";
  copyFileSync(path.join(root, plan), path.join(root, editorial));
  const editorialRow = Array(rows[0].length).fill("");
  editorialRow[doc] = link(path.basename(editorial));
  editorialRow[kind] = "revision";
  const editorialMap = map.replace(/^([ \t]*\|[ :|\t-]+\|[ \t]*)$/m, `$1\n| ${editorialRow.join(" | ")} |`);
  write(index, body.replace(map, () => editorialMap));
  const { diagnostics } = check("prd", 1);
  assert.ok(diagnostics.some((d) => d.code === "PRD-AUTH-001" && d.path === editorial));
  assert.ok(diagnostics.some((d) => d.code === "PRD-AUTH-003" && d.path === index));
  assert.ok(diagnostics.some((d) => d.code === "PRD-AUTH-005" && d.path === index));
});
