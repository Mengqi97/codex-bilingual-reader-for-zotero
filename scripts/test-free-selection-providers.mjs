// Explicit network smoke test: fixed public text, free providers only, no keys.
import providers from "../src/selection-providers.js";

const request = async (method, url, options) => {
  const response = await fetch(url, { method, headers: options.headers, body: options.body, signal: AbortSignal.timeout(options.timeout) });
  if (!response.ok) { const error = new Error("HTTP " + response.status); error.status = response.status; throw error; }
  return { response: await response.json() };
};
for (const provider of providers.CATALOG.filter(entry => entry.free)) {
  const started = Date.now();
  try {
    const result = await providers.translate(provider.id, "This paper studies visual reasoning.", { request });
    console.log(JSON.stringify({ provider: provider.id, ok: true, milliseconds: Date.now() - started, result: result.text }));
  } catch (error) {
    console.log(JSON.stringify({ provider: provider.id, ok: false, milliseconds: Date.now() - started, error: error.message }));
  }
}
