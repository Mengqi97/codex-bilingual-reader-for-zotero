# Durable Research Archive

Codex Bilingual Reader stores reusable paper corpora outside the add-on profile and translation task history:

```text
<Zotero data directory>/zotero-research-archive/
├── archive.json
└── papers/<libraryID>/<parentItemKey>/<pdf-sha256>/
    ├── manifest.json
    ├── source/
    │   ├── pages.jsonl.gz
    │   ├── blocks.jsonl.gz
    │   └── corpus-summary.json
    ├── translation/
    │   ├── units.jsonl.gz
    │   └── links.jsonl.gz
    ├── engine/
    └── cards/
        ├── card-v1.generated.json
        ├── card-v1.generated.md
        ├── card-v1.graph.json
        ├── card-v1.user.json
        └── card-v1.meta.json
```

The directory name is deliberately independent of the plugin ID. Updating,
renaming, disabling, or uninstalling the add-on does not delete it.

## Current schema (version 1)

- `pages.jsonl.gz` is a page snapshot built from Zotero full text before the
  layout translation starts.
- `blocks.jsonl.gz` contains stable plugin-owned block records. Version 1 uses
  Zotero paragraph boundaries and records `locationSource: zotero-fulltext`;
  unavailable coordinates are `null` rather than fabricated.
- `units.jsonl.gz` records every translation occurrence with a unique
  `unitId`, source text, translation, source hash, occurrence number, provider,
  model, prompt version, timestamps, and cache status.
- `links.jsonl.gz` separates translation units from document positions. Until
  BabelDOC document-IL export is available, links use an empty `blockIds` array
  and `mappingQuality: unknown`.
- `manifest.json` starts as `partial`. It changes to `ready/completed` only
  after the bilingual-PDF pipeline succeeds. A failed or cancelled task leaves
  the partial corpus in place.

The API key, Codex credentials, prompts containing unrelated user data, and
temporary model responses are never written to the archive metadata.

## Versioning and recovery

The PDF SHA-256 is a directory component. Replacing a PDF creates a new
document-version directory and never overwrites the previous corpus. Source
page and block gzip files are write-once for that version. The ordinary
translation checkpoint remains separate and continues to serve task resume.

## Article cards and knowledge graphs

The article-card generator prefers this archive; without a translation archive,
it can use the original PDF's local text index. It uses English blocks as factual evidence and translated text only as a reading
aid. Every retained domain, question, method, finding, and limitation cites a
valid archived `blockId`; unknown IDs returned by a model are discarded.

The graph is stored as reconstructable JSON rather than a screenshot. Version
2 represents the hierarchy `paper → research domain → research question →
solution method`. Zotero displays question-focused HTML connections alongside
structured text, and evidence buttons open the cited original PDF page. This
is a within-paper graph, not automatic cross-paper graph synthesis.

`card-v1.generated.*` and `card-v1.graph.json` may be regenerated. The plugin
creates `card-v1.user.json` once and never overwrites it. Each generation also
creates a new Zotero child note so an older note with manual edits is preserved.

## Planned layers

Opt-in reading activity currently lives in `reading-history-v1.json`, with a
heatmap, daily logs and JSON backup/import. See [reading history](READING_HISTORY.md).
The append-only events/SQLite layer below is separate and not yet implemented.

The following require separate schema and UI work and are not represented as
completed features yet:

1. BabelDOC document-IL export with bounding boxes and exact block links.
2. Append-only reading events plus a rebuildable SQLite query index.
3. Daily, weekly, and monthly reports and retention-managed backups.
