import { expect, it } from "vitest";
import { inspectCodex, editCodex } from "../src/harness-access/codex-mcp";
const rendered = `[mcp_servers.make_docs]\ncommand = "/bin/make-docs"\nargs = ["mcp"]\n[mcp_servers.make_docs.env]\nMAKE_DOCS_MCP_CONNECTION_ID = "id"\nMAKE_DOCS_MCP_CONNECTION_KEY = "key"`;
it("MD12-R10: equivalent quoting and spacing have equal semantic values", () => {
  expect(inspectCodex(rendered).value).toEqual(
    inspectCodex(rendered.replace('"/bin/make-docs"', "'/bin/make-docs'"))
      .value,
  );
});
it("MD12-R9/R12: updates preserve comments, unknown keys, and unrelated tables between markers", () => {
  const source = `# make-docs:begin\n${rendered}\nOTHER = "keep"\n[unrelated]\nvalue = 12\n# make-docs:end\n`;
  const next = editCodex(
    source,
    rendered.replace("/bin/make-docs", "/new/make-docs"),
  );
  expect(next).toBe(source.replace("/bin/make-docs", "/new/make-docs"));
});
it("MD12-R15/R33: duplicate definitions are malformed; hidden representations are unsupported", () => {
  expect(() => inspectCodex(`${rendered}\n[mcp_servers.make_docs]`)).toThrow(
    "malformed",
  );
  for (const source of [
    '[mcp_servers]\nmake_docs = { command = "x" }',
    '[[mcp_servers.make_docs]]\ncommand = "x"',
    '[mcp_servers]\nmake_docs.command = "x"',
  ])
    expect(() => inspectCodex(source)).toThrow("unsupported");
});
it.each(["07:32:00Z", "1979-05-27Z", "07:32:00+01:00"])("an invalid TOML date or time is malformed, as in Codex itself: %s", (value) => {
  // smol-toml 1.6.1 accepted these values. TOML does not allow them, and Codex does not start with such a file.
  const source = `bad = ${value}\n${rendered}\n`;
  for (const run of [() => inspectCodex(source), () => editCodex(source, rendered.replace("/bin/make-docs", "/new"))])
    expect(run).toThrow(expect.objectContaining({ state: "malformed", line: 1 }));
});
it.each(["07:32:00", "1979-05-27", "1979-05-27T07:32:00Z", "1979-05-27 07:32:00", "1979-05-27T00:32:00.999999-07:00", "9223372036854775807", "0xDEADBEEF", "inf"])("a valid TOML date, time, or number next to the entry stays as it is: %s", (value) => {
  const source = `good = ${value}\n${rendered}\n`;
  expect(inspectCodex(source).value).toEqual(inspectCodex(rendered).value);
  expect(editCodex(source, rendered.replace("/bin/make-docs", "/new"))).toBe(source.replace("/bin/make-docs", "/new"));
});
it("MD12-R10: inline env matches standard env", () => {
  const inline = rendered.replace(
    '[mcp_servers.make_docs.env]\nMAKE_DOCS_MCP_CONNECTION_ID = "id"\nMAKE_DOCS_MCP_CONNECTION_KEY = "key"',
    'env = { MAKE_DOCS_MCP_CONNECTION_ID = "id", MAKE_DOCS_MCP_CONNECTION_KEY = "key" }',
  );
  expect(inspectCodex(inline).value).toEqual(inspectCodex(rendered).value);
  expect(editCodex(inline, rendered.replace("/bin/make-docs", "/new"))).toBe(
    inline.replace("/bin/make-docs", "/new"),
  );
});
it("MD12-R25: a missing key can be restored without changing launch or extra settings", () => {
  const source = rendered.replace(
    'MAKE_DOCS_MCP_CONNECTION_KEY = "key"',
    'OTHER = "keep"\n',
  );
  const next = editCodex(source, rendered);
  expect(next).toContain('OTHER = "keep"');
  expect(inspectCodex(next).value).toEqual(inspectCodex(rendered).value);
});
it("unknown multiline strings, arrays, quoted headers, and embedded fake tables stay byte-for-byte", () => {
  const extra = `\n["unrelated#header"]\ntext = '''\n[mcp_servers.make_docs]\ncommand = "fake"\n'''\nvalues = [\n {nested = "keep"}, # comment\n]\n`;
  const source = extra + rendered + '\nextra = "keep"\n';
  expect(editCodex(source, rendered.replace("/bin/make-docs", "/new"))).toBe(
    source.replace("/bin/make-docs", "/new"),
  );
});
it("restores all missing fields and an absent env without adding duplicate headers", () => {
  for (const source of [
    "[mcp_servers.make_docs]\nunknown = 2\n",
    '[mcp_servers.make_docs]\nenv = { OTHER = "keep" }\n',
    '[mcp_servers.make_docs]\n[mcp_servers.make_docs.env]\nOTHER="keep"\n',
  ]) {
    const next = editCodex(source, rendered);
    expect(inspectCodex(next).value).toEqual(inspectCodex(rendered).value);
    expect(next.match(/\[mcp_servers.make_docs\]/g)).toHaveLength(1);
  }
});
it("MD12-R23: removes only owned statements from standard and inline env, retaining unknown bytes", () => {
  for (const source of [
    rendered + '\nOTHER = "keep"\n',
    rendered.replace(
      '[mcp_servers.make_docs.env]\nMAKE_DOCS_MCP_CONNECTION_ID = "id"\nMAKE_DOCS_MCP_CONNECTION_KEY = "key"',
      'env = { MAKE_DOCS_MCP_CONNECTION_ID = "id", OTHER = "keep", MAKE_DOCS_MCP_CONNECTION_KEY = "key" }',
    ),
  ]) {
    const next = editCodex(source, "[mcp_servers.make_docs]", true);
    expect(next).toContain('OTHER = "keep"');
    expect(next).not.toContain("MAKE_DOCS_MCP_CONNECTION");
    expect(next).not.toContain("command =");
  }
  expect(editCodex(rendered, "[mcp_servers.make_docs]", true).trim()).toBe("");
});
it("span byte offsets account for Unicode; owned literal strings may contain triple double quotes", () => {
  const source = "# café\n" + rendered;
  const span = inspectCodex(source).spans[0]!;
  expect(span.byteStart).toBeGreaterThan(span.start);
  const literal = rendered.replace('"/bin/make-docs"', `'has"""quotes'`);
  expect(inspectCodex(literal).exists).toBe(true);
});
it("refuses multiline owned strings with a line, without exposing source excerpts", () => {
  const source = rendered.replace('"/bin/make-docs"', '"""multi\nline"""');
  expect(() => inspectCodex(source)).toThrow("multiline string");
  const invalid = rendered + '\nMAKE_DOCS_MCP_CONNECTION_KEY="secret"\n';
  let error = "";
  try {
    inspectCodex(invalid);
  } catch (e) {
    error = String(e);
  }
  expect(error).not.toContain("secret");
});
it("quoted dotted keys in unrelated tables cannot masquerade as the Make Docs table", () => {
  const extra =
    '["mcp_servers.make_docs"]\ncommand="/bin/make-docs"\nargs=["mcp"]\n';
  const source = extra + rendered;
  const next = editCodex(source, rendered.replace("/bin/make-docs", "/new"));
  expect(next.startsWith(extra)).toBe(true);
});
it('valid but incompatible mcp_servers parents never receive an invalid insertion',()=>{
 for(const source of ['mcp_servers = "occupied"\n','mcp_servers = {}\n'])expect(()=>editCodex(source,rendered)).toThrow('parent mcp_servers');
 expect(inspectCodex(editCodex('[mcp_servers]\n',rendered)).exists).toBe(true);
});
it('whole-file validation preserves TOML 64-bit integers, nonfinite floats, and dates',()=>{
 const extra='limit=9223372036854775807\nnegative=-inf\nmissing=nan\nwhen=1979-05-27T07:32:00Z\n';const source=extra+rendered;
 expect(editCodex(source,rendered.replace('/bin/make-docs','/new'))).toBe(source.replace('/bin/make-docs','/new'));
});
it('refusal handoff reuses installed or package-runner invocation without exposing an executable path',async()=>{
 const {codexSetupInvocation}=await import('../src/harness-access/setup-invocation');
 for(const [path,expected] of [['/fixture/bin/index.js','make-docs'],['/fixture/_npx/id/node_modules/make-docs/index.js','npx "@brucewaynedecoy/make-docs@2.1.1"'],['/fixture/pnpm/store/id/make-docs/index.js','pnpm dlx "@brucewaynedecoy/make-docs@2.1.1"'],['/fixture/.bun/install/cache/id/make-docs/index.js','bunx "@brucewaynedecoy/make-docs@2.1.1"']])expect(codexSetupInvocation({path:path!,packageName:'@brucewaynedecoy/make-docs',packageVersion:'2.1.1'})).toBe(expected);
});
