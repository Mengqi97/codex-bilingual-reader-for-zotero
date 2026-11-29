import test from "node:test";
import assert from "node:assert/strict";
import history from "../src/reading-history.js";
import { readFile } from "node:fs/promises";
import { runInNewContext } from "node:vm";

const record = {
  day: "2026-11-19", library: "user-42", key: "ABCD1234",
  device: "desk", seconds: 50, lastAt: "2026-11-19T12:00:00.000Z", title: "Paper",
};

test("reading uses local calendar dates and a one-minute daily threshold", () => {
  assert.equal(history.localDay(new Date(2026, 0, 5, 23, 55)), "2026-01-05");
  assert.equal(history.summarize([record])[record.day].length, 0);
  const rows = history.summarize([record, { ...record, device: "laptop", seconds: 20 }])[record.day];
  assert.equal(rows.length, 1);
  assert.equal(rows[0].seconds, 70);
});

test("reimport is idempotent; older exports do not regress reading time", () => {
  const newer = { ...record, seconds: 95, unrelated: "discard" };
  const merged = history.merge([newer], [record, newer, { ...record, library: "invalid" }]);
  assert.equal(merged.length, 1);
  assert.equal(merged[0].seconds, 95);
  assert.ok(!("unrelated" in merged[0]));
  assert.deepEqual(history.merge(merged, merged), merged);
});

test("brief visits stay in the daily log but do not color the heatmap", () => {
  const days = history.summarize([record], { minimumSeconds: 0 });
  assert.equal(days[record.day][0].seconds, 50);
  const now = new Date(2026, 10, 19, 12);
  const stats = history.statistics(days, now);
  assert.equal(stats.activeDays, 0); assert.equal(stats.uniquePapers, 0);
  assert.equal(stats.totalSeconds, 50);
  assert.equal(history.calendar(days, now).find(cell => cell?.day === record.day).count, 0);
});

test("calendar validates dates, spans 365 local days and counts papers rather than devices", () => {
  assert.equal(history.isDay("2026-02-30"), false);
  assert.equal(history.isDay("2024-02-29"), true);
  assert.equal(history.isDay("2026-2-1"), false);
  assert.equal(history.merge([{ ...record, day: "2026-02-30" }]).length, 0);
  const days = history.summarize([{ ...record, seconds: 80 }, { ...record, device: "mac", seconds: 90 }], { minimumSeconds: 0 });
  const cells = history.calendar(days, new Date(2026, 10, 19, 23));
  assert.equal(cells.filter(Boolean).length, 365);
  assert.equal(new Set(cells.filter(Boolean).map(cell => cell.day)).size, 365);
  assert.equal(cells.find(cell => cell?.day === record.day).count, 1);
  assert.equal(history.statistics(days, new Date(2026, 10, 19)).uniquePapers, 1);
});

test("streak permits today's unfinished reading but ends after a missed day", () => {
  const days = Object.fromEntries(["2026-11-16", "2026-11-17", "2026-11-18"].map(day => [day, [{ ...record, seconds: 60 }]]));
  assert.equal(history.statistics(days, new Date(2026, 10, 19)).streak, 3);
  assert.equal(history.statistics(days, new Date(2026, 10, 20)).streak, 0);
});

test("active intervals split midnight without discarding seconds or using UTC days", () => {
  const start = new Date(2026, 10, 19, 23, 59, 58, 500).getTime();
  const previous = { library: "personal", key: "ABCD1234", tab: "reader1", time: start };
  const intervals = history.intervals(previous, { ...previous, time: start + 5000 });
  assert.equal(intervals.length, 2);
  assert.deepEqual(intervals.map(row => row.day), ["2026-11-19", "2026-11-20"]);
  assert.equal(intervals.reduce((sum, row) => sum + row.seconds, 0), 5);
  assert.equal(history.intervals(previous, { ...previous, time: start + 4999 }).reduce((sum, row) => sum + row.seconds, 0), 5);
});

test("switches, pauses, suspended timers and backwards clocks never receive credit", () => {
  const previous = { library: "personal", key: "ABCD1234", tab: "reader1", time: Date.now() };
  const current = { ...previous, time: previous.time + 5000 };
  for (const changed of [{ tab: "reader2" }, { key: "OTHER123" }, { library: "group-42" }, { time: previous.time + 9000 }, { time: previous.time - 5000 }]) {
    assert.deepEqual(history.intervals(previous, { ...current, ...changed }), []);
  }
  assert.deepEqual(history.intervals(null, current), []);
  assert.deepEqual(history.intervals(previous, null), []);
});

test("first activity time survives import and logs escape paper titles", () => {
  const firstAt = "2026-11-19T11:55:00.000Z";
  const rows = history.merge([{ ...record, seconds: 90 }], [{ ...record, firstAt }]);
  assert.equal(rows[0].firstAt, firstAt);
  const papers = history.summarize(rows)[record.day];
  assert.equal(papers[0].firstAt, firstAt);
  const log = history.markdown(record.day, [{ ...papers[0], title: "<script>\n# Paper [x]" }]);
  assert.match(log, /2026-11-19/); assert.match(log, /1 分 30 秒/);
  assert.ok(!log.includes("<script>")); assert.ok(!log.includes("\n# Paper"));
  assert.throws(() => history.markdown("invalid", papers), /日期/);
});

test("runtime credits only enabled foreground, non-idle PDF reading and merges attachment versions", async () => {
  const main = await readFile(new URL("../src/main.js", import.meta.url), "utf8");
  let enabled = true, focused = true, idle = 0, now = new Date(2026, 10, 19, 12).getTime();
  let exists = false, store, writes = 0;
  const parent = { key: "PAPER123", libraryID: 1, getField: () => "Research paper" };
  const attachments = { 10: { parentItem: parent, attachmentContentType: "application/pdf" }, 11: { parentItem: parent, attachmentContentType: "application/pdf" } };
  const tab = { id: "tabA", type: "reader", data: { itemID: 10 } };
  const win = { document: { hasFocus: () => focused }, Zotero_Tabs: { selectedID: "tabA", _tabs: [tab] } };
  const errors = [];
  class Clock extends Date { constructor(...args) { super(...(args.length ? args : [now])); } }
  const sample = runInNewContext(main.slice(main.indexOf("  const reading = global.CodexReadingHistory;"), main.indexOf("  async function transferReadingHistory(")) + "\nsampleReading", {
    Date: Clock, global: { CodexReadingHistory: history },
    getPref: () => enabled,
    Services: { focus: { activeWindow: win } },
    Cc: { "@mozilla.org/widget/useridleservice;1": { getService: () => ({ idleTime: idle }) } }, Ci: { nsIUserIdleService: {} },
    Zotero: { DataDirectory: { dir: "data" }, Groups: { getByLibraryID: () => null }, Libraries: { userLibraryID: 1 }, Users: { getCurrentUserID: () => null }, Items: { get: id => attachments[id] }, Utilities: { randomString: () => "device1" }, logError: error => errors.push(error) },
    PathUtils: { join: (...parts) => parts.join("/"), parent: () => "data" },
    IOUtils: { exists: async () => exists, readJSON: async () => structuredClone(store), makeDirectory: async () => {}, writeJSON: async (_path, value) => { store = structuredClone(value); exists = true; writes++; } },
  });
  const tick = async () => { now += 5000; await sample(); };
  await tick(); assert.equal(writes, 0);
  await tick(); assert.equal(store.records[0].seconds, 5);
  focused = false; await tick(); await tick(); assert.equal(writes, 1);
  focused = true; await tick(); await tick(); assert.equal(store.records[0].seconds, 10);
  idle = 120001; await tick(); assert.equal(writes, 2);
  idle = 0; await tick(); tab.data.itemID = 11; await tick(); assert.equal(store.records.length, 1); assert.equal(store.records[0].seconds, 15);
  enabled = false; await tick(); await tick(); assert.equal(store.records[0].seconds, 15);
  assert.deepEqual(errors, []);
});

test("reading window renders real statistics, switches dates, pauses and exports the selected day", async () => {
  const controller = await readFile(new URL("../addon/content/reading-history.js", import.meta.url), "utf8");
  const markup = await readFile(new URL("../addon/content/reading-history.xhtml", import.meta.url), "utf8");
  const elements = new Map();
  const make = () => ({
    children: [], attrs: {}, dataset: {}, style: {}, events: {}, textContent: "",
    append(...nodes) { this.children.push(...nodes); }, replaceChildren(...nodes) { this.children = nodes; },
    setAttribute(name, value) { this.attrs[name] = value; },
    addEventListener(name, fn) { this.events[name] = fn; },
    querySelectorAll() { return this.children.filter(child => child?.dataset?.day); },
  });
  for (const match of markup.matchAll(/id="(history-[\w-]+)"/g)) elements.set(match[1], make());
  const byID = name => elements.get("history-" + name);
  const date = new Date(2026, 10, 28, 12);
  const days = { "2026-11-28": [{ ...record, seconds: 30 }], "2026-11-27": [{ ...record, seconds: 120 }] };
  let enabled = false, exported, selected, cleared = false, cancelledTimer = false, load;
  const windowEvents = {};
  const api = {
    day: input => history.localDay(input || date), list: async () => days,
    duration: history.duration, calendar: days => history.calendar(days, date), statistics: days => history.statistics(days, date),
    enabled: () => enabled, setEnabled: value => { enabled = value; }, path: () => "local-history.json",
    exportLog: async (_window, day) => { exported = day; return true; },
    select: async (library, key) => { selected = [library, key]; },
    clear: async () => { cleared = true; }, transfer: async () => false,
  };
  runInNewContext(controller, {
    window: { addEventListener(name, fn) { windowEvents[name] = fn; if (name === "DOMContentLoaded") load = fn; }, setInterval: () => 1, clearInterval: () => { cancelledTimer = true; } },
    document: { getElementById: id => elements.get(id), createElementNS: make, hidden: false },
    Zotero: { CodexBilingual: { readingHistory: api } }, Services: { prompt: { confirm: () => false } },
  });
  load(); await new Promise(resolve => setImmediate(resolve));
  assert.equal(byID("grid").children.filter(child => child.dataset.day).length, 365);
  assert.equal(byID("unique").textContent, "1 篇");
  assert.equal(byID("papers").children.length, 1);
  assert.match(byID("papers").children[0].children[1].textContent, /未满 1 分钟/);
  assert.equal(byID("grid").children.find(child => child.dataset.day === "2026-11-28").dataset.level, "0");
  byID("date").value = "2026-11-27"; byID("date").events.change();
  assert.match(byID("day").textContent, /2026-11-27/);
  await byID("log-export").events.click(); assert.equal(exported, "2026-11-27");
  byID("papers").children[0].children[0].events.click(); await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(selected, [record.library, record.key]);
  byID("enabled").checked = true; byID("enabled").events.change(); await new Promise(resolve => setImmediate(resolve));
  assert.equal(enabled, true); assert.match(byID("state").textContent, /已开启/);
  await byID("clear").events.click(); assert.equal(cleared, false);
  windowEvents.unload(); assert.equal(cancelledTimer, true);
});
