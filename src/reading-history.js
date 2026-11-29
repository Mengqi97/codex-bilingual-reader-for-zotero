(function (global) {
  "use strict";

  function localDay(date = new Date()) {
    return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
      .map((part) => String(part).padStart(2, "0")).join("-");
  }

  function merge(...lists) {
    const records = new Map();
    for (const row of lists.flat()) {
      if (!row || !isDay(row.day)
        || !/^(personal|(?:group|user)-\d+)$/.test(row.library)
        || !/^[A-Z0-9]{8}$/.test(row.key) || !/^[\w-]{1,90}$/.test(row.device)
        || !Number.isInteger(row.seconds) || row.seconds < 0 || row.seconds > 86400
        || !Number.isFinite(Date.parse(row.lastAt)) || typeof row.title !== "string") continue;
      const id = JSON.stringify([row.day, row.library, row.key, row.device]);
      const old = records.get(id);
      if (!old || row.seconds > old.seconds || (row.seconds === old.seconds && row.lastAt > old.lastAt)) {
        const { day, library, key, device, seconds, lastAt, title } = row;
        const firstAt = [row.firstAt, old?.firstAt].filter(time => Number.isFinite(Date.parse(time)) && time <= lastAt).sort()[0];
        records.set(id, { day, library, key, device, seconds, lastAt, title: title.slice(0, 500), ...(firstAt ? { firstAt } : {}) });
      } else if (Number.isFinite(Date.parse(row.firstAt)) && row.firstAt <= old.lastAt && (!old.firstAt || row.firstAt < old.firstAt)) {
        old.firstAt = row.firstAt;
      }
    }
    return [...records.values()];
  }

  function summarize(rows, { minimumSeconds = 60 } = {}) {
    const days = Object.create(null);
    for (const row of merge(rows)) {
      const papers = days[row.day] ||= Object.create(null);
      const id = row.library + "/" + row.key;
      const old = papers[id];
      papers[id] = {
        library: row.library, key: row.key,
        title: !old || row.lastAt > old.lastAt ? row.title : old.title,
        lastAt: !old || row.lastAt > old.lastAt ? row.lastAt : old.lastAt,
        firstAt: [old?.firstAt, row.firstAt].filter(Boolean).sort()[0] || null,
        seconds: (old?.seconds || 0) + row.seconds,
      };
    }
    return Object.fromEntries(Object.entries(days).map(([day, papers]) => [
      day, Object.values(papers).filter((paper) => paper.seconds >= minimumSeconds)
        .sort((a, b) => b.lastAt.localeCompare(a.lastAt)),
    ]));
  }

  function isDay(value) {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const parsed = new Date(value + "T12:00:00");
    return Number.isFinite(parsed.getTime()) && localDay(parsed) === value;
  }

  // Credit only two adjacent active samples of the same paper and reader tab.
  // Longer gaps (sleep, suspension or a blocked event loop) are not reading time.
  function intervals(previous, current) {
    if (!previous || !current || previous.tab !== current.tab || previous.key !== current.key
      || previous.library !== current.library || !Number.isFinite(previous.time) || !Number.isFinite(current.time)
      || current.time <= previous.time || current.time - previous.time > 8000) return [];
    const rows = [];
    let start = previous.time;
    while (start < current.time) {
      const date = new Date(start);
      const midnight = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1).getTime();
      const end = Math.min(midnight, current.time);
      const seconds = Math.floor(end / 1000) - Math.floor(start / 1000);
      if (seconds > 0) rows.push({ day: localDay(date), seconds, firstAt: new Date(start).toISOString(), lastAt: new Date(end).toISOString() });
      start = end;
    }
    return rows;
  }

  function calendar(days, now = new Date()) {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    date.setDate(date.getDate() - 364);
    const offset = (date.getDay() + 6) % 7;
    const cells = Array(offset).fill(null);
    for (let i = 0; i < 365; i++, date.setDate(date.getDate() + 1)) {
      const day = localDay(date);
      const papers = days[day] || [];
      const count = papers.filter(paper => paper.seconds >= 60).length;
      cells.push({ day, count, seconds: papers.reduce((sum, paper) => sum + paper.seconds, 0), month: date.getMonth() + 1 });
    }
    return cells;
  }

  function duration(seconds) {
    seconds = Math.max(0, Math.floor(seconds || 0));
    return seconds >= 3600 ? `${Math.floor(seconds / 3600)} 小时 ${Math.floor(seconds % 3600 / 60)} 分`
      : `${Math.floor(seconds / 60)} 分 ${seconds % 60} 秒`;
  }

  function statistics(days, now = new Date()) {
    const cells = calendar(days, now).filter(Boolean);
    const papers = new Set();
    let totalSeconds = 0, paperDays = 0, activeDays = 0;
    for (const cell of cells) {
      if (cell.count) activeDays++;
      paperDays += cell.count;
      totalSeconds += cell.seconds;
      for (const paper of days[cell.day] || []) if (paper.seconds >= 60) papers.add(paper.library + "/" + paper.key);
    }
    let streak = 0;
    let index = cells.length - 1;
    if (!cells[index]?.count) index--; // Yesterday's streak remains until today ends.
    for (; index >= 0 && cells[index].count; index--) streak++;
    return { activeDays, paperDays, uniquePapers: papers.size, totalSeconds, streak };
  }

  function markdown(day, papers) {
    if (!isDay(day)) throw new Error("请选择有效日期。");
    const escape = value => String(value || "未命名论文").replace(/[\r\n\t]/g, " ").replace(/[\\`*_{}\[\]<>|#]/g, "\\$&");
    const lines = [`# 论文阅读日志 · ${day}`, "", `共 ${papers.length} 篇记录 · 活跃阅读 ${duration(papers.reduce((sum, paper) => sum + paper.seconds, 0))}`, "", "仅代表活跃阅读记录，不代表已读完论文。", ""];
    for (const paper of papers) {
      lines.push(`## ${escape(paper.title)}`, "", `- 活跃时长：${duration(paper.seconds)}${paper.seconds < 60 ? "（不足一分钟，不计入热力图）" : ""}`,
        `- 文库／条目：${escape(paper.library)} / ${escape(paper.key)}`,
        ...(paper.firstAt ? [`- 最早记录：${paper.firstAt}`] : []),
        `- 最后活跃：${paper.lastAt}`, "");
    }
    return lines.join("\n");
  }

  const api = { localDay, merge, summarize, isDay, intervals, calendar, duration, statistics, markdown };
  global.CodexReadingHistory = api;
  if (typeof module !== "undefined") module.exports = api;
}(this));
