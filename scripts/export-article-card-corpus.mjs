import { writeFile } from "node:fs/promises";
import { loadResearchCorpus } from "./research-archive.mjs";

const archiveDirectory = process.argv[2];
const outputPath = process.argv[3];
if (!archiveDirectory || !outputPath) throw new Error("Usage: node export-article-card-corpus.mjs <archive-directory> <output.json>");
const corpus = await loadResearchCorpus(archiveDirectory);
await writeFile(outputPath, `${JSON.stringify(corpus)}\n`, "utf8");
console.log(`CORPUS_JSON=${JSON.stringify({ outputPath, blockCount: corpus.blocks.length })}`);
