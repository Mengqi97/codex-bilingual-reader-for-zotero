window.addEventListener("DOMContentLoaded", () => {
  const direct = window.arguments?.[0];
  const request = direct?.wrappedJSObject || direct;
  const byID = (id) => document.getElementById("selection-" + id);
  const question = byID("question");
  const comment = byID("comment");
  const ask = byID("ask");
  const save = byID("save");
  const status = byID("status");
  if (!request?.ask) {
    status.textContent = "无法读取 PDF 选区，请重新划选。";
    ask.disabled = true;
    ask.textContent = "思考中…";
    return;
  }
  byID("context").textContent = `第 ${request.pageLabel} 页 · ${request.provider}`;
  const reasoning = byID("reasoning");
  reasoning.value = request.reasoningEffort || "low";
  reasoning.addEventListener("change", () => {
    const provider = request.setReasoningEffort(reasoning.value);
    byID("context").textContent = `第 ${request.pageLabel} 页 · ${provider}`;
  });
  byID("text").textContent = request.text;
  let lastResult;
  const color = CodexAnnotationColorPicker.create(document, request.annotationColor, value => request.setAnnotationColor(value));
  byID("annotation-style").append(color);
  const note = byID("note");
  note.addEventListener("click", async () => {
    if (!lastResult || !comment.value.trim()) return;
    note.disabled = true;
    try {
      await request.saveNote({ ...lastResult, answer: comment.value });
      status.textContent = "已将编辑后的问答内容保存为当前论文的子笔记。";
    } catch (error) { showError(error); }
    finally { note.disabled = false; }
  });
  const showError = (error) => { status.textContent = error.message || String(error); };
  ask.addEventListener("click", async () => {
    if (!question.value.trim()) { status.textContent = "请先输入问题。"; return; }
    ask.disabled = true;
    reasoning.disabled = true;
    byID("result").hidden = true;
    try {
      const result = await request.ask(question.value, (message) => { status.textContent = message; });
      lastResult = result;
      comment.value = `问题：${result.question}\n\n${result.answer}`;
      byID("result").hidden = false;
      save.disabled = false;
      status.textContent = "回答已生成。可编辑下方内容，确认后再保存批注。";
    } catch (error) { showError(error); }
    finally { ask.disabled = false; reasoning.disabled = false; ask.textContent = "提问 ↑"; }
  });
  question.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.shiftKey && !event.isComposing && event.keyCode !== 229) {
      event.preventDefault();
      if (!ask.disabled) ask.click();
    }
  });
  save.addEventListener("click", async () => {
    if (!comment.value.trim()) { status.textContent = "批注内容不能为空。"; return; }
    save.disabled = ask.disabled = true;
    try {
      await request.save(comment.value, byID("annotation-type").value, color.value);
      status.textContent = "已保存为 Zotero 标注，没有改动原 PDF 或已有批注。";
    } catch (error) { showError(error); save.disabled = false; }
    finally { ask.disabled = false; }
  });
}, { once: true });
