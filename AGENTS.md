# Gemini Paper Studio — Google AI 套件 & Gemini 4 论文讲解视频工作室

本仓库是全 Google AI 栈驱动的学术论文讲解视频与创意影片工作区，原生面向 **Google Antigravity（App / IDE）** 与 **`agy` CLI**，由 **Gemini 4** 统一驱动。

## 1. 核心能力与技能路由

- **论文 → 讲解方案 + 讲解视频**（输入本地 PDF、arXiv ID、DOI、PMID、标题或论文链接）：
  立即读取并执行 `.agents/skills/paper-video-google/SKILL.md`（v4 讲课标准 + Scientific Literature 溯源核查 + Google AI 套件）。
- **科学文献获取、结构化数据溯源与引文核查**（已安装官方 `Scientific Literature` 插件）：
  - `paper-finder`：按 DOI / arXiv / PMID / PMCID / 标题检索并下载开放获取全文 PDF 与补充材料。
  - `paper-processing`：把 PDF 与表格补充材料分解为带归一化坐标的 `paper_manifest.json`、300 PPI 裁剪图和逐页文本。
  - `dataset-curator` + `curated-dataset-viewer`：从论文正文、图表、补充表格中提取关键实验指标与逐字出处（含 `provenance` 边界框验证），在侧栏视图中一键跳回原文核验。
  - `citation-checker` + `citation-check-viewer`：对论文原稿的参考文献存在性（CrossRef / OpenAlex）和正文引文支撑度做两级审计。
- **Google Flow 图像 / 视频生成（Google AI Ultra 订阅额度）**：
  需要调用 Nano Banana Pro 出图、Veo 3.1 Lite 或 Gemini Omni 1.2 Flash 出视频时，先读取 `.agents/skills/flow-video/SKILL.md`。
- **Gemini API 官方插件（已安装 `gemini-api` 2.9.0）**：
  需要调用 Gemini Interactions API、Omni Flash API、Live API、Genie 4 交互世界或 Gemini API CLI 时，直接调用该插件内技能（`gemini-api-cli`、`gemini-api-dev`、`gemini-omni-flash-api`、`gemini-live-api-dev`、`genie-4-live-world`）。
- **企业宣传片 Google 版工作流**：参考 `工作流-Google版.md` 与 `novaframe/`。

## 2. Google AI 套件分工（全栈）

| 环节 | 工具 / 服务 | 额度 / 通道 |
|---|---|---|
| 总编导、写稿、核查、搭建、3D、多代理编排 | **Gemini 4**（Antigravity / `agy` CLI / `paper-studio/tools/argon.py`） | Antigravity / Google AI Ultra 订阅 |
| 论文抓取、图表拆解、数据溯源、引文审计 | **Scientific Literature 插件**（`paper-finder` / `paper-processing` / `dataset-curator` / `citation-checker`）+ `paper-studio/tools/ingest_paper.py` | 本地 `uv` + 开放学术库 + Antigravity |
| 讲课配音 | **Gemini TTS**（`paper-studio/tools/tts_v4.py`，默认 `gemini-3.8-flash-tts`，按 `para` 整段合成） | Vertex AI（经 `gemini_api.py` 记账） |
| 背景配乐 | **Lyria**（Google AI Ultra Flow Music / `paper-studio/tools/lyria.py` / `assets/music/v4/`） | Flow Music 订阅 / Vertex |
| 关键帧 / AI 物件图标 / 动态镜头 | **Nano Banana Pro**（`scripts/flowvideo/fv.sh image t2i` / `paper-studio/tools/icon_set.py`）、**Veo 3.1 / Omni 1.2**（`fv.sh video`） | Flow Ultra 订阅 / Vertex |
| 矢量 + 3D 渲染与混音 | `paper-studio/engine/render.mjs`（v4 MechSet 2D + World3D + Chart）+ `paper-studio/tools/finish.py --mix v4` | 本机 Chromium GPU（直接并行执行，无排队冷却） |
| 音视频多模态质检与封面包装 | **Gemini Review**（`paper-studio/tools/gemini_review.py` `audio`/`stills`/`film`）+ `qc_video.py` + `cover.py` | Vertex AI + 本机视觉环境 |

## 3. 硬性护栏（不可违反）

1. **预算与授权**：
   - 所有 Gemini / Vertex API 调用必须经过 `paper-studio/tools/gemini_api.py`（和主仓库共用花费账本与上限；批量花钱前先跑 `python3 paper-studio/tools/gemini_api.py spent` 查看余额）。
   - 调用 Google Flow 生成视频（消耗 Ultra AI credits）前，必须先 `scripts/flowvideo/fv.sh quote ...` 报价并获用户明确同意；Flow 出图（Nano Banana）和查余额不花额度。
2. **学术忠实与可溯源**：
   - 只讲论文说过的事实，数字、单位、范围、比较对象和归属必须可回到 `paper.pdf`（推荐先用 `dataset-curator` + `verify_provenance.py` 固定核心数据表 `facts.curated.json`）。
   - 示意画面一律标注 `schematic`；绝不编造论文中没有的数字、评价或引文；不加「首次 / 颠覆 / 彻底 / 超越人类」等原文没有的程度词。
3. **本机资源与并行交付**：
   - 本仓库中所有对齐、渲染、混音与质检命令（`vo_align.py`、`render.mjs --pipe`、`finish.py`、`qc_video.py`）直接执行、按需并行，不再走串行锁或 60 秒降温等待（`scripts/heavy.sh` 保留为直接透传包装以兼容旧调用）。
   - 抽帧检查每批 ≤ 12 帧；不覆盖已交付成片（除非用户明确要求 `--force`）。
4. **文件边界与隐私**：
   - 软链接指向父仓库的共享只读资源（`.tools`、`node_modules`、`scripts/gtv2`、`scripts/gametheory`、`assets/{fonts,music,sfx-lib,icons}`）只读使用，不要修改父仓库里的已有成片或引擎文件。
   - 除用户主动为学术 polite-pool 配置的 `~/.env` 凭据外，发往外部 API / `agy` / 论文下载的请求中禁止包含用户的个人邮箱、姓名或敏感本地路径。
   - 绝对不要用普通 Chrome 或 Playwright 直接打开 `~/Library/Application Support/gflow-cli/profile_*`（会破坏 gflow cookie 加密）。

## 4. 快速命令速查

- **一键入库论文**（支持本地 PDF / arXiv ID / DOI / PMID / URL / 标题）：
  `python3 paper-studio/tools/ingest_paper.py "<论文链接或PDF或ID>" --short <短名> [--decompose]`
- **终端 CLI 一键跑 Gemini 4 论文转视频**：
  `scripts/paper2video.sh "<论文链接或PDF或ID>" [--short <短名>] [--plan-only] [--audit-citations] [--auto]`
- **查花费账本**：`python3 paper-studio/tools/gemini_api.py spent`
- **查 v4 制作规范**：`paper-studio/速查卡.md`、`paper-studio/讲课文案卡.md`、`paper-studio/画面语法-v4.md`、`paper-studio/声音卡-v4.md`、`paper-studio/包装卡.md`
