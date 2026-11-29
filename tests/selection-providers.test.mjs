import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import providers from "../src/selection-providers.js";

test("all requested provider entries are explicit about free access and required configuration", () => {
  assert.deepEqual(providers.CATALOG.map(entry => entry.label), ["必应", "CNKI", "DeepLX", "Google", "Google(API)", "海词", "火山网页翻译", "金山词霸", "MyMemory", "腾讯TransMart", "有道"]);
  assert.equal(providers.CATALOG.filter(entry => entry.free).length, 6);
  assert.equal(providers.CATALOG.find(entry => entry.id === "google-api").mode, "key");
  assert.equal(providers.CATALOG.find(entry => entry.id === "deeplx").mode, "endpoint");
});

test("free default is Bing, including one-time migration, and the provider module is bundled", async () => {
  const [prefs, main, bootstrap, build] = await Promise.all(["../addon/prefs.js", "../src/main.js", "../addon/bootstrap.js", "../scripts/build.mjs"].map(path => readFile(new URL(path, import.meta.url), "utf8")));
  assert.match(prefs, /selectionTranslationService", "bing"/);
  assert.match(main, /selectionFreeDefaultInitialized[\s\S]*setPref\("selectionTranslationService", "bing"\)/);
  assert.match(bootstrap, /content\/scripts\/selection-providers.js/);
  assert.match(build, /"selection-providers.js"/);
});

test("Bing uses its public browser endpoint and string-array protocol without keys", async () => {
  let sent;
  const result = await providers.translate("bing", "Hello", { request: async (method, url, options) => {
    sent = { method, url, options }; return { response: [{ translations: [{ text: "你好" }] }] };
  } });
  assert.equal(result.text, "你好"); assert.equal(sent.method, "POST");
  assert.deepEqual(JSON.parse(sent.options.body), ["Hello"]);
  assert.equal(new URL(sent.url).searchParams.get("to"), "zh-Hans");
  assert.equal(sent.options.headers.Authorization, undefined);
});

test("MyMemory splits at UTF-8 byte boundaries without dropping spaces, emoji or CJK", async () => {
  const text = "你好 😀. Mixed English and 中文。\n".repeat(30);
  const parts = providers.splitMyMemory(text);
  assert.equal(parts.join(""), text);
  assert.ok(parts.every(part => Buffer.byteLength(part, "utf8") <= 480));
  const seen = [];
  const result = await providers.translate("mymemory", text, { request: async (_method, url) => {
    seen.push(new URL(url).searchParams.get("q")); return { response: { responseStatus: 200, responseData: { translatedText: "译文" } } };
  } });
  assert.equal(seen.join(""), text); assert.equal(result.text, parts.map(() => "译文").join(" "));
});

test("MyMemory quota exhaustion stops further requests and never calls another provider", async () => {
  let calls = 0;
  await assert.rejects(providers.translate("mymemory", "A".repeat(1200), { request: async () => {
    calls++; return { response: { responseStatus: 429, quotaFinished: true, responseDetails: "daily quota" } };
  } }), /额度不足/);
  assert.equal(calls, 1);
});

test("all remaining native free adapters parse real response shapes", async () => {
  const cases = { google: [[ ["你好", "Hello"] ]], huoshanweb: { translation: "你好" }, transmart: { auto_translation: ["你好"] }, youdao: { translation: ["你好"] } };
  for (const [id, response] of Object.entries(cases)) {
    const result = await providers.translate(id, "Hello", { request: async (_method, _url, options) => {
      assert.ok(options.timeout <= 12000); if (id === "youdao") assert.equal(new URLSearchParams(options.body).get("q"), "Hello");
      return { response };
    } });
    assert.equal(result.text, "你好");
  }
});

test("missing credentials or compatible endpoints fail before any request", async () => {
  for (const id of ["google-api", "deeplx", "cnki", "haici", "iciba"]) {
    await assert.rejects(providers.translate(id, "Hello", { request: () => assert.fail("Must not send unconfigured requests") }), /填写|接通/);
  }
  assert.throws(() => providers.validateEndpoint("http://example.com/translate"), /HTTPS/);
  assert.equal(providers.validateEndpoint("http://127.0.0.1:1188/translate").hostname, "127.0.0.1");
});

test("DeepLX and Google Cloud use only explicitly entered credentials", async () => {
  let headers;
  const google = await providers.translate("google-api", "Hello", { config: { key: "test-only-key" }, request: async (_m, _u, options) => { headers = options.headers; return { response: { data: { translations: [{ translatedText: "你好" }] } } }; } });
  assert.equal(google.text, "你好"); assert.equal(headers["X-Goog-Api-Key"], "test-only-key");
  const deeplx = await providers.translate("deeplx", "你好", { chinese: true, config: { endpoint: "http://localhost:1188/translate" }, request: async (_m, _u, options) => { assert.equal(JSON.parse(options.body).target_lang, "EN"); return { response: { code: 200, data: "Hello" } }; } });
  assert.equal(deeplx.text, "Hello");
});
