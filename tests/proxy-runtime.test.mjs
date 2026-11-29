import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const source = await readFile(new URL("../scripts/translate-preserved-pdf-cli.mjs", import.meta.url), "utf8");
const section = source.slice(source.indexOf("const proxyBypass ="), source.indexOf("async function verifyPythonRuntime"));
function environment(input) {
  return vm.runInNewContext(`${section}; env`, {
    process: { env: input, platform: "win32" }, home: "temporary", codexHome: "codex",
  });
}
test("PDF runtime does not invent a proxy on a clean computer", () => {
  const env = environment({});
  for (const key of ["HTTP_PROXY", "HTTPS_PROXY", "ALL_PROXY"]) assert.equal(env[key], undefined);
  assert.equal(env.NO_PROXY, "127.0.0.1,localhost");
});
test("PDF runtime preserves custom proxies and both bypass lists", () => {
  const env = environment({ HTTPS_PROXY: "http://127.0.0.1:7890", NO_PROXY: "api.example.com", no_proxy: "other.example.com" });
  assert.equal(env.HTTPS_PROXY, "http://127.0.0.1:7890");
  assert.equal(env.NO_PROXY, "api.example.com,other.example.com,127.0.0.1,localhost");
  assert.equal(env.no_proxy, env.NO_PROXY);
});
test("existing moved launcher is backed up and migrated only once", async () => {
  const main = await readFile(new URL("../src/main.js", import.meta.url), "utf8");
  const code = main.slice(main.indexOf("  async function migrateLegacyProxyDefaults"), main.indexOf("  async function runPreservedPdfLauncher"));
  const original = `const platformProxyDefaults = process.platform === "win32" ? {
    HTTP_PROXY: process.env.HTTP_PROXY || "http://127.0.0.1:7897",
    HTTPS_PROXY: process.env.HTTPS_PROXY || "http://127.0.0.1:7897",
    ALL_PROXY: process.env.ALL_PROXY || "http://127.0.0.1:7897",
  } : {};
  const env = { ...process.env, ...platformProxyDefaults, NO_PROXY: "127.0.0.1,localhost", };`;
  const files = new Map([["launcher", original]]);
  let writes = 0;
  const migrate = vm.runInNewContext(`${code}; migrateLegacyProxyDefaults`, { IOUtils: {
    readUTF8: async (p) => files.get(p), exists: async (p) => files.has(p),
    writeUTF8: async (p, s) => { writes++; files.set(p, s); },
  }});
  await migrate("launcher");
  assert.equal(files.get("launcher.before-proxy-fix.bak"), original);
  const updated = files.get("launcher");
  assert.ok(!updated.includes("7897"));
  const env = vm.runInNewContext(`${updated}; env`, { process: { platform: "win32", env: { NO_PROXY: "api.example.com" } } });
  assert.equal(env.HTTPS_PROXY, undefined);
  assert.ok(env.NO_PROXY.includes("api.example.com"));
  await migrate("launcher");
  assert.equal(writes, 2);
});
