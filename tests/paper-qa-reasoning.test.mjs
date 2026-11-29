import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { runInNewContext } from "node:vm";

const main = await readFile(new URL("../src/main.js", import.meta.url), "utf8");
const extract = (start, end, globals) => runInNewContext(main.slice(main.indexOf(start), main.indexOf(end)) + "\n" + start.match(/function (\w+)/)[1], globals);

test("Q&A reasoning is validated and independent from translation preferences", () => {
  let value;
  const effort = extract("  function paperQAReasoningEffort(", "  function paperQAProviderLabel(", {
    getPref: (key, fallback) => { assert.equal(key, "paperQAReasoningEffort"); return value ?? fallback; },
  });
  assert.equal(effort(), "low");
  for (value of ["none", "low", "medium", "high"]) assert.equal(effort(), value);
  value = "invalid";
  assert.equal(effort(), "low");
});

test("API reasoning explicitly disables thinking and leaves other consumers unchanged", () => {
  const prefs = { apiBaseURL: "https://api.openai.com/v1", apiReasoningEffort: "high" };
  const params = extract("  function apiReasoningParams(", "  async function runAPIPrompt(", { URL, getPref: key => prefs[key] });
  const result = effort => JSON.parse(JSON.stringify(params(effort)));
  assert.deepEqual(result(undefined), { reasoning_effort: "high" });
  for (const effort of ["none", "low", "medium", "high"]) assert.deepEqual(result(effort), { reasoning_effort: effort });
  prefs.apiBaseURL = "https://api.deepseek.com/v1";
  assert.deepEqual(result("none"), { thinking: { type: "disabled" } });
  assert.deepEqual(result("high"), { thinking: { type: "enabled" }, reasoning_effort: "high" });
  prefs.apiBaseURL = "https://api.deepseek.com.example.org/v1";
  assert.deepEqual(result("none"), { reasoning_effort: "none" });
});

test("Q&A dispatch forwards the chosen effort to every backend", async () => {
  let backend, received;
  const run = extract("  async function runPaperQAModel(", "  async function testConnection(", {
    getPref: () => backend,
    runAPIPrompt: async (_prompt, options) => { received = options; return { text: "answer" }; },
    runAppServerPrompt: async (_prompt, _instructions, options) => { received = options; return "answer"; },
    runCodexPrompt: async (_prompt, _dir, options) => { received = options; return "answer"; },
    PathUtils: { tempDir: "temp" },
  });
  for (backend of ["api", "app-server", "cli"]) {
    for (const reasoningEffort of ["none", "low", "medium", "high"]) {
      const options = { reasoningEffort };
      assert.equal((await run("question", options)).text, "answer");
      assert.equal(received, options);
    }
  }
  assert.match(main, /\}\), \{ reasoningEffort: paperQAReasoningEffort\(\) \}\)/);
  assert.equal((main.match(/cliArguments\.push\("-c", `model_reasoning_effort=/g) || []).length, 2);
  assert.match(main, /reasoningEffort === undefined \? appServerReasoningParams\(\) : \{ effort: reasoningEffort \}/);
});
