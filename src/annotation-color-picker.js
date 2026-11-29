(function (global) {
  "use strict";

  function position(anchor, panel, viewport) {
    const gap = 8;
    return {
      left: Math.max(gap, Math.min(anchor.left, viewport.width - panel.width - gap)),
      top: Math.max(gap, Math.min(
        anchor.bottom + gap + panel.height <= viewport.height - gap
          ? anchor.bottom + gap : anchor.top - panel.height - gap,
        viewport.height - panel.height - gap,
      )),
    };
  }

  function create(doc, initialValue = "#ffd400", onChange = () => {}) {
    const wrapper = doc.createElement("span");
    wrapper.style.cssText = "display:inline-flex;align-items:center;";
    let value = /^#[0-9a-f]{6}$/i.test(initialValue) ? initialValue.toLowerCase() : "#ffd400";
    const trigger = doc.createElement("button"); trigger.type = "button";
    trigger.setAttribute("aria-label", "批注颜色");
    trigger.setAttribute("aria-haspopup", "dialog");
    trigger.setAttribute("aria-expanded", "false");
    trigger.style.cssText = "display:inline-flex;align-items:center;gap:6px;border:1px solid var(--cb-border,var(--border-color,#e5e4df));border-radius:9px;padding:6px 9px;background:var(--cb-surface,var(--material-background,Canvas));color:inherit;font:inherit;cursor:pointer;";
    const chip = doc.createElement("span");
    chip.style.cssText = "width:16px;height:16px;border-radius:5px;border:1px solid #0003;";
    trigger.append(chip, "颜色");
    const panel = doc.createElement("div"); panel.className = "cbr-annotation-color-popover";
    panel.setAttribute("role", "dialog"); panel.setAttribute("aria-label", "选择批注颜色");
    panel.hidden = true;
    panel.style.cssText = "position:fixed;z-index:2147483647;box-sizing:border-box;width:272px;max-width:calc(100vw - 16px);max-height:calc(100vh - 16px);overflow:auto;padding:14px;border:1px solid var(--cb-border,var(--border-color,#e5e4df));border-radius:16px;background:var(--cb-surface,var(--material-background,Canvas));color:var(--cb-text,var(--fill-primary,CanvasText));box-shadow:0 8px 32px #0002;font:13px system-ui,-apple-system,Segoe UI,sans-serif;";
    const title = doc.createElement("strong"); title.textContent = "批注颜色";
    const palette = doc.createElement("div");
    palette.style.cssText = "display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin:12px 0;";
    const swatches = [];
    const customLabel = doc.createElement("label"); customLabel.textContent = "自定义色值 ";
    customLabel.style.cssText = "display:flex;align-items:center;gap:8px;white-space:nowrap;";
    const custom = doc.createElement("input"); custom.type = "text"; custom.maxLength = 7;
    custom.setAttribute("aria-label", "自定义批注颜色 HEX");
    custom.style.cssText = "min-width:0;width:100%;box-sizing:border-box;padding:7px 9px;border:1px solid var(--cb-border,var(--border-color,#e5e4df));border-radius:9px;background:var(--cb-surface,var(--material-background,Canvas));color:inherit;font:inherit;";
    const apply = doc.createElement("button"); apply.type = "button"; apply.textContent = "应用";
    apply.style.cssText = "margin-top:10px;padding:7px 14px;border:0;border-radius:20px;background:var(--cb-action,var(--fill-primary,#292925));color:var(--cb-action-text,var(--material-background,#fff));font:inherit;cursor:pointer;";
    const hint = doc.createElement("small"); hint.setAttribute("role", "status");
    const defaultHint = "输入 #RRGGBB；选色不会直接保存批注。";
    hint.style.cssText = "display:block;margin-top:10px;color:var(--cb-muted,var(--fill-secondary,#74746d));line-height:1.5;";
    const update = () => {
      chip.style.background = value; trigger.title = `批注颜色 ${value}`; custom.value = value;
      for (const swatch of swatches) {
        const selected = swatch.dataset.color === value;
        swatch.setAttribute("aria-pressed", String(selected));
        swatch.style.boxShadow = selected ? "0 0 0 2px Canvas,0 0 0 4px var(--cb-text,var(--fill-primary,CanvasText))" : "none";
      }
    };
    const win = doc.defaultView;
    let observer;
    const reposition = () => {
      const next = position(trigger.getBoundingClientRect(), panel.getBoundingClientRect(), { width: win.innerWidth, height: win.innerHeight });
      panel.style.left = `${next.left}px`; panel.style.top = `${next.top}px`;
    };
    const close = (restoreFocus = false) => {
      panel.hidden = true; trigger.setAttribute("aria-expanded", "false");
      doc.removeEventListener("pointerdown", outside, true);
      doc.removeEventListener("keydown", keydown, true);
      doc.removeEventListener("scroll", reposition, true);
      win.removeEventListener("resize", reposition);
      observer?.disconnect(); observer = null;
      if (restoreFocus && trigger.isConnected) trigger.focus();
    };
    const outside = event => { if (!wrapper.contains(event.target)) close(); };
    const keydown = event => {
      if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); close(true); }
      if (event.key === "Tab" && panel.contains(doc.activeElement)) {
        const first = swatches[0];
        if (event.shiftKey && doc.activeElement === first) { event.preventDefault(); apply.focus(); }
        else if (!event.shiftKey && doc.activeElement === apply) { event.preventDefault(); first.focus(); }
      }
    };
    const choose = next => { value = next.toLowerCase(); update(); onChange(value); close(true); };
    for (const [hex, name] of [["#ffd400", "黄色"], ["#ff6666", "红色"], ["#f19837", "橙色"], ["#5fb236", "绿色"], ["#2ea8e5", "蓝色"], ["#a28ae5", "紫色"], ["#e56eee", "粉色"], ["#aaaaaa", "灰色"]]) {
      const swatch = doc.createElement("button"); swatch.type = "button"; swatch.dataset.color = hex;
      swatch.title = name; swatch.setAttribute("aria-label", name);
      swatch.style.cssText = `height:32px;border-radius:9px;border:1px solid #0003;background:${hex};cursor:pointer;`;
      swatch.addEventListener("click", () => choose(hex));
      swatches.push(swatch); palette.append(swatch);
    }
    custom.addEventListener("input", () => { custom.removeAttribute("aria-invalid"); hint.textContent = defaultHint; });
    const applyCustom = () => {
      if (/^#[0-9a-f]{6}$/i.test(custom.value.trim())) choose(custom.value.trim());
      else { custom.setAttribute("aria-invalid", "true"); hint.textContent = "请输入完整的十六进制颜色，例如 #ffd400。"; custom.focus(); }
    };
    apply.addEventListener("click", applyCustom);
    custom.addEventListener("keydown", event => { if (event.key === "Enter" && !event.isComposing) { event.preventDefault(); applyCustom(); } });
    customLabel.append(custom); panel.append(title, palette, customLabel, apply, hint);
    trigger.addEventListener("click", () => {
      if (!panel.hidden) { close(); return; }
      update(); custom.removeAttribute("aria-invalid"); hint.textContent = defaultHint;
      panel.hidden = false; trigger.setAttribute("aria-expanded", "true"); reposition();
      doc.addEventListener("pointerdown", outside, true);
      doc.addEventListener("keydown", keydown, true);
      doc.addEventListener("scroll", reposition, true);
      win.addEventListener("resize", reposition);
      observer = new win.MutationObserver(() => { if (!wrapper.isConnected) close(); });
      observer.observe(doc.documentElement, { childList: true, subtree: true });
      (swatches.find(swatch => swatch.dataset.color === value) || custom).focus();
    });
    wrapper.append(trigger, panel); update();
    Object.defineProperty(wrapper, "value", { get: () => value });
    return wrapper;
  }

  const api = { create, position };
  if (typeof module === "object" && module.exports) module.exports = api;
  global.CodexAnnotationColorPicker = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
