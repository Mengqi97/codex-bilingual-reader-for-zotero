import { createHash, randomUUID } from "node:crypto";
import { gunzipSync, gzipSync } from "node:zlib";
import { mkdir, readFile, rename, stat, writeFile } from "node:fs/promises";
import { basename, resolve } from "node:path";

export const ARCHIVE_SCHEMA_VERSION = 1;

function pathSegment(value, fallback) {
  const normalized = String(value || "").trim().replace(/[^a-zA-Z0-9._-]+/g, "_");
  return normalized || fallback;
}

function sha256(value) {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

function jsonLines(records) {
  return `${records.map((record) => JSON.stringify(record)).join("\n")}\n`;
}

async function writeGzipJSONL(filePath, records) {
  try {
    await stat(filePath);
    return false;
  } catch (error) {
    if (error?.code !== "ENOENT") throw error;
  }
  await writeFile(filePath, gzipSync(Buffer.from(jsonLines(records), "utf8")));
  return true;
}

async function writeJSONAtomic(filePath, value) {
  const temporary = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  await writeFile(temporary, `${JSON.stringify(value, null, 2)}\n`, "utf8");
  await rename(temporary, filePath);
}

function pageRecords(sourceText) {
  return String(sourceText || "").replace(/\r\n?/g, "\n").split("\f").map((text, pageIndex) => ({
    pageIndex,
    printedPageLabel: "",
    sourceText: text.trim(),
    translatedText: "",
    textQuality: "zotero-fulltext",
    charCount: text.trim().length,
  }));
}

function blockType(text, pageIndex, readingOrder) {
  const normalized = text.trim();
  if (pageIndex === 0 && readingOrder === 0 && normalized.length < 300) return "title";
  if (/^(abstract|摘要)\b/i.test(normalized)) return "abstract";
  if (/^(references|bibliography|参考文献)\b/i.test(normalized)) return "reference";
  if (normalized.length < 180 && /^(?:\d+(?:\.\d+)*\s+)?[A-Z][^.!?]{2,}$/.test(normalized)) return "heading";
  return "paragraph";
}

function blockRecords(pages) {
  const records = [];
  for (const page of pages) {
    const paragraphs = page.sourceText.split(/\n\s*\n/).map((text) => text.trim()).filter(Boolean);
    paragraphs.forEach((sourceText, readingOrder) => {
      records.push({
        blockId: `p${String(page.pageIndex + 1).padStart(4, "0")}-b${String(readingOrder + 1).padStart(4, "0")}`,
        pageIndex: page.pageIndex,
        readingOrder,
        type: blockType(sourceText, page.pageIndex, readingOrder),
        sectionPath: [],
        bbox: null,
        sourceText,
        translatedText: "",
        sourceHash: `sha256:${sha256(sourceText)}`,
        locationSource: "zotero-fulltext",
      });
    });
  }
  return records;
}

export function researchArchiveDirectory(root, metadata) {
  return resolve(
    root,
    "papers",
    pathSegment(metadata.libraryID, "library-unknown"),
    pathSegment(metadata.parentItemKey, "item-unknown"),
    pathSegment(metadata.sourceSha256, "pdf-unknown"),
  );
}

export async function readArchiveManifest(archiveDirectory) {
  try {
    return JSON.parse(await readFile(resolve(archiveDirectory, "manifest.json"), "utf8"));
  } catch (error) {
    if (error?.code === "ENOENT") return null;
    throw error;
  }
}

export async function initializeResearchArchive({ root, metadata, sourceText, now = new Date().toISOString() }) {
  if (!root) throw new Error("Research archive root is required");
  if (!metadata?.sourceSha256) throw new Error("Research archive source SHA-256 is required");
  const archiveDirectory = researchArchiveDirectory(root, metadata);
  for (const child of ["source", "translation", "engine", "cards"]) {
    await mkdir(resolve(archiveDirectory, child), { recursive: true });
  }
  const pages = pageRecords(sourceText);
  const blocks = blockRecords(pages);
  await writeGzipJSONL(resolve(archiveDirectory, "source", "pages.jsonl.gz"), pages);
  await writeGzipJSONL(resolve(archiveDirectory, "source", "blocks.jsonl.gz"), blocks);
  await writeGzipJSONL(resolve(archiveDirectory, "translation", "units.jsonl.gz"), []);
  await writeGzipJSONL(resolve(archiveDirectory, "translation", "links.jsonl.gz"), []);
  await writeJSONAtomic(resolve(archiveDirectory, "source", "corpus-summary.json"), {
    schemaVersion: ARCHIVE_SCHEMA_VERSION,
    pageCount: pages.length,
    blockCount: blocks.length,
    sourceCharacterCount: pages.reduce((sum, page) => sum + page.charCount, 0),
    locationSource: "zotero-fulltext",
    generatedAt: now,
  });
  const previous = await readArchiveManifest(archiveDirectory);
  const archiveId = previous?.archiveId || `RA-${randomUUID()}`;
  const manifest = {
    schemaVersion: ARCHIVE_SCHEMA_VERSION,
    archiveId,
    zotero: {
      libraryID: Number(metadata.libraryID) || 0,
      parentItemKey: String(metadata.parentItemKey || ""),
      attachmentKey: String(metadata.attachmentKey || ""),
    },
    metadataSnapshot: metadata.metadataSnapshot || {},
    source: {
      sha256: String(metadata.sourceSha256),
      fileName: basename(String(metadata.sourcePath || "")),
      fileSize: Number(metadata.fileSize) || 0,
      pageCount: pages.length,
    },
    pipeline: {
      pluginVersion: String(metadata.pluginVersion || ""),
      engine: String(metadata.engine || "pdf2zh-next"),
      engineVersion: String(metadata.engineVersion || "unknown"),
      provider: String(metadata.provider || ""),
      model: String(metadata.model || ""),
      translationPromptVersion: String(metadata.translationPromptVersion || ""),
      createdAt: previous?.pipeline?.createdAt || now,
      updatedAt: now,
    },
    status: {
      translation: "partial",
      corpus: "partial",
      articleCard: previous?.status?.articleCard || "not-generated",
    },
  };
  await writeJSONAtomic(resolve(archiveDirectory, "manifest.json"), manifest);
  await mkdir(root, { recursive: true });
  const archiveIndexPath = resolve(root, "archive.json");
  let archiveIndex = { schemaVersion: ARCHIVE_SCHEMA_VERSION, archiveUUID: `ARCHIVE-${randomUUID()}`, updatedAt: now };
  try { archiveIndex = JSON.parse(await readFile(archiveIndexPath, "utf8")); } catch (error) { if (error?.code !== "ENOENT") throw error; }
  archiveIndex.updatedAt = now;
  await writeJSONAtomic(archiveIndexPath, archiveIndex);
  return {
    archiveDirectory,
    archiveId,
    documentVersionId: `${metadata.parentItemKey}:${metadata.sourceSha256}`,
    unitsPath: resolve(archiveDirectory, "translation", "units.jsonl.gz"),
    linksPath: resolve(archiveDirectory, "translation", "links.jsonl.gz"),
    manifest,
  };
}

export async function finalizeResearchArchive(archiveDirectory, status, updates = {}) {
  const manifest = await readArchiveManifest(archiveDirectory);
  if (!manifest) throw new Error("Research archive manifest does not exist");
  manifest.status = {
    ...manifest.status,
    translation: status === "completed" ? "completed" : "partial",
    corpus: status === "completed" ? "ready" : "partial",
  };
  manifest.pipeline = { ...manifest.pipeline, updatedAt: new Date().toISOString() };
  Object.assign(manifest, updates);
  await writeJSONAtomic(resolve(archiveDirectory, "manifest.json"), manifest);
  return manifest;
}

async function readGzipJSONL(filePath) {
  const content = gunzipSync(await readFile(filePath)).toString("utf8");
  return content.split(/\r?\n/).filter(Boolean).map((row) => JSON.parse(row));
}

export async function loadResearchCorpus(archiveDirectory, { maxCharacters = 90000 } = {}) {
  const manifest = await readArchiveManifest(archiveDirectory);
  if (!manifest) throw new Error("Research archive manifest does not exist");
  const blocks = await readGzipJSONL(resolve(archiveDirectory, "source", "blocks.jsonl.gz"));
  const units = await readGzipJSONL(resolve(archiveDirectory, "translation", "units.jsonl.gz"));
  const translations = new Map();
  for (const unit of units) {
    if (unit.status === "completed" && unit.sourceHash && unit.translation) translations.set(unit.sourceHash, unit.translation);
  }
  const enriched = blocks.map((block) => ({
    ...block,
    translatedText: block.translatedText || translations.get(block.sourceHash) || "",
  }));
  const special = enriched.filter((block) => ["title", "abstract", "heading"].includes(block.type));
  const candidates = [...special, ...enriched.filter((block) => !special.includes(block))];
  const selected = [];
  const seen = new Set();
  let characters = 0;
  for (const block of candidates) {
    if (seen.has(block.blockId)) continue;
    const size = String(block.sourceText || "").length + String(block.translatedText || "").length;
    if (selected.length && characters + size > maxCharacters) continue;
    seen.add(block.blockId);
    selected.push(block);
    characters += size;
    if (characters >= maxCharacters) break;
  }
  selected.sort((left, right) => left.pageIndex - right.pageIndex || left.readingOrder - right.readingOrder);
  return {
    schemaVersion: ARCHIVE_SCHEMA_VERSION,
    archiveDirectory,
    manifest,
    complete: manifest.status?.corpus === "ready",
    totalBlockCount: blocks.length,
    selectedCharacterCount: characters,
    blocks: selected,
  };
}
