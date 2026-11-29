import { cp, mkdir, rm } from "node:fs/promises";
import { resolve } from "node:path";
import { spawnSync } from "node:child_process";

const root = process.cwd();
const build = resolve(root, "build");
const staging = resolve(build, "codex-bilingual-reader");
await rm(build, { recursive: true, force: true });
await mkdir(resolve(staging, "content", "scripts"), { recursive: true });
await mkdir(resolve(staging, "content", "icons"), { recursive: true });
await mkdir(resolve(staging, "content", "runtime"), { recursive: true });
await cp(resolve(root, "addon", "manifest.json"), resolve(staging, "manifest.json"));
await cp(resolve(root, "addon", "bootstrap.js"), resolve(staging, "bootstrap.js"));
await cp(resolve(root, "addon", "prefs.js"), resolve(staging, "prefs.js"));
await cp(resolve(root, "addon", "content", "icons", "icon.svg"), resolve(staging, "content", "icons", "icon.svg"));
await cp(resolve(root, "addon", "content", "icons", "icon-16.svg"), resolve(staging, "content", "icons", "icon-16.svg"));
await cp(resolve(root, "addon", "content", "icons", "icon-20.svg"), resolve(staging, "content", "icons", "icon-20.svg"));
await cp(resolve(root, "addon", "locale"), resolve(staging, "locale"), { recursive: true });
await cp(resolve(root, "addon", "content", "preferences.xhtml"), resolve(staging, "content", "preferences.xhtml"));
await cp(resolve(root, "addon", "content", "prefsPane-init.js"), resolve(staging, "content", "prefsPane-init.js"));
await cp(resolve(root, "addon", "content", "task-center.xhtml"), resolve(staging, "content", "task-center.xhtml"));
await cp(resolve(root, "addon", "content", "task-center.js"), resolve(staging, "content", "task-center.js"));
for (const name of ["selection-qa.xhtml", "selection-qa.js", "dialog.css"]) {
  await cp(resolve(root, "addon", "content", name), resolve(staging, "content", name));
}
await cp(resolve(root, "addon", "content", "reading-history.xhtml"), resolve(staging, "content", "reading-history.xhtml"));
await cp(resolve(root, "addon", "content", "reading-history.js"), resolve(staging, "content", "reading-history.js"));
await cp(resolve(root, "src", "reading-history.js"), resolve(staging, "content", "scripts", "reading-history.js"));
await cp(resolve(root, "src", "pipeline.js"), resolve(staging, "content", "scripts", "pipeline.js"));
await cp(resolve(root, "src", "selection-providers.js"), resolve(staging, "content", "scripts", "selection-providers.js"));
await cp(resolve(root, "src", "annotation-color-picker.js"), resolve(staging, "content", "scripts", "annotation-color-picker.js"));
await cp(resolve(root, "src", "preserved-pdf-workflow.js"), resolve(staging, "content", "scripts", "preserved-pdf-workflow.js"));
await cp(resolve(root, "src", "task-metrics.js"), resolve(staging, "content", "scripts", "task-metrics.js"));
await cp(resolve(root, "src", "official-pricing.js"), resolve(staging, "content", "scripts", "official-pricing.js"));
await cp(resolve(root, "src", "paper-qa.js"), resolve(staging, "content", "scripts", "paper-qa.js"));
await cp(resolve(root, "src", "article-card.js"), resolve(staging, "content", "scripts", "article-card.js"));
await cp(resolve(root, "src", "main.js"), resolve(staging, "content", "scripts", "main.js"));
await cp(resolve(root, "src", "shared-settings.js"), resolve(staging, "content", "scripts", "shared-settings.js"));
const runtimeFiles = [
  "shared-library.mjs",
  "extract-source-text.py",
  "extract-reading-media.py",
  "shared-settings.ps1",
  "shared-settings-macos.py",
  "translate-preserved-pdf-cli.mjs",
  "prepare-pdf2zh-runtime.mjs",
  "codex-cli-translator.py",
  "codex-batch-broker.py",
  "compact-dual-pdf.py",
  "export-bilingual-artifacts.mjs",
  "render-pages-to-docx.py",
  "flatten-pdf-for-viewer.py",
  "verify-preserved-pdf.py",
  "install-preserved-pdf-runtime.ps1",
  "research-archive.mjs",
  "export-article-card-corpus.mjs",
];
for (const name of runtimeFiles) {
  await cp(resolve(root, "scripts", name), resolve(staging, "content", "runtime", name));
}
const xpi = resolve(build, "codex-bilingual-reader.xpi");
const python = process.platform === "win32" ? "python" : "python3";
const result = spawnSync(python, [resolve(root, "scripts", "create-xpi.py"), staging, xpi], { stdio: "inherit" });
if (result.status !== 0) process.exit(result.status ?? 1);
const runtimeZip = resolve(build, "codex-bilingual-runtime.zip");
const runtimeResult = spawnSync(python, [resolve(root, "scripts", "create-runtime-bundle.py"), root, runtimeZip, ...runtimeFiles], { stdio: "inherit" });
if (runtimeResult.status !== 0) process.exit(runtimeResult.status ?? 1);
console.log(`Built ${xpi}`);
console.log(`Built ${runtimeZip}`);
