<p align="center">
  <img src="addon/content/icons/icon.svg" width="112" alt="Codex Bilingual Reader logo">
</p>

<h1 align="center">Codex Bilingual Reader for Zotero</h1>

<p align="center">在 Zotero 中翻译论文、跨论文提问，把回答留在原文上<br>Translate papers, ask across papers, and annotate answers in Zotero</p>

<p align="center">
  <a href="https://github.com/Mengqi97/codex-bilingual-reader-for-zotero/releases/latest"><img src="https://img.shields.io/github/v/release/Mengqi97/codex-bilingual-reader-for-zotero" alt="Latest release"></a>
  <a href="https://github.com/Mengqi97/codex-bilingual-reader-for-zotero/actions/workflows/ci.yml"><img src="https://github.com/Mengqi97/codex-bilingual-reader-for-zotero/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/Mengqi97/codex-bilingual-reader-for-zotero" alt="MIT license"></a>
</p>

<p align="center"><a href="#中文">简体中文</a> · <a href="#english">English</a></p>

![Codex Bilingual Reader GitHub preview](docs/assets/github-social-preview.png)

## 中文

Codex Bilingual Reader 是一款支持 **Windows 和 macOS** 的 Zotero 桌面插件：生成保排版中英对照 PDF，支持即划即译、单篇／多篇论文问答，以及带证据的文章卡。原始 PDF 不会被修改，翻译结果作为独立附件导入。

当前正式版为 **v1.5.0**，安装兼容范围为 Zotero 8–11。Zotero 10 已有 Windows 实机验证；macOS（Intel / Apple Silicon）已提供环境适配，完整流程及 Zotero 11 的实机验收仍待完成。

> 当前版本仅在 [Release](https://github.com/Mengqi97/codex-bilingual-reader-for-zotero/releases/latest) 发布 XPI；仓库源代码尚未同步到 v1.5.0。请通过安装包体验以下功能，不要将仓库源码快照当作当前发行版。

其中“仅使用选区提问、整篇论文仅手动加入”的说明和截图来自本地 1.5.1 修复，该安装包尚未公开发布；当前可下载正式版仍为 1.5.0。

### 核心功能

- **全文双语翻译**：生成可选择文字的保排版中英对照 PDF，尽量保留图表、公式和版式；支持批量队列、进度、取消和断点续传。
- **即划即译**：默认使用免密钥必应，选中文字立即请求翻译；右侧中文在上、英文在下，独立滚动，不会自动切换到付费模型。
- **单篇／多篇论文问答**：不必先翻译。建议一次 5–10 篇，不设篇数上限；可调整范围、组合划词上下文，并通过论文编号／页码回到证据。支持关闭／低／中／高推理等级。[使用说明](docs/MULTI_PAPER_QA.md)。
- **把回答留在原文上**：确认后保存为指定论文的子笔记，或原选区的高亮／下划线批注；可选预设颜色或自定义色值。
- **文章卡与关联结构**：整理研究领域、问题、方法、结论和局限，展示单篇论文内的“领域 → 问题 → 方法”关系，并保存 JSON、Markdown 和 Zotero 子笔记。
- **阅读足迹**：近 365 天热力图和每日论文／时长日志，支持 Markdown 导出与 JSON 备份；默认关闭，仅在本机记录。[统计规则](docs/READING_HISTORY.md)。
- **沿用自己的模型服务**：支持 Codex CLI、Codex App Server 和 OpenAI 兼容 API（如 OpenAI、DeepSeek）；连接测试、任务日志及服务返回的实际 Token／费用统计集中查看。

### 效果展示

![ActPlan-1K 保排版中英对照 PDF](docs/assets/actplan-bilingual-preview.png)

上图中英文位于左侧，可选择的中文译文位于右侧；图片、公式、表格和页面结构均得到保留。

**即划即译：中文在上，英文在下**

<img src="docs/assets/update-20261130/selection-translation-google.png" width="420" alt="用户提供的Google免密钥划词翻译结果：中文在上、英文在下，支持带入问答或保存译文批注">

无需先全文翻译或准备 PDF 引擎。这张用户提供的实机截图展示 Google 免密钥服务的中英对照结果；默认服务仍为必应。图中的 1.8 秒仅代表这一次请求，不保证其他请求耗时，免费服务也可能限流。可将选区带入问答，或确认保存为译文批注。

<details>
<summary>查看必应划词翻译示例</summary>

<img src="docs/assets/update-20261124/selection-translation.png" width="420" alt="必应免密钥划词翻译的实机结果">

</details>

<details>
<summary>查看新版划词翻译界面与服务选择</summary>

<img src="docs/assets/update-20261128/selection-translation-interface.png" width="420" alt="用户提供的新版划词翻译界面，当前选择Google免密钥服务，选区和译文尚为空">

用户提供的实际界面截图：可选择翻译服务，展开配置与连通测试，并在下方将选区带入问答或设置批注样式、颜色。图中选择的是 Google 免密钥服务，但尚未划选文字，**不代表一次成功翻译或连通测试**；默认服务仍为必应。

</details>

**单篇与多篇联合问答**

进入「问论文」后，可只基于自动加入的划词提问；如需整篇检索，再手动点击「加入文献库所选论文」或「仅检索当前论文」。划词不会自动加入整篇论文。回答用 `[P1 p. 3]`、`[P2 p. 7]` 区分来源，保存子笔记时可指定归属论文；论文较多时提示证据预算，不按篇数拦截。

<details>
<summary>查看单篇问答与推理等级实机截图</summary>

<img src="docs/assets/update-20261124/paper-qa-reasoning.png" width="520" alt="单篇问答界面：多处选区上下文与关闭、低、中、高推理选择">

此图展示单篇选区与推理等级，不是多篇联合回答示例。部分早期截图仍显示旧导航；当前“翻译任务”已移到“翻译设置”旁边。

</details>

**划词提问与原文批注**

![划词独立加入问答上下文，回答可保存为原文批注](docs/assets/update-20261130/selection-qa-annotation.png)

划选 PDF 文字后，选区自动加入右侧「问论文」上下文，可勾选或删除，**不会自动加入或检索整篇论文**。这张实机截图中，整篇论文已选 0 篇，问答仅使用 1 处选区；右侧展示回答和可编辑批注草稿，左侧黄色高亮弹层展示已保存的问答内容。回答可保存为指定论文的子笔记，或确认保存为原选区的高亮／下划线批注，支持自定义颜色。加入上下文不会自动发送问题或写入批注。

<img src="docs/assets/update-20261124/annotation-color-palette.png" width="640" alt="按钮旁的标注颜色浮层：预设颜色与自定义HEX色值">

颜色面板贴着按钮展开，空间不足时向上显示，不再弹出系统取色窗口。

**文章卡：按问题查看领域与方法的关联**

<img src="docs/assets/update-20261130/lotabench-article-card.png" width="520" alt="LoTa-Bench文章卡实机结果：研究领域、研究问题、解决方法与证据页码">

这张用户提供的 LoTa-Bench 实机截图展示了“研究领域 → 如何自动、公平且可复现地评测 LLM 任务规划器 → 对应解决方法”，下方还列出结构化内容与证据页码。不必先全文翻译，也可从原 PDF 索引生成。适合回顾论文、比较研究思路和核对引用；目前展示的是单篇关系，不是跨论文自动知识图。

<details>
<summary>查看另一篇论文的文章卡示例</summary>

<img src="docs/assets/update-20261124/article-connections.png" width="520" alt="视觉上下文学习论文的文章卡关联结构">

</details>

**阅读足迹：热力图与每天读过的论文**

![阅读足迹界面预览，数据为虚构演示](docs/assets/update-20261128/reading-history-demo.png)

上图复用了实际界面和控制器，**使用虚构演示数据，不代表真实阅读记录**。每篇每天累计满 1 分钟计入热力图，不足一分钟仍保留在当天日志；记录只代表阅读活动，不代表已读完。长期实机计时仍待验证。

### 安装

1. 从[最新 GitHub Release](https://github.com/Mengqi97/codex-bilingual-reader-for-zotero/releases/latest)下载 `codex-bilingual-reader.xpi`。
2. 在 Zotero 中打开**工具 → 附加组件**，选择**从文件安装附加组件…**，然后选择下载的 XPI。
3. 打开**工具 → Codex 中英对照设置… → 快速开始**。已有 Codex CLI、运行中的 Ollama（需已下载模型）或 PaperLingo 配置时，可尝试自动配置。首次准备保真 PDF 环境时，Windows 可能下载约 600 MB；macOS 若缺少引擎，请先按下方说明安装。
4. 全文翻译和问答需配置自己的模型服务：选择第三方 API（如 DeepSeek、Gemini 兼容接口或 SiliconFlow），填写 API Key 和模型，点**测试连接**。仅使用划词翻译时，默认必应免密钥，无需配置模型。

本次正式版只发布 XPI，未发布自动更新配置；请手动下载安装。

### 保排版 PDF 配置

**查找 Zotero 配置目录**：打开 **帮助 → 故障排除信息**，找到 **配置文件夹 / Profile Directory**，点击 **打开文件夹 / Show Folder**（不同版本措辞可能略有差异）。PDF 运行目录是该目录下的 `codex-bilingual-runtime`。插件设置中的「手动下载后放哪里？」会显示本机检测到的完整路径和解压结构。

Windows 常见形式为 `%APPDATA%/Zotero/Zotero/Profiles/<随机名称>.default/`；请以 Zotero 当前打开的配置目录为准，不要照抄他人的用户名或随机名称。配置目录通常包含 `prefs.js` 和 `extensions`；包含 `zotero.sqlite` 和 `storage` 的是**数据目录**，两者不是同一个概念。

一键安装完成后，插件会自动填写启动器、PDFMathTranslate 和 Node 路径并执行本地预检；普通用户无需克隆本仓库。已有开发环境或自定义安装位置的用户仍可使用**高级：选择已有工作目录…**或手动填写路径。

Windows 一键安装会对官方下载包执行 SHA-256 校验，并在缺少 Node.js 时安装官方便携版本。macOS 遵循 PDFMathTranslate-next 官方推荐的 uv 安装方式（Python 3.10-3.12）：

```bash
python3 -m pip install uv
uv tool install --python 3.12 pdf2zh-next
```

同时需要可从 `/opt/homebrew/bin`、`/usr/local/bin`、`~/.local/bin` 或 Zotero 设置中指定的 `node`；使用本地 Codex 时还需要已登录的 `codex`。安装后重新打开 Zotero，点击**自动检测/配置 macOS PDF 环境**，插件会识别 `pdf2zh_next`、uv Python、Node 和 Codex 路径并执行预检。已适配 Intel 与 Apple Silicon 路径，完整 macOS 实机端到端验收仍待完成。

PDFMathTranslate-next/BabelDOC 使用 AGPL 许可证，因此它由用户主动安装并作为独立外部引擎运行，MIT 插件不会捆绑或链接其代码。关于调用协议、隐私边界、许可证边界和验收标准，请参阅[保排版 PDF 工作流](docs/PDF_PRESERVATION_WORKFLOW.md)。

### 使用入口与设置

选中论文后，可从以下任一入口启动翻译：

- **工具 → 使用 Codex 生成全文中英对照**
- 论文条目的右键菜单
- Zotero 右侧条目面板中的 **Codex 中英对照** 区域

可通过**编辑 → 设置 → Codex 中英对照**、**工具 → Codex 中英对照设置…**，或右侧面板的**翻译设置**按钮打开配置页面。

单篇右侧面板提供 **双语翻译 / 划词翻译 / 问论文 / 文章卡/知识图**，另有「阅读日志」按钮；多选时提供「双语翻译」和「问论文」。**翻译任务**是双语翻译页内「翻译设置」旁的小按钮，仍可从工具菜单打开。

问答自动建立并复用本地索引；文章卡优先读取长期语料，没有翻译档案时也可使用原 PDF 索引。两者均复用当前配置的 Codex 或 API 模型，不必先全文翻译。阅读足迹从「工具 → 论文阅读记录…」或「阅读日志」进入，首次需手动开启记录。

- **保排版 PDF（默认）**：Codex CLI 使用本地登录和所选推理强度；API 模式支持 OpenAI、DeepSeek 等 Chat Completions 兼容服务。
- **双语阅读页（可选）**：生成或打开连续 HTML 阅读附件，提供上下对照（中文在上）、左右并排、仅译文和仅原文；支持左侧目录及原文页码提示。纯文字阅读无需 PDF 引擎，但不保证原 PDF 版式。
- **默认打开附件**：可选择双击论文时优先打开双语 PDF，或保持 Zotero 默认打开原始 PDF 的行为。
- **测试连接**：只验证翻译服务，不要求 PDF 引擎，也不发送论文正文。仅生成保排版 PDF 才需要单独准备引擎。
- **并排阅读调宽**：拖动中线调整两栏比例，双击恢复等宽；无需重新翻译。
- **阅读页原图**：有可用的本地 PyMuPDF/PDF Python 环境时，打开阅读页会补充图片、表格预览、编号公式原图和整页预览；无需另外点击补图按钮或重新翻译。图内文字不额外翻译，公式原图不是可编辑 LaTeX；复杂文档仍可能存在裁切或顺序问题。
- **划词翻译服务**：选区直接请求所选服务，不查询本地译文缓存。默认必应；火山网页、有道、腾讯 TransMart、MyMemory 也已有免密钥适配与连通测试。Google 网页可能限流；DeepLX、Google API 需填写自己的地址／密钥。CNKI、海词、金山词霸目前仅为兼容代理入口，不能宣传为全部开箱即用。[服务说明](docs/SELECTION_PROVIDERS.md)。

### 典型处理时间

翻译速度取决于 PDF 排版复杂度、网络延迟、模型服务和并发限制。以 DeepSeek API 为例，普通 8 页学术 PDF 通常约需 10 分钟。公式、表格、双栏排版较多或服务繁忙时可能更久；该数值是经验参考，不是性能保证。

### 安全与隐私

使用 Codex CLI 时，文本片段通过用户本地的 Codex 登录提交，插件不会读取或复制 Codex 凭据。使用 API 模式时，API Key 保存在本地 Zotero 首选项中，仅作为 Bearer 凭据发送到用户配置的 Base URL。无论使用哪种方式，论文文本都会发送给所选翻译服务商。

启动器通过标准输入将文档片段传给配置的 Codex 可执行文件（Windows 为 `codex.cmd/codex.exe`，macOS 通常为 `codex`），不会把 PDF 文本拼接到 Shell 命令中。

长期语料保存在 `<Zotero 数据目录>/zotero-research-archive/`，按 PDF SHA-256 区分版本，不写入 API Key；更新或卸载插件不会主动删除。文章卡基于英文原文生成，中文译文仅辅助理解；人工维护的 `card-v1.user.json` 不会被重新生成覆盖。阅读记录默认关闭，只保存在本机，JSON 备份含论文标题；Zotero 文献同步不会自动同步这些本地档案。暂不提供 AI 日报／周报。详见[长期研究档案](docs/RESEARCH_ARCHIVE.md)和[阅读记录隐私说明](docs/READING_HISTORY.md)。

### 已知限制

- 安装范围覆盖 Zotero 8–11；Zotero 11 的完整实机验收尚未完成。
- 扫描型 PDF 不会由本插件执行 OCR，请先在 Zotero 或其他工具中完成 OCR。
- 保排版 PDF 需要单独安装 PDFMathTranslate-next，并具备可用的 Codex CLI 登录或 OpenAI 兼容 API 配置。
- 只有 API 服务返回标准 `usage` 对象时才能显示精确 Token 用量；Codex CLI 当前不提供权威 Token 统计。
- 有效引用可打开对应论文的页面；任意回答句子不能自动精确定位成原文高亮。保存原文批注依赖用户真实划选的坐标，不是模型猜测位置。
- Codex App Server 依赖有效的 `~/.codex/config.toml`；若出现 TOML 解析错误，需要先修复提示的配置行。
- macOS 已提供路径检测、预检和进程启动适配，但完整 PDF 流程仍需在 Apple Silicon／Intel Mac 上实机验收。
- 多篇问答按片段检索证据，不保证全文覆盖；证据不足不等于论文没有相关内容。联合提问的真实付费模型端到端测试、阅读足迹长期计时仍待完成。

### 开发

环境要求：Node.js 20+、Python 3、Zotero 8+。

```powershell
npm run check
npm test
npm run build
```

构建产物位于 `build/codex-bilingual-reader.xpi`。注意：公开仓库代码尚未同步 v1.5.0，当前源码构建不等同于该版本 Release 安装包。

### 致谢与参考项目

本项目在插件架构、交互设计、PDF 保排版流程和兼容接口方面参考或使用了以下优秀开源项目：

- [PDFMathTranslate-next](https://github.com/PDFMathTranslate-next/PDFMathTranslate-next)
- [BabelDOC](https://github.com/funstory-ai/BabelDOC)
- [llm-for-zotero](https://github.com/yilewang/llm-for-zotero)
- [zotero-interlinear](https://github.com/Muanyan-mjq/zotero-interlinear)（四模式交互参考，独立实现）
- [zotero-plugin-template](https://github.com/windingwind/zotero-plugin-template)
- [Translate for Zotero / zotero-pdf-translate](https://github.com/windingwind/zotero-pdf-translate)

感谢这些项目及其贡献者。PDFMathTranslate-next/BabelDOC 作为独立外部 AGPL 引擎运行；所有相关项目仍分别遵循各自的许可证。

---

## English

Codex Bilingual Reader is a Zotero desktop plugin for **Windows and macOS**: preserved-layout bilingual PDFs, instant selected-text translation, single-/cross-paper Q&A, and evidence-linked article cards. Translated documents are imported as separate attachments; original PDFs are not modified.

The current stable release is **v1.5.0**, with installation compatibility for Zotero 8–11. Zotero 10 has been verified on Windows; macOS Intel/Apple Silicon environment support is implemented, while full macOS and Zotero 11 real-device acceptance remains pending.

> v1.5.0 is currently distributed as an XPI in [Releases](https://github.com/Mengqi97/codex-bilingual-reader-for-zotero/releases/latest). Repository source has not yet been synchronized to this version. Use the XPI to try the features below; the source snapshot is not the current release build.

The selection-only Q&A/manual paper-addition workflow and its screenshots show the local 1.5.1 fix, whose XPI is not yet public. The current downloadable stable version remains 1.5.0.

### Core features

- **Full-document bilingual PDFs** — selectable English/Chinese text with preserved figures, formulas and layout where possible; batch queues, progress, cancellation and resumable checkpoints.
- **Instant selected-text translation** — keyless Bing by default, Chinese above English with independent scrolling; no automatic fallback to paid models.
- **Single-/cross-paper Q&A** — no translation prerequisite; 5–10 papers recommended, no fixed count cap. Choose scope, combine excerpts and follow paper/page citations. Off/Low/Medium/High reasoning controls are available. See [usage](docs/MULTI_PAPER_QA.md).
- **Answers on the source** — review and save answers as a child note under a chosen paper or as colored highlights/underlines at the actual selected text.
- **Article cards and connections** — domains, questions, methods, findings and limitations, with within-paper domain → question → method connections; save JSON, Markdown and Zotero child notes.
- **Reading history** — a 365-day heatmap and daily paper/time logs, Markdown export and JSON backup. Off by default and local-only. See [recording rules](docs/READING_HISTORY.md).
- **Your own model services** — Codex CLI, Codex App Server and OpenAI-compatible APIs such as OpenAI and DeepSeek, with connection tests, task logs and actual token/cost reporting when provided by the service.

### Preview

![ActPlan-1K preserved-layout English-Chinese PDF](docs/assets/actplan-bilingual-preview.png)

English is preserved on the left and the translated, selectable Chinese page is placed on the right while figures, formulas, tables, and page geometry remain intact.

**Instant selection translation: Chinese above English**

<img src="docs/assets/update-20261130/selection-translation-google.png" width="420" alt="User-provided Google keyless translation result with Chinese above English and annotation/Q&A actions">

No full-document translation or PDF engine is required. This user-provided screenshot shows a Google keyless translation result; Bing remains the default. The displayed 1.8 seconds describes this request only, not a speed guarantee; free services may rate-limit. Pass the excerpt into Q&A or explicitly save it as a translated annotation.

<details>
<summary>Show a Bing selection-translation example</summary>

<img src="docs/assets/update-20261124/selection-translation.png" width="420" alt="Actual Bing keyless selection-translation result">

</details>

<details>
<summary>Show the updated selection-translation interface and service selector</summary>

<img src="docs/assets/update-20261128/selection-translation-interface.png" width="420" alt="User-provided selection-translation interface with Google selected and no source or translation yet">

This user-provided screenshot shows service selection, expandable configuration/testing, Q&A handoff, annotation style and color controls. Google keyless translation is selected, but no text has been selected: **this is not a successful translation or connection-test result**. Bing remains the default service.

</details>

**Single- and cross-paper questions**

Open Q&A to ask about automatically collected text selections alone. Add papers manually with “加入文献库所选论文” or “仅检索当前论文” only when you want full-paper retrieval; selecting text never adds a whole paper. Follow citations such as `[P1 p. 3]` and `[P2 p. 7]`, and choose the destination paper for saved notes. Larger scopes receive evidence-budget warnings rather than a count block.

<details>
<summary>Show the actual single-paper Q&A and reasoning-level interface</summary>

<img src="docs/assets/update-20261124/paper-qa-reasoning.png" width="520" alt="Actual single-paper Q&A with multiple excerpts and four reasoning levels">

This screenshot shows single-paper context and reasoning controls, not a cross-paper generated answer. Some earlier screenshots retain the old navigation; translation tasks are now beside translation settings.

</details>

**Ask about selected text and annotate the source**

![Selected text independently added to Q&A and an answer saved as a PDF annotation](docs/assets/update-20261130/selection-qa-annotation.png)

PDF selections automatically join Q&A context and can be enabled or removed; **selecting text does not add or retrieve an entire paper**. This actual screenshot shows zero papers selected for full-paper retrieval and one selected excerpt. The right pane contains the answer and editable annotation draft; the yellow highlight's popup on the left shows the saved Q&A content. Save an answer as a child note under a chosen paper or explicitly confirm a custom-colored highlight/underline at the source selection. Collecting context does not automatically submit questions or save annotations.

<img src="docs/assets/update-20261124/annotation-color-palette.png" width="640" alt="Button-anchored annotation palette with preset colors and a custom HEX field">

The palette opens beside its button and flips above it near the window edge, without a separate OS color dialog.

**Article cards: connect domains, questions and methods**

<img src="docs/assets/update-20261130/lotabench-article-card.png" width="520" alt="Actual LoTa-Bench article card with domain/question/method connections and evidence pages">

This user-provided LoTa-Bench screenshot connects research domains to the question of automatic, fair and reproducible LLM task-planner evaluation, then to the proposed methods, with structured details and evidence pages below. Cards can use the original PDF index without a prior full-document translation. Use them to revisit papers, organize ideas and verify sources. These are within-paper connections, not an automatically generated cross-paper knowledge graph.

<details>
<summary>Show an article-card example from another paper</summary>

<img src="docs/assets/update-20261124/article-connections.png" width="520" alt="Article-card connections for a visual in-context learning paper">

</details>

**Reading history: daily activity and papers**

![Reading-history interface preview with fictional sample data](docs/assets/update-20261128/reading-history-demo.png)

This preview uses the actual UI/controller with **fictional demonstration data, not real reading history**. A paper counts toward the heatmap after one cumulative minute per day; shorter visits remain in the daily log. Activity does not imply completion. Long-running real-device timing validation remains pending.

### Installation

1. Download `codex-bilingual-reader.xpi` from the [latest GitHub Release](https://github.com/Mengqi97/codex-bilingual-reader-for-zotero/releases/latest).
2. In Zotero, open **Tools → Add-ons**, choose **Install Add-on From File…**, and select the downloaded XPI.
3. Open **Tools → Codex 中英对照设置… → 快速开始**. Quick setup can discover Codex CLI, a running Ollama instance with a downloaded model, or a PaperLingo configuration. The first Windows PDF setup may download about 600 MB; on macOS, install any missing dependencies as described below.
4. Full-document translation and Q&A require your own model service. Choose an API provider (such as DeepSeek, Gemini's compatibility endpoint, or SiliconFlow), enter your key/model and run **Test connection**. Selection translation alone defaults to keyless Bing and does not require a model setup.

This release attaches only the XPI, without automatic-update metadata. Download and install it manually.

### Preserved-layout PDF setup

**Locate your Zotero profile directory**: Open **Help → Troubleshooting Information**, find **Profile Directory**, and click **Show Folder** (wording may vary by version). The PDF runtime belongs in its `codex-bilingual-runtime` subdirectory. The plugin's manual-install help also displays the detected runtime path and required folder layout.

On Windows, the usual profile location is `%APPDATA%/Zotero/Zotero/Profiles/<random-name>.default/`. Use the current directory shown by Zotero rather than copying another user's path. The profile normally contains `prefs.js` and `extensions`; it is distinct from the **data directory** containing `zotero.sqlite` and `storage`.

After one-click setup, the plugin fills the launcher, PDFMathTranslate, and Node paths and runs a local preflight. Regular users no longer need to clone this repository. Existing development environments and custom installations can still use **高级：选择已有工作目录…** or enter paths manually.

Windows one-click setup verifies official downloads with SHA-256 and installs the official portable Node.js executable when necessary. On macOS, follow PDFMathTranslate-next's officially recommended uv installation path (Python 3.10-3.12):

```bash
python3 -m pip install uv
uv tool install --python 3.12 pdf2zh-next
```

Node must also be available from `/opt/homebrew/bin`, `/usr/local/bin`, `~/.local/bin`, or a path entered in Zotero. Local Codex mode additionally requires a logged-in `codex` executable. Restart Zotero after installation and click **自动检测/配置 macOS PDF 环境**; the plugin detects `pdf2zh_next`, the uv Python environment, Node, and Codex and runs its preflight. Intel and Apple Silicon paths are supported; full macOS real-device end-to-end acceptance remains pending.

PDFMathTranslate-next/BabelDOC is explicitly installed by the user and runs as a separate external AGPL engine; it is not bundled or linked into the MIT plugin. See [the preserved PDF workflow](docs/PDF_PRESERVATION_WORKFLOW.md) for provider contracts, privacy boundaries, license boundaries, and acceptance gates.

### Entry points and settings

With a paper selected, start translation from any of these entries:

- **Tools → 使用 Codex 生成全文中英对照**
- The paper item's context menu
- The **Codex 中英对照** section in Zotero's right-hand item pane

Open settings through **Edit → Settings → Codex 中英对照**, **Tools → Codex 中英对照设置…**, or the **翻译设置** button in the right-hand pane.

For one paper, the pane offers **双语翻译 / 划词翻译 / 问论文 / 文章卡/知识图**, plus a **阅读日志** button. Multi-selection exposes translation and Q&A. **翻译任务** is a compact button beside **翻译设置** inside the translation view, not a top-level tab; it is also available from Tools.

Q&A builds and reuses a local index. Cards prefer archived corpora but can fall back to the original PDF index. Neither requires a prior full-document translation; both use the configured Codex/API backend. Open reading history from Tools → 论文阅读记录… or 阅读日志, then explicitly enable recording.

- **Preserved PDF (default)** — Codex CLI uses the local login and selected reasoning level; API mode supports OpenAI, DeepSeek, and other Chat Completions-compatible providers.
- **Bilingual reading page (optional)** — continuous HTML reading with stacked Chinese-above-English, side-by-side, translation-only and source-only modes, a left outline and source-page hints. Text-only reading needs no PDF engine; the original PDF layout is not guaranteed.
- **Default open attachment** — chooses whether double-clicking a paper prefers its bilingual PDF or retains Zotero's original-PDF behavior.
- **Test connection** — tests only the translation backend, without a PDF engine or a document. Set up the external engine separately for preserved PDF output.
- **Resizable parallel reading** — drag the divider to adjust column widths, or double-click it to reset without retranslating.
- **Original visuals in reading pages** — with a local PyMuPDF/PDF Python runtime, opening a page also updates figures, table previews, numbered-equation crops and page previews, without a separate add-images action or retranslating. Figure text is not translated and equation crops are not editable LaTeX; complex layouts can still have cropping or ordering issues.
- **Selection translation services** — requests go directly to the chosen service, without a local translation-cache search. Bing is the default; Volcengine web, Youdao, TransMart and MyMemory also have keyless adapters and connection tests. Google web may rate-limit; DeepLX/Google API need your configuration. CNKI, Haici and ICIBA are compatible-proxy entries, not native turnkey integrations. See [provider details](docs/SELECTION_PROVIDERS.md).

### Typical processing time

Translation time depends on PDF layout complexity, network latency, model availability, and provider rate limits. As a practical reference, an ordinary eight-page academic PDF typically takes about ten minutes with the DeepSeek API. Formula-heavy, table-heavy, multi-column documents or provider congestion may take longer; this is an observed estimate, not a performance guarantee.

### Security and privacy

With Codex CLI, source fragments are submitted through the user's local Codex login, and the plugin never reads or copies Codex credentials. With API mode, the API key remains in the local Zotero preference profile and is sent only as a Bearer credential to the configured Base URL. In either mode, document text is sent to the selected translation provider.

The launcher sends document fragments through stdin to the configured Codex executable (`codex.cmd/codex.exe` on Windows and normally `codex` on macOS); it never interpolates PDF text into a shell command.

Durable corpora live in `<Zotero data directory>/zotero-research-archive/`, are versioned by PDF SHA-256 and contain no API keys. Updating or uninstalling the add-on does not intentionally delete them. Cards use English source evidence; Chinese is a reading aid, and regeneration preserves `card-v1.user.json`. Reading records are off by default and local-only; JSON backups contain paper titles. Zotero library sync does not automatically synchronize these local archives. AI daily/weekly reports are not provided. See [archive details](docs/RESEARCH_ARCHIVE.md) and [reading-history privacy](docs/READING_HISTORY.md).

### Known limitations

- Installation compatibility covers Zotero 8–11; full Zotero 11 real-device acceptance remains pending.
- Scanned PDFs are not OCRed by this plugin. Run OCR in Zotero or another tool first.
- Preserved PDF output requires a separately installed PDFMathTranslate-next engine and either a valid Codex CLI login or a working OpenAI-compatible API configuration.
- Exact token usage is displayed only when an API provider returns a standard `usage` object. Codex CLI tasks do not currently expose authoritative token counts.
- Valid citations open the corresponding paper's page. Arbitrary answer sentences cannot be automatically mapped to exact source highlights; saved anchored annotations use actual user selections, not model-guessed coordinates.
- The Codex App Server requires a valid `~/.codex/config.toml`. Fix the reported configuration line before retrying if a TOML parse error occurs.
- macOS path discovery, preflight and process launch are supported; full PDF-workflow acceptance on Apple Silicon/Intel hardware remains pending.
- Cross-paper retrieval is excerpt-based and can miss relevant material. Missing evidence does not prove a paper lacks a feature. Paid-model cross-paper end-to-end tests and long-running reading-time validation remain pending.

### Development

Requirements: Node.js 20+, Python 3, and Zotero 8+.

```powershell
npm run check
npm test
npm run build
```

The distributable is `build/codex-bilingual-reader.xpi`. Public repository source has not yet been synchronized to v1.5.0; building that snapshot does not reproduce the current Release package.

### Acknowledgements and references

This project references or builds on the ideas, plugin interactions, preserved-layout workflow, and compatible interfaces of these excellent open-source projects:

- [PDFMathTranslate-next](https://github.com/PDFMathTranslate-next/PDFMathTranslate-next)
- [BabelDOC](https://github.com/funstory-ai/BabelDOC)
- [llm-for-zotero](https://github.com/yilewang/llm-for-zotero)
- [zotero-interlinear](https://github.com/Muanyan-mjq/zotero-interlinear) (interaction reference; implemented independently)
- [zotero-plugin-template](https://github.com/windingwind/zotero-plugin-template)
- [Translate for Zotero / zotero-pdf-translate](https://github.com/windingwind/zotero-pdf-translate)

Many thanks to their maintainers and contributors. PDFMathTranslate-next/BabelDOC remains a separately installed external AGPL engine, and every referenced project continues to be governed by its own license.
