import test from "node:test";
import assert from "node:assert/strict";
import picker from "../src/annotation-color-picker.js";
import { readFile } from "node:fs/promises";
import { runInNewContext } from "node:vm";

function fakeDocument() {
  const listeners = new Map();
  const add = (name, fn) => listeners.set(name, fn);
  const remove = (name, fn) => { if (listeners.get(name) === fn) listeners.delete(name); };
  let disconnected = false;
  const nodes = [];
  const doc = {
    listeners, nodes, documentElement: {},
    addEventListener: add, removeEventListener: remove,
    defaultView: {
      innerWidth: 500, innerHeight: 700,
      addEventListener: add, removeEventListener: remove,
      MutationObserver: class { constructor(fn) { doc.mutation = fn; } observe() {} disconnect() { disconnected = true; } },
    },
    createElement(tag) {
      const node = {
        tag, style: {}, dataset: {}, attrs: {}, children: [], events: {}, isConnected: true,
        setAttribute(name, value) { this.attrs[name] = value; },
        removeAttribute(name) { delete this.attrs[name]; },
        append(...children) { this.children.push(...children); },
        addEventListener(name, fn) { this.events[name] = fn; },
        contains(target) { return target === this || this.children.some(child => typeof child === "object" && child.contains(target)); },
        focus() { doc.activeElement = this; },
        getBoundingClientRect() { return tag === "button" ? { left: 440, top: 650, bottom: 680 } : { width: 272, height: 250 }; },
      };
      nodes.push(node); return node;
    },
    disconnected: () => disconnected,
  };
  return doc;
}

test("palette stays near its trigger and flips above at the bottom edge", () => {
  assert.deepEqual(picker.position({ left: 30, top: 50, bottom: 80 }, { width: 272, height: 250 }, { width: 500, height: 700 }), { left: 30, top: 88 });
  assert.deepEqual(picker.position({ left: 440, top: 650, bottom: 680 }, { width: 272, height: 250 }, { width: 500, height: 700 }), { left: 220, top: 392 });
  const small = picker.position({ left: -5, top: 1, bottom: 20 }, { width: 150, height: 100 }, { width: 180, height: 130 });
  assert.ok(small.left >= 8 && small.top >= 8);
});

test("preset choice updates the value without saving an annotation and cleans listeners", () => {
  const doc = fakeDocument(), changes = [];
  const wrapper = picker.create(doc, "invalid", value => changes.push(value));
  const [trigger, panel] = wrapper.children;
  assert.equal(wrapper.value, "#ffd400"); assert.equal(panel.hidden, true);
  trigger.events.click();
  assert.equal(panel.hidden, false); assert.equal(trigger.attrs["aria-expanded"], "true");
  assert.equal(panel.style.left, "220px"); assert.equal(panel.style.top, "392px");
  doc.nodes.find(n => n.attrs["aria-label"] === "蓝色").events.click();
  assert.equal(wrapper.value, "#2ea8e5"); assert.deepEqual(changes, ["#2ea8e5"]);
  assert.equal(panel.hidden, true); assert.equal(doc.listeners.size, 0); assert.equal(doc.disconnected(), true);
  assert.equal(doc.activeElement, trigger);
  assert.ok(doc.nodes.every(n => n.type !== "color"));
});

test("custom HEX is validated and Escape/outside click dismiss the palette", () => {
  const doc = fakeDocument(), changes = [];
  const wrapper = picker.create(doc, "#ff6666", value => changes.push(value));
  const [trigger, panel] = wrapper.children;
  trigger.events.click();
  const custom = doc.nodes.find(n => n.type === "text");
  const apply = doc.nodes.find(n => n.textContent === "应用");
  custom.value = "red"; apply.events.click();
  assert.equal(custom.attrs["aria-invalid"], "true"); assert.equal(panel.hidden, false); assert.deepEqual(changes, []);
  custom.value = "#12AB34"; apply.events.click();
  assert.equal(wrapper.value, "#12ab34"); assert.deepEqual(changes, ["#12ab34"]);
  trigger.events.click();
  doc.listeners.get("keydown")({ key: "Escape", preventDefault() {}, stopPropagation() {} });
  assert.equal(panel.hidden, true);
  trigger.events.click();
  doc.listeners.get("pointerdown")({ target: {} });
  assert.equal(panel.hidden, true); assert.equal(doc.listeners.size, 0);
  trigger.events.click(); wrapper.isConnected = false; doc.mutation();
  assert.equal(panel.hidden, true); assert.equal(doc.listeners.size, 0);
});

test("Q&A annotations preserve custom color and reject invalid color before writing", async () => {
  const main = await readFile(new URL("../src/main.js", import.meta.url), "utf8");
  const writes = [];
  const save = runInNewContext(main.slice(main.indexOf("  async function saveSelectionTranslationAnnotation("), main.indexOf("  function renderPaperQAPane(")) + "\nsaveQuestionAnnotations", {
    Zotero: { Items: { get: () => ({ id: 1, libraryID: 1, attachmentContentType: "application/pdf" }) }, Libraries: { get: () => ({ editable: true }) }, DataObjectUtilities: { generateKey: () => "NEW" }, Annotations: { saveFromJSON: async (_item, value) => writes.push(value) } },
  });
  const result = { attachment: { id: 1 }, selections: [{ annotation: { text: "Source", sortIndex: "00003|000000|00000", position: { pageIndex: 3, rects: [[1, 2, 3, 4]] } } }] };
  await assert.rejects(save(result, "总结", "highlight", "invalid"), /颜色/);
  assert.equal(writes.length, 0);
  await save(result, "总结", "underline", "#12ab34");
  assert.equal(writes[0].type, "underline"); assert.equal(writes[0].color, "#12ab34");
  assert.equal(writes[0].position.pageIndex, 3);
  await save(result, "总结", "underline", "#12ab34"); assert.equal(writes.length, 1);
});

test("reader coordinates and annotation payloads never carry foreign objects across the save boundary", async () => {
  const main = await readFile(new URL("../src/main.js", import.meta.url), "utf8");
  const writes = [];
  const target = { id: 42, libraryID: 1, attachmentContentType: "application/pdf" };
  const Zotero = {
    getMainWindow: () => ({ JSON }),
    Items: { get: () => target }, Libraries: { get: () => ({ editable: true }) },
    DataObjectUtilities: { generateKey: () => "KEY12345" },
    Annotations: { saveFromJSON: async (attachment, data) => {
      assert.equal(attachment, target);
      assert.equal(Object.getPrototypeOf(data), Object.prototype);
      assert.equal(Object.getPrototypeOf(data.position.rects[0]), Array.prototype);
      writes.push(data);
    } },
  };
  const api = runInNewContext(main.slice(main.indexOf("  async function saveSelectionTranslationAnnotation("),
    main.indexOf("  function renderPaperQAPane(")) + "\n({saveSelectionTranslationAnnotation, saveQuestionAnnotations})", { Zotero });
  const rects = [[10, 20, 30, 40]];
  const denied = () => { throw new Error("Permission denied to pass object to privileged code"); };
  rects.some = rects.map = rects[0].every = denied;
  const annotation = { text: "errors", position: { pageIndex: 0, rects }, sortIndex: "00000|000001|00001" };
  await api.saveSelectionTranslationAnnotation(42, { annotation, translation: "错误" }, "highlight", "#ffd400");
  await api.saveQuestionAnnotations({ attachment: target, selections: [{ annotation }] }, "回答", "underline");
  assert.deepEqual(writes.map(x => x.comment), ["错误", "回答"]);
  assert.deepEqual(writes[0].position.rects, [[10, 20, 30, 40]]);
});

test("shared picker is loaded and bundled for sidebar and question dialog", async () => {
  for (const file of ["addon/bootstrap.js", "scripts/build.mjs", "addon/content/selection-qa.xhtml"]) {
    assert.match(await readFile(new URL("../" + file, import.meta.url), "utf8"), /annotation-color-picker\.js/);
  }
  const main = await readFile(new URL("../src/main.js", import.meta.url), "utf8");
  assert.equal((main.match(/CodexAnnotationColorPicker\.create\(/g) || []).length, 2);
});
