window.addEventListener("DOMContentLoaded", () => {
  const byID = (id) => document.getElementById("history-" + id);
  const zotero = typeof Zotero === "undefined" ? window.opener?.Zotero : Zotero;
  const api = zotero?.CodexBilingual?.readingHistory;
  if (!api) {
    byID("feedback").textContent = "无法连接插件，请关闭此窗口后重新打开。";
    return;
  }
  const element = (tag) => document.createElementNS("http://www.w3.org/1999/xhtml", tag);
  const enabled = byID("enabled");
  let selected = api.day();
  let days = {};
  const duration = api.duration;
  const cells = new Map();
  let busy = false;

  function showDay(day) {
    selected = day;
    const papers = days[day] || [];
    byID("date").value = day;
    byID("day").textContent = `${day} · 阅读日志`;
    byID("day-summary").textContent = `${papers.length} 篇记录 · 共 ${duration(papers.reduce((sum, paper) => sum + paper.seconds, 0))} · 点击论文标题定位条目`;
    for (const cell of byID("grid").querySelectorAll("button[data-day]")) {
      cell.setAttribute("aria-pressed", String(cell.dataset.day === day));
    }
    const list = byID("papers");
    list.replaceChildren();
    if (!papers.length) {
      const empty = element("li");
      empty.textContent = enabled.checked ? "当天还没有阅读记录。返回 PDF 阅读，几秒后即可记录；满 1 分钟计入热力图。" : "当天没有阅读记录。开启上方“记录阅读活动”后开始记录，不会补算过去的阅读。";
      empty.className = "cb-muted";
      list.append(empty);
    }
    for (const paper of papers) {
      const row = element("li");
      const title = element("button");
      title.textContent = paper.title || "未命名论文";
      title.addEventListener("click", () => void api.select(paper.library, paper.key).catch(reportError));
      const meta = element("div"); meta.className = "cb-muted";
      meta.textContent = `${duration(paper.seconds)}${paper.seconds < 60 ? " · 未满 1 分钟" : ""}${paper.firstAt ? ` · 最早 ${new Date(paper.firstAt).toLocaleTimeString()}` : ""} · 最近 ${new Date(paper.lastAt).toLocaleTimeString()}`;
      row.append(title, meta);
      list.append(row);
    }
  }

  async function refresh() {
    if (busy) return;
    busy = true;
    try {
    days = await api.list({ includeBrief: true });
    enabled.checked = api.enabled();
    byID("state").textContent = enabled.checked ? "记录已开启 · 本机保存" : "记录已暂停";
    byID("path").textContent = "仅本机保存：" + api.path();
    const calendar = api.calendar(days);
    const grid = byID("grid");
    // Keep existing buttons during refresh so keyboard focus is not discarded.
    if (!cells.has(api.day())) {
      cells.clear(); grid.replaceChildren(); byID("months").replaceChildren();
      let lastMonth;
      for (const [index, entry] of calendar.entries()) {
        const cell = element("button"); cell.type = "button";
        if (!entry) cell.disabled = true;
        else {
          const day = entry.day;
          cell.dataset.day = day; cells.set(day, cell);
          cell.addEventListener("click", () => showDay(day));
          if (entry.month !== lastMonth && (index === 0 || index % 7 === 0 || index < 7)) {
            // Leave a late partial first month unlabelled to avoid overlapping
            // the next month's label in the adjacent week column.
            if (!(index < 7 && Number(day.slice(-2)) > 20)) {
              const month = element("span"); month.textContent = entry.month + "月";
              month.style.gridColumn = String(Math.floor(index / 7) + 1);
              byID("months").append(month);
            }
            lastMonth = entry.month;
          }
        }
        grid.append(cell);
      }
    }
    for (const entry of calendar.filter(Boolean)) {
      const cell = cells.get(entry.day);
      cell.dataset.level = String(Math.min(4, entry.count));
      cell.title = `${entry.day} · ${entry.count} 篇（满一分钟） · ${duration(entry.seconds)}`;
      cell.setAttribute("aria-label", cell.title);
    }
    const stats = api.statistics(days);
    byID("unique").textContent = stats.uniquePapers + " 篇";
    byID("duration").textContent = duration(stats.totalSeconds);
    byID("active").textContent = stats.activeDays + " 天";
    byID("streak").textContent = stats.streak + " 天";
    byID("summary").textContent = `${stats.paperDays} 篇次（按天去重）· 颜色越深，当天读过的论文越多`;
    showDay(selected);
    } finally { busy = false; }
  }

  function reportError(error) {
    byID("feedback").textContent = error.message || String(error);
  }
  enabled.addEventListener("change", () => {
    api.setEnabled(enabled.checked);
    byID("feedback").textContent = enabled.checked ? "已开启记录，不上传阅读历史。" : "已暂停记录；已有历史不会删除。";
    void refresh().catch(reportError);
  });
  byID("date").addEventListener("change", () => { if (byID("date").value) showDay(byID("date").value); });
  byID("today").addEventListener("click", () => showDay(api.day()));
  byID("log-export").addEventListener("click", async () => {
    try { if (await api.exportLog(window, selected)) byID("feedback").textContent = "当天阅读日志已导出为 Markdown。"; }
    catch (error) { reportError(error); }
  });
  byID("refresh").addEventListener("click", () => void refresh().catch(reportError));
  for (const [name, importing] of [["export", false], ["import", true]]) {
    byID(name).addEventListener("click", async () => {
      try {
        if (await api.transfer(window, importing)) {
          await refresh();
          byID("feedback").textContent = importing ? "导入并合并完成。" : "已导出阅读记录；文件包含论文标题。";
        }
      } catch (error) { reportError(error); }
    });
  }
  byID("clear").addEventListener("click", async () => {
    if (!Services.prompt.confirm(window, "清空阅读记录", "清空本机全部阅读记录？已导出的备份不会删除。")) return;
    try { await api.clear(); await refresh(); byID("feedback").textContent = "已清空。"; }
    catch (error) { reportError(error); }
  });
  void refresh().catch(reportError);
  const timer = window.setInterval(() => {
    if (!document.hidden) void refresh().catch(reportError);
  }, 10000);
  window.addEventListener("unload", () => window.clearInterval(timer), { once: true });
}, { once: true });
