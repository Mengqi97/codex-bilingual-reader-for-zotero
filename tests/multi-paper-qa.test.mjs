import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { runInNewContext } from "node:vm";
import qa from "../src/paper-qa.js";

const main = await readFile(new URL("../src/main.js", import.meta.url), "utf8");
const papers = [1, 2].map(n => ({ id: `P${n}`, attachmentID: n * 10, attachment: { id: n * 10, parentID: n },
  index: { title: `Paper ${n}`, segments: [{ id: "s1", page: 2, source: `Method ${n} uses memory retrieval.` }] } }));

test("multi-paper retrieval balances evidence and bounds oversized paragraphs", () => {
  const huge = papers.map(paper => ({ ...paper, index: { ...paper.index, segments: [{ ...paper.index.segments[0], source: "x".repeat(100000), translation: "y".repeat(100000) }] } }));
  const blocks = qa.multiEvidence(huge, "比较方法");
  assert.equal(blocks.length, 2);
  assert.equal(blocks.reduce((sum, block) => sum + block.source.length, 0), 32000);
  assert.deepEqual(blocks.map(block => block.citation), ["[P1 p. 2]", "[P2 p. 2]"]);
  assert.ok(blocks.every(block => !("translation" in block)));
  assert.throws(() => qa.multiEvidence([], "query"), /至少/);
  const many = Array.from({ length: 25 }, (_, i) => ({ ...huge[0], id: `P${i + 1}`, attachmentID: i + 1 }));
  const manyBlocks = qa.multiEvidence(many, "query");
  assert.equal(new Set(manyBlocks.map(block => block.paperId)).size, 25);
  assert.ok(manyBlocks.reduce((sum, block) => sum + block.source.length, 0) <= 32000);
});

test("translated-PDF selections retain separate source labels instead of invented original pages", () => {
  const selected = [{ paperId: "P1", sourceAttachmentID: 12, text: "translated selection", position: { pageIndex: 7 } },
    { paperId: "P2", sourceAttachmentID: 20, text: "original selection", position: { pageIndex: 1 } }];
  const blocks = qa.multiEvidence(papers, "compare", selected);
  assert.ok(blocks.some(block => block.citation === "[P1 selection 1]"));
  assert.ok(blocks.some(block => block.citation === "[P2 p. 2]"));
  const refs = qa.extractMultiReferences("A[P1 p. 2] B[P2 p. 2] C[P1 selection 1] D[P2 selection 1] E[P9 p. 2] F[P1 p. 999]", papers, selected);
  assert.deepEqual(refs.map(ref => [ref.label, ref.attachmentID, ref.pageIndex]), [["[P1 p. 2]", 10, 1], ["[P2 p. 2]", 20, 1], ["[P1 selection 1]", 12, 7]]);
  const prompt = qa.buildMultiPrompt({ papers, question: "compare", evidence: blocks });
  assert.match(prompt, /Never use bare/); assert.match(prompt, /do not claim that a paper lacks/);
  assert.equal(JSON.parse(prompt.split("\n").at(-1)).papers.length, 2);
});

test("runtime retrieves only manual papers and treats other selected excerpts as selection-only sources", async () => {
  const calls = [];
  const items = [1, 2].map(id => ({ id, getField: () => `Paper ${id}` }));
  const sources = { 10: { id: 10, parentID: 1 }, 12: { id: 12, parentID: 1 }, 20: { id: 20, parentID: 2 }, 99: { id: 99, parentID: 9 } };
  const run = runInNewContext(main.slice(main.indexOf("  async function answerPapersQuestion("), main.indexOf("  async function readTasksFromDisk(")) + "\nanswerPapersQuestion", {
    normalizeTranslationItems: items => items,
    ensurePaperQAIndex: async item => papers[item.id - 1],
    paperQAReasoningEffort: () => "high", CodexPaperQA: qa,
    Zotero: { Items: { get: id => sources[id] } },
    findAttachment: source => source,
    runPaperQAModel: async (prompt, options) => { calls.push({ prompt, options }); return { text: "A[P1 p. 2] B[P2 p. 2] C[P1 selection 1]", usage: { total_tokens: 42 } }; },
    answerPaperQuestion: async () => ({ single: true }),
  });
  const result = await run(items, "比较两篇的方法", () => {}, [
    { sourceAttachmentID: 12, text: "selected", position: { pageIndex: 7 } },
    { sourceAttachmentID: 99, text: "unrelated", position: { pageIndex: 7 } },
  ]);
  assert.equal(result.papers.length, 3); assert.equal(result.selections.length, 2);
  assert.equal(result.papers[2].selectionOnly, true);
  assert.equal(result.references[1].attachmentID, 20); assert.equal(result.references[2].attachmentID, 12);
  assert.equal(calls[0].options.reasoningEffort, "high"); assert.ok(calls[0].prompt.includes("unrelated"));
  assert.equal((await run([items[0]], "single")).papers.length, 1);
  await assert.rejects(run([], "query"), /划选/);
});

test("failed indexing blocks the entire request instead of silently omitting a paper", async () => {
  let called = false;
  const run = runInNewContext(main.slice(main.indexOf("  async function answerPapersQuestion("), main.indexOf("  async function readTasksFromDisk(")) + "\nanswerPapersQuestion", {
    normalizeTranslationItems: items => items, paperQAReasoningEffort: () => "low",
    ensurePaperQAIndex: async item => { if (item.id === 2) throw new Error("PDF 未下载"); return papers[0]; },
    runPaperQAModel: async () => { called = true; },
  });
  await assert.rejects(run([{ id: 1 }, { id: 2 }], "compare"), /P2.*PDF 未下载/);
  assert.equal(called, false);
});

test("citation buttons open the correct paper, not the current reader", async () => {
  const opened = [];
  const nodes = [];
  const doc = { createTextNode: text => text, createElement: () => { const node = { style: {}, addEventListener(_name, fn) { this.click = fn; } }; nodes.push(node); return node; } };
  const append = runInNewContext(main.slice(main.indexOf("  function appendMultiPaperAnswer("), main.indexOf("  async function savePaperQAAsNote(")) + "\nappendMultiPaperAnswer", {
    Zotero: { Reader: { open: async (id, options) => opened.push({ id, options }) }, logError() {} },
  });
  const answer = "Same page, different papers [P1 p. 2] [P2 p. 2] [P9 p. 2]";
  append({ ownerDocument: doc, append() {} }, { answer, papers, references: qa.extractMultiReferences(answer, papers) });
  assert.equal(nodes.length, 2);
  nodes[1].click(); await new Promise(resolve => setImmediate(resolve));
  assert.equal(opened[0].id, 20); assert.equal(opened[0].options.pageIndex, 1);
});

test("multiselect exposes Q&A while translation tasks remain beside translation settings", () => {
  assert.match(main, /if \(active === "qa"\) renderPaperQAPane\(\{ body, item: selectedItems\[0\], items: selectedItems, doc \}\)/);
  assert.match(main, /actions\.append\(settings, createTranslationTasksButton\(doc\)\)/);
});

test("multi-paper notes use the chosen parent and retain the source legend", async () => {
  let saved;
  const attachments = { 10: { id: 10, parentID: 1 }, 20: { id: 20, parentID: 2 } };
  const save = runInNewContext(main.slice(main.indexOf("  async function savePaperQAAsNote("), main.indexOf("  const READER_SELECTION_EVENT")) + "\nsavePaperQAAsNote", {
    escapeNoteHTML: value => String(value).replaceAll("<", "&lt;"),
    Zotero: {
      Items: { get: id => ({ id, libraryID: 7 }) },
      Item: class { setNote(html) { this.html = html; } async saveTx() { saved = this; } },
    },
  });
  const result = { papers, question: "Compare", answer: "Methods differ [P2 p. 2]" };
  await save({}, result, attachments[20]);
  assert.equal(saved.parentID, 2); assert.equal(saved.libraryID, 7);
  assert.match(saved.html, /\[P1\] Paper 1/); assert.match(saved.html, /\[P2\] Paper 2/);
  await assert.rejects(save({}, result, { id: 99 }), /归属/);
});

test("Q&A scope can be adjusted; pending results survive pane remount and notes choose their destination", async () => {
  const nodes = [];
  const doc = { defaultView: {}, createTextNode: text => ({ textContent: text }),
    createElement(tag) {
      const node = { tag, ownerDocument: doc, style: {}, attrs: {}, events: {}, children: [], value: "", isConnected: true,
        append(...values) { this.children.push(...values.map(value => typeof value === "string" ? { textContent: value } : value)); if (tag === "select" && !this.value) this.value = this.children[0]?.value || ""; },
        replaceChildren(...values) { this.children = []; if (tag === "select") this.value = ""; this.append(...values); },
        addEventListener(name, fn) { this.events[name] = fn; }, setAttribute(name, value) { this.attrs[name] = value; },
        get lastChild() { return this.children.at(-1); }, get options() { return this.children; }, focus() {},
      };
      nodes.push(node); return node;
    },
  };
  const parents = [1, 2].map(id => ({ id, getField: () => `Paper ${id}` }));
  const attachments = [1, 2].map(id => ({ id: id * 10, parentID: id, getField: () => `PDF ${id}` }));
  const session = { paperIDs: [], disabledIDs: new Set(), question: "", result: null, busy: false, status: "" };
  const panels = new Map();
  let finish, requested, savedTarget;
  const globals = {
    paperQASession: session, normalizeTranslationItems: items => items,
    findAttachment: item => attachments.find(source => source.parentID === item?.id),
    Zotero: { Items: { get: id => [...parents, ...attachments].find(item => item.id === id) }, getMainWindow: () => ({ ZoteroPane: { getSelectedItems: () => parents } }), logError() {} },
    appendFeatureGuide() {}, questionContextsFor: () => [], questionSelections: new Map([[20, [{ text: "B selected excerpt", sourceAttachmentID: 20, pageIndex: 1, enabled: true }]]]), removeQuestionContext() {}, selectionPanels: panels,
    updateSelectionPanels() { for (const [node, fn] of panels) if (node.isConnected) fn(); },
    paperQAProviderLabel: () => "Test model", paperQAReasoningEffort: () => "low", getPref: (_key, fallback) => fallback, setPref() {},
    CodexAnnotationColorPicker: { create: () => ({ value: "#ffd400" }) },
    appendMultiPaperAnswer() {}, appendAnswerWithCitations() {}, formatTokenCount: value => String(value),
    answerPapersQuestion: async (items, question) => { requested = { items, question }; return new Promise(resolve => { finish = resolve; }); },
    savePaperQAAsNote: async (_item, _result, target) => { savedTarget = target.id; },
  };
  globals.addPaperQAScope = runInNewContext(main.slice(main.indexOf("  function addPaperQAScope("), main.indexOf("  function questionContextsFor(")) + "\naddPaperQAScope", globals);
  const render = runInNewContext(main.slice(main.indexOf("  function renderPaperQAPane("), main.indexOf("  function renderArticleConnections(")) + "\nrenderPaperQAPane", globals);
  const first = doc.createElement("div"); render({ body: first, item: parents[0], items: parents, doc });
  assert.deepEqual(Array.from(session.paperIDs), []);
  assert.ok(nodes.some(node => node.textContent === "B selected excerpt"), "Selection from an unadded paper must remain visible");
  nodes.find(node => node.textContent === "加入文献库所选论文").events.click();
  assert.deepEqual(Array.from(session.paperIDs), [1, 2]);
  const check = nodes.find(node => node.attrs["aria-label"]?.startsWith("参与检索论文："));
  check.checked = false; check.events.change(); assert.equal(session.disabledIDs.size, 1);
  check.checked = true; check.events.change(); assert.equal(session.disabledIDs.size, 0);
  const input = nodes.find(node => node.className === "cbr-chat-input"); input.value = "比较两篇论文"; input.events.input();
  nodes.find(node => node.className === "cbr-chat-send").events.click();
  assert.equal(requested.items.length, 2); assert.equal(session.busy, true);
  first.isConnected = false;
  const second = doc.createElement("div"); render({ body: second, item: parents[0], items: parents, doc });
  assert.equal(nodes.filter(node => node.className === "cbr-chat-input").at(-1).value, "比较两篇论文");
  finish({ papers, attachment: attachments[0], question: "比较两篇论文", answer: "Answer", evidence: [1, 2], pages: ["10:1", "20:1"], references: [], selections: [] });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(session.result.answer, "Answer"); assert.equal(session.busy, false);
  const target = nodes.filter(node => node.attrs["aria-label"] === "问答子笔记归属论文").at(-1);
  target.value = "20";
  nodes.filter(node => node.textContent === "保存为 Zotero 子笔记").at(-1).events.click();
  await new Promise(resolve => setImmediate(resolve)); assert.equal(savedTarget, 20);
});

test("selection-only questions do not build or search a full-paper index", async () => {
  const source = { id: 10, parentID: 1, getField: () => "PDF" };
  let indexed = 0, payload;
  const run = runInNewContext(main.slice(main.indexOf("  async function answerPapersQuestion("), main.indexOf("  async function readTasksFromDisk(")) + "\nanswerPapersQuestion", {
    normalizeTranslationItems: items => items, paperQAReasoningEffort: () => "low", CodexPaperQA: qa,
    ensurePaperQAIndex: async item => { indexed++; return papers[item.id - 1]; },
    Zotero: { Items: { get: id => id === 10 ? source : { getField: () => "Selected paper" } } }, findAttachment: () => source,
    runPaperQAModel: async prompt => { payload = JSON.parse(prompt.split("\n").at(-1)); return { text: "Based on this selection [P1 p. 3]" }; },
  });
  const result = await run([], "解释这一段", () => {}, [{ sourceAttachmentID: 10, text: "Only this excerpt", position: { pageIndex: 2 } }]);
  assert.equal(indexed, 0); assert.equal(result.papers[0].selectionOnly, true);
  assert.equal(payload.evidence.length, 1); assert.equal(payload.evidence[0].source, "Only this excerpt");
  assert.equal(result.references[0].attachmentID, 10); assert.equal(result.references[0].pageIndex, 2);
  const mixed = await run([{ id: 2 }], "比较", () => {}, [{ sourceAttachmentID: 10, text: "Only this excerpt", position: { pageIndex: 2 } }]);
  assert.equal(indexed, 1); assert.equal(mixed.papers[0].attachmentID, 20);
  assert.equal(mixed.papers[1].selectionOnly, true);
});

test("selection-only reading-page text cannot be promoted to an original-page citation", () => {
  const sources = [{ ...papers[0], selectionOnly: true, index: { title: "Paper", segments: [] } }];
  const selected = [{ paperId: "P1", sourceAttachmentID: 10, pageVerified: false, position: { pageIndex: 2 }, text: "HTML translated text" }];
  assert.equal(qa.multiEvidence(sources, "question", selected)[0].citation, "[P1 selection 1]");
  assert.equal(qa.extractMultiReferences("[P1 p. 3]", sources, selected).length, 0);
});
