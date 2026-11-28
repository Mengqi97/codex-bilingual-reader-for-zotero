# Changelog

## Unreleased

### 2026-11-28 · 本地预览 / Local preview

这些功能已在本地开发包实现，不代表当前 GitHub Release 已包含；源代码和 XPI 的公开发布另行进行。

- **多篇论文联合提问**：建议每次 5–10 篇，不设篇数上限；可调整范围、加入跨论文划词上下文，并按论文／页码引用及指定笔记归属。
- **划词与问答标注**：选区加入提问上下文，回答可经确认保存为子笔记或自定义颜色的高亮／下划线；颜色浮层紧贴按钮，问答支持四档推理等级。
- **阅读足迹（测试版）**：365 天热力图、每日论文及时长日志、Markdown 导出与 JSON 备份。默认关闭，仅本机记录，长期实机计时仍待验证。
- **阅读与界面改进**：完善连续双语阅读页、目录和图表／公式原图展示；“翻译任务”改为“双语翻译 → 翻译设置”旁的小按钮。
- **兼容性**：Zotero 10 已有本机运行验证；Zotero 11 已允许安装，macOS 为 beta，两者仍需完整实机验收。
- **验证**：117 项 JavaScript 测试通过，Python 回归测试 7 项通过、1 项手动测试跳过。未对联合提问执行真实付费模型端到端测试。

Implemented in local development builds; not yet included in the current public GitHub Release. Source/XPI publication is separate.

- Cross-paper Q&A without a fixed count cap (5–10 recommended), selectable scope, selected-text context, paper/page citations and explicit note destinations.
- Selected-text translation and Q&A annotations, custom-color highlights/underlines, anchored color palettes and Off/Low/Medium/High reasoning controls.
- Opt-in, local-only reading heatmap and daily paper/time logs, with Markdown export and JSON backup; long-running real-device timing validation remains pending.
- Richer bilingual reading and a compact translation-task button beside translation settings.
- Zotero 10 verified locally; Zotero 11 installation allowed and macOS support beta, with full real-device acceptance still pending.
- 117 JavaScript tests pass; Python regression: 7 pass, 1 manual test skipped. No paid-model cross-paper end-to-end test performed.

## 1.3.71 - 2026-08-17

- Generate selectable preserved-layout English/Chinese PDFs and import them into Zotero.
- Translate with local Codex CLI or OpenAI-compatible APIs including OpenAI and DeepSeek.
- Batch selected papers with running and waiting task states, cancellation, checkpoints, and resumable translation.
- Track page/fragment progress, elapsed time, actual API token usage, and configurable cost.
- Add Zotero Tools, context-menu, and right-pane integrations with bilingual-PDF preview and center-gap adjustment.

