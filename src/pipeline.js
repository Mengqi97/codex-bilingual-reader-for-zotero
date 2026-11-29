/* global module */
(function (global) {
  "use strict";

  const MAX_SEGMENT_LENGTH = 4200;

  function cleanText(text) {
    return text
      .replace(/\r\n?/g, "\n")
      .replace(/[ \t]+\n/g, "\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
  }

  function splitLongSegment(text) {
    if (text.length <= MAX_SEGMENT_LENGTH) return [text];
    const sentences = text.match(/[^.!?]+[.!?]+(?:\s+|$)|[^.!?]+$/g) || [text];
    const chunks = [];
    let current = "";
    for (const sentence of sentences) {
      if (current && current.length + sentence.length > MAX_SEGMENT_LENGTH) {
        chunks.push(current.trim());
        current = sentence;
      } else {
        current += sentence;
      }
    }
    if (current.trim()) chunks.push(current.trim());
    return chunks;
  }

  function segmentFullText(rawText) {
    const pages = cleanText(rawText).split("\f");
    const segments = [];
    for (let pageIndex = 0; pageIndex < pages.length; pageIndex += 1) {
      const paragraphs = pages[pageIndex]
        .split(/\n\s*\n/)
        .map(cleanText)
        .filter((paragraph) => paragraph.length > 0);
      for (const paragraph of paragraphs) {
        for (const part of splitLongSegment(paragraph)) {
          segments.push({
            id: `p${pageIndex + 1}-s${segments.length + 1}`,
            page: pageIndex + 1,
            source: part,
            translation: "",
          });
        }
      }
    }
    return segments;
  }

  function escapeHTML(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function collectReaderHeadings(segments, outline = []) {
    if (outline.length) {
      const normalize = text => String(text || "").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
      return outline.filter(entry => Number.isInteger(entry.page) && entry.page > 0 && entry.label).map(entry => {
        const samePage = segments.filter(segment => Number(segment.page) === entry.page);
        const target = samePage.find(segment => normalize(segment.source).includes(normalize(entry.label))) || samePage[0];
        return { label: String(entry.label), page: entry.page, level: Math.min(2, Math.max(1, Number(entry.level) || 1)), target: target?.id || "page-" + entry.page };
      });
    }
    const result = [];
    const seen = new Set();
    for (const segment of segments) {
      const text = String(segment.source || "");
      const candidates = [...text.matchAll(/(?:^|\n)\s*(?:#{1,4}\s+)?((?:(?:\d+(?:\.\d+){0,3}|[A-H])\.?\s+[A-Z][^\n]{1,105})|Abstract|References|Acknowledgments|摘要|参考文献)\s*(?=\n|$)/g)].map(match => match[1].trim());
      // Older snapshots joined single line breaks. Recover only familiar
      // section names, rather than guessing headings from arbitrary prose.
      for (const match of text.matchAll(/\b(\d+(?:\.\d+){0,3}\.?\s+(?:Abstract|Introduction|Related Work|Methodology|Experiments|Results|Discussion|Conclusion(?:s)?|References))(?=\s|$|[.:])/g)) candidates.push(match[1]);
      for (const label of candidates) {
        const key = label.toLowerCase().replace(/\s+/g, " ");
        if (seen.has(key) || result.length >= 80) continue;
        if (!/^(?:\d|[A-H]\.)/.test(label) && text.indexOf(label) > 200 && !/^(Abstract|References)$/.test(label)) continue;
        seen.add(key);
        result.push({ label, page: Math.max(1, Number(segment.page) || 1), target: String(segment.id), level: /^\d+\.\d+/.test(label) ? 2 : 1 });
      }
    }
    return result;
  }

  function renderReaderOutline(headings, includeStatus = true) {
    return '<aside class="reader-outline"><h2>文章目录</h2><nav aria-label="论文章节目录"><p>标题索引 · 原文页码</p>'
      + (headings.length ? '<ol>' + headings.map(entry => '<li class="toc-level-' + entry.level + '"><a href="#' + escapeHTML(encodeURIComponent(entry.target)) + '"><span>' + escapeHTML(entry.label) + '</span><small>原文 p. ' + entry.page + '</small></a></li>').join("") + '</ol>' : '<p>未识别到明确的章节标题，可继续滚动阅读全文。</p>')
      + '</nav></aside>' + (includeStatus ? '<span id="reader-page-status" role="status">原文页码随阅读位置显示</span>' : '');
  }

  function setReaderOutline(document, outline) {
    const current = document.querySelector(".reader-outline");
    if (!current || !outline?.length) return false;
    const segments = [...document.querySelectorAll("article.segment")].map(row => ({ id: row.id, page: row.dataset.page, source: row.querySelector(".source")?.textContent || "" }));
    current.outerHTML = renderReaderOutline(collectReaderHeadings(segments, outline), false);
    document.body.dataset.readerOutline = "pdf";
    return true;
  }

  const readerNavigationCSS = '.reader-outline{position:relative}.reader-outline summary{cursor:pointer;padding:6px 10px;border:1px solid var(--line);border-radius:8px}.reader-outline nav{position:absolute;top:100%;left:0;width:min(420px,80vw);max-height:55vh;overflow:auto;padding:12px;background:var(--paper);border:1px solid var(--line);border-radius:10px;box-shadow:0 10px 30px #0002;z-index:15}.reader-outline p{font-size:12px;color:var(--muted);margin:0 0 8px}.reader-outline ol{list-style:none;padding:0;margin:0}.reader-outline a{display:flex;justify-content:space-between;gap:16px;padding:7px 4px;text-decoration:none;color:var(--ink);white-space:normal}.reader-outline a:hover{background:var(--canvas)}.reader-outline small{white-space:nowrap;color:var(--muted)}.toc-level-2{padding-left:16px}#reader-page-status{font:12px/1.5 system-ui;color:var(--muted);margin-inline-start:auto}.segment:target{outline:2px solid var(--accent);outline-offset:-2px}.source h2,.translation h2{font-size:1.15em;line-height:1.6;margin:12px 0 8px;white-space:normal}';

  const readerLayoutCSS = '.reader-heading{display:block;font-weight:700;font-size:1.15em;line-height:1.6;margin:12px 0 6px;white-space:pre-wrap}.reader-heading[aria-level="3"]{font-size:1.05em}.reader-heading[aria-level="4"]{font-size:1em}.source,.translation{tab-size:4;white-space:pre-wrap}';
  const readerSidebarCSS = 'body{padding-left:230px}.reader-outline{position:fixed;inset:0 auto 0 0;width:230px;padding:18px 12px;background:var(--paper);border-right:1px solid var(--line);z-index:20;font:13px/1.6 system-ui}.reader-outline h2{font-size:15px;margin:0 0 14px}.reader-outline nav{position:static;width:auto;max-height:calc(100vh - 74px);padding:0;overflow:auto;border:0;border-radius:0;box-shadow:none;background:transparent}.reader-outline a{gap:8px}.reader-outline a span{overflow-wrap:anywhere}.reader-outline small{font-size:10px}body[data-mode="interlinear"] .translation,body[data-mode="parallel"] .translation-left{order:initial}body[data-mode="interlinear"] .translation{order:0;margin-left:0;padding-left:28px;border-left:0}body[data-mode="interlinear"] .source{order:1}body[data-mode="interlinear"] .translation::before{content:"中文译文"}@media(max-width:700px){body{padding-left:170px}.reader-outline{width:170px;padding:12px 8px}body[data-mode="parallel"] .translation{order:0}body[data-mode="parallel"] .source{order:1}}@media print{body{padding-left:0}.reader-outline{display:none}}';
  const readerMediaCSS = '.reader-inline-media{white-space:normal;margin:14px 0;padding:8px;background:var(--paper);break-inside:avoid}.reader-inline-media img{display:block;max-width:100%;height:auto;background:white}.reader-inline-media figcaption{font:11px/1.6 system-ui;color:var(--muted);margin-top:6px}';

  function renderReadingText(text) {
    const inline = (value) => escapeHTML(value).replace(/\{\{([^{}\n]{1,80})\}\}/g, (token, name) => {
      const labels = { "Task Type": "任务类型", Image: "图像", Question: "问题", K_IR: "检索示例数量", "Retrieved Image": "检索图像", "Retrieved Question": "检索问题", "Retrieved Answer": "检索答案" };
      return '<code class="prompt-variable" title="论文提示模板变量：' + (labels[name.trim()] || "由使用该模板的人填入") + '，不是乱码">' + token + '</code>';
    });
    const plain = value => value.split("\n").map(line => {
      const title = line.trim();
      const markdown = title.match(/^(#{1,4})\s+(.+)$/);
      const numbered = title.length <= 120 && /^(?:\d{1,2}(?:\.\d{1,2})*\.?|[A-H]\.)\s+(?:[A-Z\u4e00-\u9fff])/.test(title) && !/[。!?;]$/.test(title);
      if (markdown || numbered || /^(?:Abstract|References|Acknowledgments|摘要|参考文献)$/.test(title)) {
        const level = markdown ? Math.min(4, markdown[1].length + 1) : /^\d+\.\d+/.test(title) ? 3 : 2;
        return '<span class="reader-heading" role="heading" aria-level="' + level + '">' + inline(markdown ? markdown[2] : line) + '</span>';
      }
      return inline(line);
    }).join("\n");
    return String(text || "").replace(/\r\n?/g, "\n").split(/(\n[ \t]*\n(?:[ \t]*\n)*)/).map((block) => {
      if (!block.trim()) return escapeHTML(block);
      if (!block.trim().startsWith("|") || !/\|\s*:?-{3,}:?\s*\|/.test(block)) return plain(block);
      // Older reading pages flattened single newlines, leaving '| |' between rows.
      const lines = block.trim().replace(/\|[ \t]+\|/g, "|\n|").split(/\n/).map(line => line.trim());
      if (lines.length < 3 || lines.some(line => !line.startsWith("|") || !line.endsWith("|"))) return plain(block);
      const rows = lines.map(line => line.slice(1, -1).split(/(?<!\\)\|/).map(cell => cell.trim().replace(/\\\|/g, "|")));
      const columns = rows[0].length;
      if (columns < 2 || rows.some(row => row.length !== columns) || !rows[1].every(cell => /^:?-{3,}:?$/.test(cell))) return plain(block);
      const cells = (row, tag) => '<tr>' + row.map(cell => '<' + tag + '>' + escapeHTML(cell) + '</' + tag + '>').join("") + '</tr>';
      return '<div class="reader-table-scroll"><table class="reader-table translated-table" data-source-text="' + escapeHTML(block) + '"><thead>'
        + cells(rows[0], "th") + '</thead><tbody>' + rows.slice(2).map(row => cells(row, "td")).join("") + '</tbody></table></div>';
    }).join("");
  }

  function restoreReadingLayout(document, recovered = []) {
    const normalize = text => String(text || "").replace(/\s+/g, " ").trim();
    const originals = new Map(recovered.map(segment => [segment.id, segment]));
    for (const row of document.querySelectorAll("article.segment")) {
      const original = originals.get(row.id);
      for (const [selector, field] of [[".source", "source"], [".translation", "translation"]]) {
        const block = row.querySelector(selector);
        if (!block) continue;
        const clone = block.cloneNode(true);
        clone.querySelectorAll("table[data-source-text], .reader-inline-media[data-source-text]").forEach(table => table.replaceWith(table.getAttribute("data-source-text")));
        const current = clone.textContent;
        const raw = original?.[field];
        const text = raw && normalize(raw) === normalize(current) ? raw : current;
        block.innerHTML = renderReadingText(text);
      }
    }
    document.body.dataset.readerLayout = "preserved";
  }

  function findMediaAnchor(text, media, language = "en") {
    const normalize = value => {
      const positions = [], chars = [];
      for (let index = 0; index < value.length; index++) {
        if (/\s|\u00ad/.test(value[index])) continue;
        chars.push(value[index].toLowerCase()); positions.push(index);
      }
      return { text: chars.join(""), positions };
    };
    if (language === "en" && media.anchorText?.length >= 10) {
      const haystack = normalize(text), needle = normalize(media.anchorText).text;
      const at = haystack.text.indexOf(needle);
      if (at >= 0 && haystack.text.indexOf(needle, at + 1) < 0) return { start: haystack.positions[at], end: haystack.positions[at + needle.length - 1] + 1, replace: media.kind === "equation" };
    }
    const number = media.equationNumber || media.figureNumber;
    if (!Number.isInteger(number) || number < 1) return null;
    const pattern = media.kind === "equation"
      ? new RegExp('(?:[（(]\\s*' + number + '\\s*[)）]|\\\\tag\\s*\\{\\s*' + number + '\\s*\\})', 'g')
      : new RegExp('(?:^|\\n)[ \\t]*(?:Figure|Fig\\.|图)\\s*' + number + '[.．:：](?!\\d)', 'g');
    const matches = [...text.matchAll(pattern)];
    if (matches.length !== 1) return null;
    const match = matches[0];
    let end = match.index + match[0].length;
    if (media.kind !== "equation") {
      const paragraph = text.indexOf("\n\n", end);
      const line = text.indexOf("\n", end);
      end = paragraph >= 0 ? paragraph : line >= 0 ? line : text.length;
    }
    return { start: match.index, end, replace: false };
  }

  function placeReadingMedia(document, images = []) {
    let placed = 0;
    for (const media of images) {
      if (!Number.isInteger(media.page) || media.page < 1 || (!media.figureNumber && media.kind !== "equation")
          || !/^data:image\/(?:png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(String(media.dataURL || ""))) continue;
      let matched = false;
      for (const row of document.querySelectorAll('article.segment[data-page="' + media.page + '"]')) {
        for (const [selector, language] of [[".source", "en"], [".translation", "zh"]]) {
          const block = row.querySelector(selector);
          if (!block) continue;
          const anchor = findMediaAnchor(block.textContent, media, language);
          if (!anchor) continue;
          const walker = document.createTreeWalker(block, 4);
          const nodes = []; let node, offset = 0;
          while ((node = walker.nextNode())) { nodes.push({ node, start: offset, end: offset + node.textContent.length }); offset += node.textContent.length; }
          const startOffset = anchor.replace ? anchor.start : anchor.end;
          const first = nodes.find(entry => entry.end >= startOffset);
          const last = nodes.find(entry => entry.end >= anchor.end);
          if (!first || !last) continue;
          const figure = document.createElement("figure");
          figure.className = "reader-inline-media";
          figure.setAttribute("data-source-text", anchor.replace ? block.textContent.slice(anchor.start, anchor.end) : "");
          figure.setAttribute("data-kind", media.kind === "equation" ? "equation" : "figure");
          const image = document.createElement("img"); image.src = media.dataURL; image.alt = media.caption || "原文图形"; image.loading = "lazy";
          const caption = document.createElement("figcaption"); caption.textContent = (media.caption || "原文图形") + (media.kind === "equation" ? " · 以原版为准，非可编辑 LaTeX" : "");
          figure.append(image, caption);
          const range = document.createRange();
          range.setStart(first.node, startOffset - first.start); range.setEnd(last.node, anchor.end - last.start);
          if (anchor.replace) range.deleteContents();
          range.insertNode(figure);
          placed++; matched = true;
        }
      }
      if (matched) for (const image of document.querySelectorAll(".reader-media figure img")) {
        if (image.getAttribute("src") === media.dataURL && !image.closest(".page-preview")) image.closest("figure").hidden = true;
      }
      if (!matched && media.kind === "equation") {
        const rows = [...document.querySelectorAll('article.segment[data-page="' + media.page + '"]')];
        const row = rows[rows.length - 1];
        if (row) {
          const figure = document.createElement("figure"); figure.className = "reader-inline-media equation-fallback";
          figure.dataset.page = String(media.page);
          const image = document.createElement("img"); image.src = media.dataURL; image.alt = media.caption || "原文公式";
          const caption = document.createElement("figcaption"); caption.textContent = (media.caption || "原文公式") + " · 未可靠定位到正文，按来源页保留";
          figure.append(image, caption);
          const previous = [...document.querySelectorAll('.equation-fallback[data-page="' + media.page + '"]')];
          (previous[previous.length - 1] || row).after(figure);
        }
      }
    }
    for (const section of document.querySelectorAll(".reader-media")) {
      const extras = [...section.querySelectorAll("figure.reader-figure")].filter(figure => !figure.hidden && !figure.closest("details") && !figure.classList.contains("table-preview"));
      if (extras.length) {
        const details = document.createElement("details"); details.className = "reader-extra-media";
        const summary = document.createElement("summary"); summary.textContent = "其它原文图形（未可靠定位，可展开核对）";
        details.append(summary, ...extras); section.append(details);
      }
    }
    document.body.dataset.readingMediaPlaced = String(placed);
    return placed;
  }

  function installColumnDivider(document = globalThis.document, localStorage = globalThis.localStorage) {
    const divider = document.querySelector(".column-divider");
    const columns = divider.parentElement;
    const key = "codex-bilingual-left-column-width";
    let width = 50;
    let pointer = null;
    function resize(value) {
      width = Math.min(75, Math.max(25, Math.round(value)));
      columns.style.setProperty("--left-column", width + "%");
      divider.setAttribute("aria-valuenow", String(width));
      try { localStorage.setItem(key, String(width)); } catch (_error) {}
    }
    try { resize(Number(localStorage.getItem(key)) || 50); } catch (_error) {}
    function move(event) {
      const bounds = columns.getBoundingClientRect();
      if (bounds.width) resize((event.clientX - bounds.left) * 100 / bounds.width);
    }
    divider.addEventListener("pointerdown", (event) => {
      if (event.button !== 0 || pointer !== null) return;
      pointer = event.pointerId;
      divider.setPointerCapture(pointer);
    });
    divider.addEventListener("pointermove", (event) => {
      if (pointer === event.pointerId) move(event);
    });
    divider.addEventListener("lostpointercapture", () => { pointer = null; });
    divider.addEventListener("dblclick", () => resize(50));
    divider.addEventListener("keydown", (event) => {
      const values = { ArrowLeft: width - 2, ArrowRight: width + 2, Home: 25, End: 75 };
      if (!Object.hasOwn(values, event.key)) return;
      event.preventDefault();
      resize(values[event.key]);
    });
  }

  function installReadingControls(document = globalThis.document, localStorage = globalThis.localStorage, window = globalThis) {
    const key = "codex-bilingual-reader-appearance";
    const controls = [["font-size", 17, 14, 24, "px"], ["line-height", 1.85, 1.4, 2.4, ""], ["reader-width", 1240, 760, 1600, "px"]];
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem(key) || "{}"); } catch (_error) {}
    function apply(id, value) {
      const entry = controls.find((row) => row[0] === id);
      const number = Number(value);
      const actual = Number.isFinite(number) ? Math.max(entry[2], Math.min(entry[3], number)) : entry[1];
      document.documentElement.style.setProperty("--" + id, actual + entry[4]);
      document.getElementById(id).value = actual;
      document.getElementById(id + "-value").textContent = actual + entry[4];
      saved[id] = actual;
      try { localStorage.setItem(key, JSON.stringify(saved)); } catch (_error) {}
    }
    for (const [id, fallback] of controls) {
      apply(id, saved[id] ?? fallback);
      document.getElementById(id).addEventListener("input", (event) => apply(id, event.target.value));
    }
    document.getElementById("reset-appearance").addEventListener("click", () => {
      for (const [id, fallback] of controls) apply(id, fallback);
    });
    const progress = document.getElementById("reading-progress");
    let pending = false;
    function update() {
      pending = false;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      progress.value = max > 0 ? Math.min(100, Math.max(0, window.scrollY / max * 100)) : 100;
      const status = document.getElementById("reader-page-status");
      if (status) {
        const markers = [...document.querySelectorAll(".page-marker")];
        let current = markers[0];
        const top = document.querySelector("header")?.getBoundingClientRect().bottom || 160;
        for (const marker of markers) {
          if (marker.getBoundingClientRect().top <= top + 24) current = marker;
          else break;
        }
        if (current) status.textContent = '原文第 ' + current.id.replace('page-', '') + ' 页 · 全文连续阅读';
      }
    }
    window.addEventListener("scroll", () => {
      if (!pending) { pending = true; window.requestAnimationFrame(update); }
    }, { passive: true });
    window.addEventListener("resize", update);
    update();
  }

  const boundReaders = new WeakSet();
  function bindReaderDocument(document, window, storage) {
    if (boundReaders.has(document) || !document.querySelector(".column-divider")
        || !document.getElementById("reading-progress")) return false;
    // Upgrade existing snapshots too: read the complete article by scrolling,
    // without a focused page selector intercepting mouse-wheel input.
    document.querySelector('label[for="page-jump"]')?.remove();
    document.getElementById("page-jump")?.remove();
    if (!document.querySelector(".reader-outline")) {
      const controls = document.querySelector(".controls");
      if (controls) controls.insertAdjacentHTML("beforeend", renderReaderOutline(collectReaderHeadings(
        [...document.querySelectorAll("article.segment")].map(row => ({ id: row.id, page: row.dataset.page, source: row.querySelector(".source")?.textContent || "" })),
      )));
    }
    const navigationStyle = document.createElement?.("style");
    if (navigationStyle) { navigationStyle.textContent = readerNavigationCSS + readerLayoutCSS + readerSidebarCSS + readerMediaCSS; document.head.append(navigationStyle); }
    document.querySelector(".controls")?.addEventListener("click", (event) => {
      const link = event.target.closest?.(".reader-outline a");
      if (!link) return;
      const target = document.getElementById(decodeURIComponent(link.getAttribute("href").slice(1)));
      if (!target) return;
      event.preventDefault();
      target.scrollIntoView({ block: "start", behavior: "smooth" });
    });
    installColumnDivider(document, storage);
    installReadingControls(document, storage, window);
    let converted = false;
    for (const block of document.querySelectorAll(".source, .translation")) {
      if (!block.querySelector("table, .prompt-variable") && /\|\s*:?-{3,}:?\s*\||\{\{[^{}]+\}\}/.test(block.textContent)) block.innerHTML = renderReadingText(block.textContent);
      converted ||= Boolean(block.querySelector("table, .prompt-variable"));
    }
    restoreReadingLayout(document);
    const stackedButton = document.querySelector('button[data-mode="interlinear"]');
    if (stackedButton) stackedButton.textContent = "上下对照 · 中文在上";
    if (converted && document.body.dataset.readerVersion === "2") {
      const style = document.createElement("style");
      style.textContent = '.reader-table-scroll{overflow-x:auto;max-width:100%;margin:12px 0}.reader-table{border-collapse:collapse;width:100%;font:13px/1.6 system-ui}.reader-table td,.reader-table th{border:1px solid var(--line);padding:7px 10px;min-width:70px;white-space:pre-wrap}.reader-table thead{background:var(--canvas)}';
      style.textContent += '.prompt-variable{font-size:.9em;border:1px solid var(--line);border-radius:4px;padding:1px 4px;background:var(--canvas);overflow-wrap:anywhere}';
      document.head.append(style);
    }
    const key = "codex-bilingual-display-mode";
    const allowed = new Set(["interlinear", "parallel", "translation", "source"]);
    const apply = (mode) => {
      if (!allowed.has(mode)) return;
      document.body.dataset.mode = mode;
      document.querySelector(".display-menu summary").textContent = mode === "translation" ? "显示：仅译文" : mode === "source" ? "显示：仅原文" : "显示";
      for (const button of document.querySelectorAll("button[data-mode]")) button.setAttribute("aria-pressed", String(button.dataset.mode === mode));
      try { storage.setItem(key, mode); } catch (_error) {}
    };
    for (const button of document.querySelectorAll("button[data-mode]")) {
      button.addEventListener("click", () => {
        apply(button.dataset.mode);
        const menu = button.closest("details");
        if (menu) menu.open = false;
        window.dispatchEvent(new window.Event("resize"));
      });
    }
    let mode = "";
    try { mode = storage.getItem(key) || ""; } catch (_error) {}
    apply(allowed.has(mode) ? mode : document.body.dataset.mode);
    boundReaders.add(document);
    return true;
  }

  function renderBilingualHTML({ title, generatedAt, segments, images = [], tables = [], outline = [], mediaNote = "", translationSide = "right", displayMode = "interlinear" }) {
    const translationLeft = translationSide === "left";
    const initialMode = ["interlinear", "parallel", "translation", "source"].includes(displayMode) ? displayMode : "interlinear";
    const readingText = renderReadingText;
    const safeImages = images.filter((entry) => Number.isInteger(entry.page) && entry.page > 0
      && /^data:image\/(?:jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(String(entry.dataURL || "")));
    const textPages = new Set(segments.map((segment) => Math.max(1, Number(segment.page) || 1)));
    const safeTables = tables.filter((entry) => Number.isInteger(entry.page) && entry.page > 0 && Array.isArray(entry.rows));
    const pages = [...new Set([...textPages, ...safeImages.map((entry) => entry.page), ...safeTables.map((entry) => entry.page)])].sort((a, b) => a - b);
    const renderMedia = (page) => {
      const media = safeImages.filter((entry) => entry.page === page);
      const pageTables = safeTables.filter((entry) => entry.page === page);
      if (!media.length && !pageTables.length) return "";
      const tableHTML = pageTables.map((entry) => {
        const preview = /^data:image\/(?:jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(String(entry.dataURL || ""));
        return (preview ? '<figure class="reader-figure table-preview"><img src="' + entry.dataURL + '" alt="' + escapeHTML(entry.caption || "原文表格") + '"><figcaption>' + escapeHTML(entry.caption || "原文表格") + '</figcaption></figure><details><summary>查看可复制表格（自动解析）</summary>' : '')
        + '<div class="reader-table-scroll"><table class="reader-table" data-page="' + page + '"><caption>'
        + escapeHTML(entry.caption || "原文表格") + '</caption><tbody>' + entry.rows.filter(Array.isArray).map((row) => '<tr>'
          + row.map((cell) => '<td>' + escapeHTML(cell ?? "") + '</td>').join("") + '</tr>').join("") + '</tbody></table></div>'
        + '<p>表格为原文自动解析，合并单元格可能不准确，请对照原页。' + (entry.truncated ? "此表过大，仅显示前 150 行、30 列。" : "") + '</p>' + (preview ? '</details>' : '');
      }).join("");
      const figures = media.map((entry) => {
        const figure = '<figure class="reader-figure" data-page="' + page + '"><img loading="lazy" decoding="async" src="' + entry.dataURL
          + '" alt="' + escapeHTML(entry.caption || "原文图形") + '"><figcaption>' + escapeHTML(entry.caption || "原文图形") + '</figcaption></figure>';
        return entry.kind === "page" ? '<details class="page-preview"><summary>查看原文第 ' + page + ' 页完整预览（含图表与图注）</summary>' + figure + '</details>' : figure;
      }).join("");
      return '<section class="reader-media"><h3>原文第 ' + page + ' 页 · 图片与图表</h3><p>按来源页归组；自动裁切可能不完整，可展开整页核对。图表内容保留原文。</p>' + tableHTML + figures + '</section>';
    };
    let previousPage;
    const rows = segments.map((segment, index) => {
      const page = Math.max(1, Number(segment.page) || 1);
      const marker = page !== previousPage ? '<div class="page-marker" id="page-' + page + '">原文第 ' + page + ' 页</div>' : "";
      previousPage = page;
      const source = '<div class="source" lang="en">' + readingText(segment.source) + '</div>';
      const translation = '<div class="translation' + (translationLeft ? ' translation-left' : '') + '" lang="zh-CN">' + readingText(segment.translation || "［未完成翻译］") + '</div>';
      const lastOnPage = !segments[index + 1] || Number(segments[index + 1].page) !== page;
      return marker + '<article class="segment" id="' + escapeHTML(segment.id) + '" data-page="' + page + '">' + (translationLeft ? translation + source : source + translation) + '</article>'
        + (lastOnPage ? renderMedia(page) : "");
    }).join("\n") + pages.filter((page) => !textPages.has(page)).map((page) => '<div class="page-marker" id="page-' + page + '">原文第 ' + page + ' 页（无对应文本段落）</div>' + renderMedia(page)).join("");
    return `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHTML(title)} · 中英对照</title><style>
:root{color-scheme:light dark;--line:#e5e3dd;--muted:#77756d;--paper:#fffefa;--ink:#292b28;--canvas:#f3f2ed;--accent:#366a58;--font-size:17px;--line-height:1.85;--reader-width:1240px}
*{box-sizing:border-box}body{margin:0;background:var(--canvas);color:var(--ink);font:var(--font-size)/var(--line-height) system-ui,"Microsoft YaHei",sans-serif}
header{position:sticky;top:0;z-index:5;background:var(--paper);border-bottom:1px solid var(--line);padding:14px 24px 10px}
.header-inner{max-width:1560px;margin:auto}h1{font-size:17px;line-height:1.5;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin:0;font-weight:600}
.meta{font:12px/1.6 system-ui,sans-serif;color:var(--muted);margin:4px 0 10px}.controls{display:flex;align-items:center;flex-wrap:wrap;gap:6px;font:13px/1.5 system-ui,sans-serif}
${readerNavigationCSS}
${readerLayoutCSS}
${readerMediaCSS}
button,select,summary{font:inherit;color:var(--ink)}button,select{border:1px solid var(--line);border-radius:8px;background:var(--paper);padding:6px 10px;cursor:pointer}
button:hover,summary:hover{background:var(--canvas)}button[aria-pressed="true"]{background:var(--accent);border-color:var(--accent);color:white}
button:focus-visible,select:focus-visible,input:focus-visible,summary:focus-visible{outline:2px solid var(--accent);outline-offset:3px}
.controls>label{color:var(--muted);margin-inline-start:auto}.display-menu{position:relative}.display-menu summary{cursor:pointer;list-style:none;border-radius:8px;padding:6px 10px}
.display-menu summary::-webkit-details-marker{display:none}.display-menu>div{position:absolute;right:0;top:calc(100% + 8px);min-width:170px;padding:10px;display:grid;gap:8px;background:var(--paper);border:1px solid var(--line);border-radius:12px;box-shadow:0 12px 32px #0002;z-index:10}
.appearance>div{min-width:240px}.appearance label{display:grid;grid-template-columns:1fr auto;gap:3px;color:var(--muted)}.appearance input{grid-column:1/-1;width:100%;accent-color:var(--accent)}
#reading-progress{display:block;width:100%;height:3px;appearance:none;border:0;position:absolute;bottom:-1px;left:0;background:transparent}
#reading-progress::-webkit-progress-bar{background:transparent}#reading-progress::-webkit-progress-value{background:var(--accent)}#reading-progress::-moz-progress-bar{background:var(--accent)}
main{max-width:var(--reader-width);margin:22px auto 48px;padding:0 24px}.columns{position:relative;--left-column:50%;background:var(--paper);border:1px solid var(--line);border-radius:14px}
.legend{display:none;font:12px/1.5 system-ui,sans-serif;color:var(--muted);padding:16px 0;border-bottom:1px solid var(--line)}
.segment{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:0;padding:22px 0;border-bottom:1px solid var(--line);scroll-margin-top:170px}
.segment:last-of-type{border-bottom:0}.segment:hover{background:color-mix(in srgb,var(--accent) 3%,var(--paper))}
.source,.translation{min-width:0;white-space:pre-wrap;overflow-wrap:anywhere;padding:0 28px}.source{font-family:Georgia,"Times New Roman",serif}.translation{color:var(--ink)}
.page-marker{position:relative;padding:12px 28px;font:11px/1.5 system-ui,sans-serif;color:var(--muted);background:var(--canvas);scroll-margin-top:170px;border-bottom:1px solid var(--line);z-index:2}
.page-marker:first-of-type{border-radius:14px 14px 0 0}.column-divider{display:none}.reading-hint{font:12px/1.7 system-ui,sans-serif;color:var(--muted);margin:10px 2px 18px}.mobile-notice{display:none}
body:not([data-mode="parallel"]) main{max-width:min(var(--reader-width),900px)}
body[data-mode="interlinear"] .segment{grid-template-columns:1fr;gap:14px}
body[data-mode="interlinear"] .source::before,body[data-mode="interlinear"] .translation::before{display:block;font:10px/1.5 system-ui,sans-serif;letter-spacing:.06em;color:var(--muted);margin-bottom:5px}
body[data-mode="interlinear"] .source::before{content:"ENGLISH"}body[data-mode="interlinear"] .translation::before{content:"中文译文"}
body[data-mode="interlinear"] .translation{border-left:2px solid color-mix(in srgb,var(--accent) 35%,var(--line));margin-left:28px;padding-left:16px}
body[data-mode="interlinear"] .translation-left{order:2}
body[data-mode="translation"] .source,body[data-mode="source"] .translation{display:none}
body[data-mode="translation"] .segment,body[data-mode="source"] .segment{grid-template-columns:1fr}
@media(min-width:701px){
body[data-mode="parallel"] .legend,body[data-mode="parallel"] .segment{display:grid;grid-template-columns:minmax(0,var(--left-column)) minmax(0,1fr)}
.legend span{padding:0 28px}
body[data-mode="parallel"] .column-divider{display:block;position:absolute;top:0;bottom:0;left:var(--left-column);width:12px;transform:translateX(-50%);cursor:col-resize;touch-action:none;z-index:3}
.column-divider::before{content:"";position:absolute;inset:0 calc(50% - .5px);background:var(--line)}
.column-divider::after{content:"↔";position:sticky;display:block;top:185px;transform:translateX(-8px);border-radius:12px;width:28px;height:28px;text-align:center;font:16px/28px system-ui;background:var(--paper);border:1px solid var(--line);color:var(--muted)}
.column-divider:is(:hover,:focus-visible)::before{background:var(--accent)}.column-divider:focus-visible{outline:2px solid var(--accent)}
}
@media(max-width:700px){
header{padding:10px 14px}h1{font-size:15px}.meta{margin-bottom:7px}.controls{font-size:12px}.controls>label{margin-inline-start:0}
main{padding:0 12px;margin-top:14px}.source,.translation{padding-inline:18px}.page-marker{padding-inline:18px}
body[data-mode="parallel"] .segment{grid-template-columns:1fr;gap:14px}body[data-mode="parallel"] .translation{border-top:1px dashed var(--line);padding-top:12px}.mobile-notice{display:inline}
body[data-mode="parallel"] .translation-left{order:2}body[data-mode="interlinear"] .translation{margin-left:18px}.segment{padding-block:18px}
}
@media(prefers-color-scheme:dark){:root{--line:#3d403b;--muted:#a4a69d;--paper:#232621;--ink:#eceee6;--canvas:#1a1d19;--accent:#598c74}}
.reader-media{position:relative;z-index:4;background:var(--paper);padding:18px 28px;border-bottom:1px solid var(--line)}
.reader-media h3{font:600 13px/1.6 system-ui;margin:0}.reader-media p,.reader-figure figcaption{font:12px/1.6 system-ui;color:var(--muted)}
.reader-figure{margin:14px 0}.reader-figure img{display:block;max-width:100%;height:auto;margin:auto;border:1px solid var(--line);border-radius:6px;background:white}
.reader-figure figcaption{margin-top:6px}.page-preview summary{padding:8px;cursor:pointer;font-size:12px}
.prompt-variable{font-size:.9em;border:1px solid var(--line);border-radius:4px;padding:1px 4px;background:var(--canvas);overflow-wrap:anywhere}
.reader-table-scroll{overflow-x:auto;max-width:100%;margin:12px 0}.reader-table{border-collapse:collapse;width:100%;font:13px/1.6 system-ui}
.reader-table caption{text-align:left;font-weight:600;padding:8px 0}.reader-table td,.reader-table th{border:1px solid var(--line);padding:7px 10px;white-space:pre-wrap;min-width:70px}.reader-table thead,.reader-table:not(.translated-table) tr:first-child{background:var(--canvas);font-weight:600}
${readerSidebarCSS}
@media print{header,.reading-hint,.column-divider{display:none!important}main{margin:0;max-width:none;padding:0}.columns{border:0}.segment{break-inside:avoid}}
</style></head><body data-mode="${initialMode}" data-reader-version="3" data-reader-media="${safeImages.length ? "ready" : "missing"}">
<header><div class="header-inner"><h1 title="${escapeHTML(title)}">${escapeHTML(title)}</h1>
<p class="meta">双语阅读 · ${pages.length} 页 / ${segments.length} 段 · ${escapeHTML(generatedAt)}</p>
<div class="controls" role="toolbar" aria-label="阅读显示模式"><button data-mode="interlinear">上下对照 · 中文在上</button><button data-mode="parallel">左右并排</button><details class="display-menu"><summary>显示</summary><div><button data-mode="translation">仅译文</button><button data-mode="source">仅原文</button></div></details>
<details class="display-menu appearance"><summary>阅读设置</summary><div>
<label>字号 <output id="font-size-value"></output><input id="font-size" aria-label="字号" type="range" min="14" max="24" step="1"></label>
<label>行距 <output id="line-height-value"></output><input id="line-height" aria-label="行距" type="range" min="1.4" max="2.4" step="0.05"></label>
<label>阅读宽度 <output id="reader-width-value"></output><input id="reader-width" aria-label="阅读宽度" type="range" min="760" max="1600" step="20"></label>
<button id="reset-appearance">恢复默认</button></div></details>
${renderReaderOutline(collectReaderHeadings(segments, outline))}</div></div><progress id="reading-progress" max="100" value="0" aria-label="阅读进度"></progress></header>
<main><p class="reading-hint">全文连续滚动阅读，原图按来源页归组；不重建 PDF 原版式。并排模式可拖动中线调宽，双击恢复等宽。<span class="mobile-notice">窄窗口自动上下对照。</span></p>
${mediaNote ? '<p class="reading-hint" role="status">' + escapeHTML(mediaNote) + '</p>' : ""}
<div class="columns"><div class="legend">${translationLeft ? "<span>中文翻译</span><span>Original · English</span>" : "<span>Original · English</span><span>中文翻译</span>"}</div>${rows}
<div class="column-divider" role="separator" tabindex="0" aria-label="调整左右栏宽度" aria-orientation="vertical" aria-valuemin="25" aria-valuemax="75" aria-valuenow="50" title="拖动调整栏宽，双击恢复等宽"></div></div></main>
<script>(${installColumnDivider.toString()})();(${installReadingControls.toString()})();(()=>{const key="codex-bilingual-display-mode";const allowed=new Set(["interlinear","parallel","translation","source"]);const apply=mode=>{if(!allowed.has(mode))return;document.body.dataset.mode=mode;document.querySelector(".display-menu summary").textContent=mode==="translation"?"显示：仅译文":mode==="source"?"显示：仅原文":"显示";for(const button of document.querySelectorAll("button[data-mode]"))button.setAttribute("aria-pressed",String(button.dataset.mode===mode));try{localStorage.setItem(key,mode)}catch(_error){}};for(const button of document.querySelectorAll("button[data-mode]"))button.addEventListener("click",()=>{apply(button.dataset.mode);const menu=button.closest("details");if(menu)menu.open=false;dispatchEvent(new Event("resize"))});let saved="";try{saved=localStorage.getItem(key)||""}catch(_error){}apply(allowed.has(saved)?saved:document.body.dataset.mode)})();</script></body></html>`;
  }

  const api = { MAX_SEGMENT_LENGTH, cleanText, segmentFullText, renderBilingualHTML, bindReaderDocument, collectReaderHeadings, setReaderOutline, restoreReadingLayout, findMediaAnchor, placeReadingMedia };
  global.CodexBilingualPipeline = api;
  if (typeof module !== "undefined") module.exports = api;
}(this));
