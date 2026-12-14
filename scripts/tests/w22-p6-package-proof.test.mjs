import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import {
  P6_REQUIRED_PLATFORMS,
  comparePlatformEvidence,
  createCandidateRecord,
  createPlatformEvidence,
  proofInstallFlags,
  resolveNpmLaunch,
  verifyCandidateRecord,
} from "../lib/w22-p6-package-proof.mjs";

test("proof installs select the npm cache independently of the isolated prefix", () => {
  const root = path.join(os.tmpdir(), "proof install");
  const npmEnv = { npm_config_cache: "lower", NPM_CONFIG_CACHE: "upper" };
  const env = { ...npmEnv, MAKE_DOCS_PROOF_NPM_CACHE: "proof" };
  for (const [options, expected] of [
    [{ npmCache: "explicit cache", env }, path.resolve("explicit cache")],
    [{ env }, path.resolve("proof")],
    [{ env: { ...npmEnv, MAKE_DOCS_PROOF_NPM_CACHE: " " } }, path.resolve("lower")],
    [{ env: { ...npmEnv, npm_config_cache: "" } }, path.resolve("upper")],
    [{ env: {} }, path.join(root, ".npm-cache")],
    [{ npmCache: " ", env: { MAKE_DOCS_PROOF_NPM_CACHE: " ", npm_config_cache: " ", NPM_CONFIG_CACHE: " " } }, path.join(root, ".npm-cache")],
    [{ env: {}, fallbackCache: "w36-cache" }, "w36-cache"],
  ]) {
    assert.deepEqual(proofInstallFlags(root, options), [
      "--prefix", root, "--cache", expected,
      "--prefer-offline", "--ignore-scripts", "--no-audit", "--no-fund",
    ]);
  }
});

function fixture() {
  const root = mkdtempSync(path.join(os.tmpdir(), "make-docs-p6-proof-"));
  const tarballPath = path.join(root, "candidate.tgz");
  const packageJsonPath = path.join(root, "package.json");
  writeFileSync(tarballPath, "candidate bytes");
  writeFileSync(packageJsonPath, JSON.stringify({ name: "@brucewaynedecoy/make-docs", version: "2.0.0-rc" }));
  return { root, tarballPath, packageJsonPath };
}

test("P6 candidate identity binds source, package metadata, bytes, and size", () => {
  const value = fixture();
  try {
    const candidate = createCandidateRecord({ ...value, sourceRevision: "abc123" });
    assert.equal(candidate.sourceRevision, "abc123");
    assert.equal(candidate.package.filename, "candidate.tgz");
    assert.equal(candidate.package.sha256.length, 64);
    assert.equal(verifyCandidateRecord(candidate, value.tarballPath), candidate);
    writeFileSync(value.tarballPath, "changed bytes");
    assert.throws(() => verifyCandidateRecord(candidate, value.tarballPath), /digest mismatch/);
  } finally {
    rmSync(value.root, { recursive: true, force: true });
  }
});

test("P6 comparison requires one passing result for each real platform", () => {
  const value = fixture();
  try {
    const candidate = createCandidateRecord({ ...value, sourceRevision: "abc123" });
    const records = P6_REQUIRED_PLATFORMS.map((platform) => createPlatformEvidence({
      platform,
      status: "passed",
      candidate,
      packageInstalled: true,
      sourceMatrixPassed: true,
    }));
    const comparison = comparePlatformEvidence(records);
    assert.equal(comparison.status, "passed");
    assert.deepEqual(comparison.platforms.map((item) => item.platform), P6_REQUIRED_PLATFORMS);
    assert.throws(() => comparePlatformEvidence(records.slice(1)), /missing ubuntu-latest/);
    assert.throws(
      () => comparePlatformEvidence([...records, records[0]]),
      /repeats ubuntu-latest/,
    );
    const extractOnly = createPlatformEvidence({
      platform: P6_REQUIRED_PLATFORMS[0],
      status: "passed",
      candidate,
      sourceMatrixPassed: true,
    });
    assert.throws(
      () => comparePlatformEvidence([extractOnly, ...records.slice(1)]),
      /did not execute an isolated installed package/,
    );
    const driftedContract = structuredClone(records[0]);
    driftedContract.installedSmokeContract[0].publicState = "different";
    assert.throws(
      () => comparePlatformEvidence([driftedContract, ...records.slice(1)]),
      /did not produce the required installed public contract/,
    );
  } finally {
    rmSync(value.root, { recursive: true, force: true });
  }
});

test("P6 verification records source status and comparison alone certifies deferred reports", (t) => {
  const value = fixture();
  t.after(() => rmSync(value.root, { recursive: true, force: true }));
  const candidate = createCandidateRecord({ ...value, sourceRevision: "abc123" });
  const candidateFile = path.join(value.root, "candidate.json");
  writeFileSync(candidateFile, JSON.stringify(candidate));
  const preload = path.join(value.root, "offline.cjs");
  // Exercise the real CLI and evidence files without installing the fixture bytes.
  writeFileSync(preload, `
    const path = require("node:path");
    require("node:child_process").execFileSync = (file, args) => {
      if (file === "where.exe") return "";
      if (args.includes("install")) {
        const prefix = args[args.indexOf("--prefix") + 1];
        require("node:fs").mkdirSync(path.join(prefix, "node_modules", "${candidate.package.name}"), { recursive: true });
      } else require("node:assert/strict")(args.includes("--installed-package-root"));
    };
  `);
  const run = (...args) => spawnSync(process.execPath, [
    "--require", preload, path.resolve(import.meta.dirname, "../w22-p6-package-proof.mjs"), ...args,
  ], { encoding: "utf8" });
  const evidenceDir = path.join(value.root, "evidence");
  const read = (file) => JSON.parse(readFileSync(file, "utf8"));
  function verify(platform, sourceMatrix) {
    const file = path.join(evidenceDir, platform + ".json");
    const result = run("verify", "--candidate", candidateFile, "--tarball", value.tarballPath,
      "--platform", platform, "--output", file, "--source-matrix", sourceMatrix);
    assert.equal(result.status, sourceMatrix === "failed" ? 1 : 0, result.stderr);
    const report = read(file);
    assert.equal(report.sourceMatrix, sourceMatrix);
    assert.equal(report.checks.requiredSourceMatrix, sourceMatrix === "passed");
    assert.equal(report.checks.installedSmoke, sourceMatrix !== "failed");
    return report;
  }
  for (const platform of P6_REQUIRED_PLATFORMS) verify(platform, "deferred");
  const output = path.join(value.root, "comparison.json");
  const compare = (...args) => run("compare", "--evidence-dir", evidenceDir, "--output", output, ...args);
  for (const args of [[], ["--source-matrix", "failed"]]) {
    const result = compare(...args);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /source (safety )?matrix/);
  }
  const certified = compare("--source-matrix", "passed");
  assert.equal(certified.status, 0, certified.stderr);
  const comparison = read(output);
  assert.equal(comparison.sourceMatrix, "passed");
  assert.equal(comparison.checks.requiredSourceMatrix, true);
  assert(comparison.platforms.every(p => p.sourceMatrix === "deferred" && !p.checks.requiredSourceMatrix));
  const first = P6_REQUIRED_PLATFORMS[0];
  assert.equal(verify(first, "passed").status, "passed");
  assert.equal(verify(first, "failed").status, "failed");
  assert.match(compare("--source-matrix", "passed").stderr, /did not pass the required source/);
});

test("P6 certification cannot override failed, ambiguous or incomplete evidence", () => {
  const records = P6_REQUIRED_PLATFORMS.map(platform => createPlatformEvidence({
    platform, status: "passed", packageInstalled: true, sourceMatrix: "deferred",
  }));
  const certify = () => comparePlatformEvidence(records, { sourceMatrix: "passed" });
  for (const check of ["packageInstalled", "isolatedHome", "isolatedStore"]) {
    records[0].checks[check] = false;
    assert.throws(certify, /did not execute an isolated installed package/);
    records[0].checks[check] = true;
  }
  records[0].checks.requiredSourceMatrix = true;
  assert.throws(certify, /deferred source matrix/);
  records[0].checks.requiredSourceMatrix = false;
  records[0].sourceMatrix = "failed";
  assert.throws(certify, /did not pass the required source/);
  delete records[0].sourceMatrix;
  assert.throws(certify, /did not pass the required source/);
  for (const record of records) {
    delete record.sourceMatrix;
    record.checks.requiredSourceMatrix = true;
  }
  assert.equal(comparePlatformEvidence(records).status, "passed");
});

test("P6 npm launch keeps direct execution on non-Windows platforms", () => {
  assert.deepEqual(resolveNpmLaunch({ platform: "linux" }), { file: "npm", prefixArgs: [] });
});

test("P6 npm launch runs npm-cli.js through Node on Windows", () => {
  const execPath = String.raw`C:\node\node.exe`;
  const adjacentCli = String.raw`C:\node\node_modules\npm\bin\npm-cli.js`;
  assert.deepEqual(
    resolveNpmLaunch({
      platform: "win32",
      execPath,
      npmExecPath: null,
      npmCommandPaths: [],
      isFile: (candidate) => candidate === adjacentCli,
    }),
    { file: execPath, prefixArgs: [adjacentCli] },
  );

  const wrapper = String.raw`C:\Program Files\nodejs\npm.cmd`;
  const wrapperCli = String.raw`C:\Program Files\nodejs\node_modules\npm\bin\npm-cli.js`;
  assert.deepEqual(
    resolveNpmLaunch({
      platform: "win32",
      execPath: String.raw`D:\tools\node.exe`,
      npmExecPath: null,
      npmCommandPaths: [wrapper],
      isFile: (candidate) => candidate === wrapperCli,
    }),
    { file: String.raw`D:\tools\node.exe`, prefixArgs: [wrapperCli] },
  );
});

test("P6 npm launch fails closed when Windows npm-cli.js is absent", () => {
  assert.throws(
    () => resolveNpmLaunch({
      platform: "win32",
      execPath: String.raw`C:\node\node.exe`,
      npmExecPath: null,
      npmCommandPaths: [],
      isFile: () => false,
    }),
    /could not find npm-cli\.js/,
  );
});
