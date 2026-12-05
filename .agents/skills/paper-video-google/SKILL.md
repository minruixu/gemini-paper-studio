---
name: paper-video-google
description: >-
  把任意学术论文（本地 PDF、arXiv ID、DOI、PMID、论文链接或标题）转化为完整的中文讲解方案与 v4 讲课风格讲解视频，全程由 Gemini 4 驱动，整合 DeepMind Scientific Literature 插件（Paper Finder、Paper Processing、Dataset Curator + 溯源视图、Citation Checker + 引文审计视图）与 Google AI Ultra / Vertex 全套件（Gemini TTS、Lyria、Nano Banana Pro、Veo/Omni、Gemini Review）及 paper-studio 矢量/3D 引擎。Use when the user provides a paper PDF, arXiv ID, DOI, URL, or title and asks to turn it into an explainer video, generate a lecture plan/script, or run/revise a paper-studio film in Antigravity or agy CLI.
---

# 论文 → 中文讲解视频（Gemini 4 + Scientific Literature + Google AI 套件）

用中文与用户沟通。所有命令默认在项目根目录 `<repo-root>` 执行。

## 必读速查与细则（按阶段按需读取，不要一次全读）

| 阶段 | 先读文档 |
|---|---|
| 全局命令与 v4 参数 | `paper-studio/速查卡.md`（重点读底部 `v4` 一节） |
| 写讲解方案与讲课体脚本 | `paper-studio/讲课文案卡.md`、`references/01-内容与忠实.md`、`references/02-开场结论句.md` |
| 搭建 2D 机制布景 & 图表 | `paper-studio/画面语法-v4.md`、`paper-studio/engine/v4/图表速查.md`、`references/04-视觉底线.md` |
| 搭建 3D 论文舞台 | `paper-studio/engine/v4/3D速查.md`、`references/03-方法与3D舞台.md`、`references/06-踩坑.md` |
| 配音、混音与质检 | `paper-studio/声音卡-v4.md`、`references/05-质检闸门.md` |
| 封面、标题与简介包装 | `paper-studio/包装卡.md` |
| Google AI 视觉素材 | `.agents/skills/flow-video/SKILL.md`、`paper-studio/upgrade-v4/vertex/AI图标卡.md` |

## Gemini Paper Studio 实时看板（每次任务必启）

开始论文任务时，先确保本地可视化看板 `studio-app/server.py` 在 `8765` 端口运行，并向用户给出实时访问链接 `http://127.0.0.1:8765/?run=<run_id>`：

```bash
curl --noproxy 127.0.0.1,localhost -sf http://127.0.0.1:8765/api/health >/dev/null || nohup python3 studio-app/server.py --port 8765 > studio-app/server.log 2>&1 &
python3 studio-app/tracker.py init <run_id> --paper-input "<输入>" --paper-dir "paper-studio/papers/<id>" --title "<标题>"
```

在 6 个阶段（`ingest` / `curate` / `script` / `voice` / `visual` / `export`）推进时，随时用 `studio-app/tracker.py` 上报状态、产物与日志：

- 更新阶段：`python3 studio-app/tracker.py stage <run_id> <stage_id> --status <running|done|error> --summary "<摘要>" [--metrics-json '{"k": 1}']`
- 登记产物：`python3 studio-app/tracker.py artifact <run_id> <stage_id> --kind <pdf|manifest|facts|plan|script|check|audio|stills|video|srt|cover> --path "<relpath>" [--label "<名称>"]`
- 追加日志：`python3 studio-app/tracker.py log <run_id> <stage_id> "<说明>"`
- 成片交付：`python3 studio-app/tracker.py complete <run_id> --video "<mp4 relpath>" --srt "<srt relpath>" --duration <秒>`

---

## 阶段 0：论文获取、深度拆解与结构化数据溯源（Scientific Literature）

### 0.1 统一入库（支持任意论文输入）

- **模糊/自然语言输入先解析确认**：若用户提供的是自由描述、模糊标题或可能存在多篇候选的检索词，先用 `python3 studio-app/resolver.py "<用户输入>"`（或在 Web 看板「+ New Paper Job」经 `POST /api/runs/resolve` / Scientific Literature `paper-finder`）解析出候选论文的标题、作者、年份及 PDF/HTML 原文链接，待用户确认具体论文后再执行入库与全流程视频生成。

用户输入本地 PDF、arXiv ID、arXiv/Nature/Science/OpenReview 等链接、DOI、PMID、PMCID 或论文标题时，先运行统一入库脚本：

```bash
python3 paper-studio/tools/ingest_paper.py "<用户输入>" --short <短名> --decompose
```

- 短名未指定时，取论文系统/方法名小写字母数字（如 DuoDiscover → `duodiscover`）。
- 脚本会自动完成：
  1. **下载 / 定位 PDF**：本地 PDF 直接复制；arXiv ID / PDF URL 直接下载；DOI / PMID / 标题 / 出版商网页链接自动通过 `uv run` 调用 Scientific Literature 插件的 **`paper-finder`** (`get_papers.py`) 获取开放获取全文 PDF 与补充材料（遵守 rate limit；如遇付费墙无法获取则明确告知用户并请其提供本地 PDF，绝不使用影子库）。
  2. **生成渲染 kit**：写出 `paper-studio/papers/<id>/{paper.pdf, source.json, paper.txt, kit/}`（矢量 SVG、逐词坐标 `words/pN.json`、缩略图 `thumbs/`）。若 PDF 页面有旋转导致 `pdf_kit.py` 断言失败，先用 PyMuPDF 去旋转再重跑。
  3. **深度结构化拆解（`--decompose`）**：同步调用 Scientific Literature 的 **`paper-processing`** (`process_paper.py`) 输出 `paper-studio/papers/<id>/processed/`（`paper_manifest.json`、300 PPI 裁剪图表 PNG、表格结构与归一化 `[0,1]` 坐标框）。

### 0.2 核心数据可溯源抽取（Dataset Curator）

为了保证讲解方案、口播数字和结果图表 **100% 忠实于原文且可一键核验**，在写稿前按 `dataset-curator` 规范把论文的关键实验指标、基线对比、核心参数和作者原话结论句抽成 `paper-studio/papers/<id>/facts.curated.raw.json`：

- 每条记录必须包含 `metric`、`value`、`unit`、`baseline_or_scope`、`section_role`（`opening_candidate|abstract|method|result`）以及带 `target_text` 与 `page_number`（或 `table_locator`）的 `provenance` 对象。
- 运行 Scientific Literature 的确定性溯源验证脚本生成最终 `facts.curated.json`：

```bash
uv run ~/.gemini/config/plugins/scientific-literature/skills/dataset_curator/scripts/verify_provenance.py \
  --input-json paper-studio/papers/<id>/facts.curated.raw.json \
  --output-json paper-studio/papers/<id>/facts.curated.json \
  --paper-directory paper-studio/papers/<id>
```

- 在 Antigravity App 中工作时，可调用 `curated-dataset-viewer` 打开 `facts.curated.json`，让用户在侧栏点击任意关键数字直接跳回 PDF 对应页的高亮框核验。

---

## 阶段 1：讲解方案（`plan.md`）与讲课体脚本（`script.json`，Gemini 4 v4 标准）

按 `paper-studio/讲课文案卡.md` + `references/01–02` 撰写，全部由 **Gemini 4** 完成：

1. **一页讲解方案 `paper-studio/papers/<id>/plan.md`**：
   - **开场 3 候选**：必须是作者原话的领域结论句（积极正面、不加原文没有的程度词），注明英文原句、页码、压缩中文版（不带逗号 ≤12 字 / 带逗号 ≤10 字，2.2 秒内说完）。
   - **v4 讲课线**：按「抛问题 → 给直觉 → 拆机制（每步讲清解决什么/怎么做/为什么有效）→ 关键结果与对比条件 → 15–25 s 复述作者结论（带归属）」组织章节。
   - **视觉与 Google AI 资产规划**：逐章列出 MechSet 2D 机制配方（R1–R9）、1–3 段 World3D 论文舞台对应表（先用 `.tools/pdf/bin/python -I paper-studio/tools/page_geom.py paper-studio/papers/<id> <页>` 验证方框坐标）、结果图表分组、语义色表，以及是否需要 Nano Banana Pro / `icon_set.py` 生成通用概念图标或 Flow 镜头。
2. **讲课体脚本 `paper-studio/papers/<id>/script.json`**：
   - 顶层必填：`paper`、`style: "lecture-v4"`、`tempo: 1.0`、`lead: 0.15`、`palette`、`lines`。
   - 每句必填：`id`、`scene`、`para`（同段相邻句连成整段送 Gemini TTS）、`text`（字幕，阿拉伯数字）、`say`（口播：数字汉字、缩写拆字母空格、无括号/冒号/斜杠）、`ev`（页/节/图/Abstract sN；数字句附原文短句）、`gap`（≤0.45）；按需加 `emph`、`read`、`chips`。
3. **机械检查 + Gemini 4 交叉打磨（替代 Codex）**：
   - `python3 paper-studio/tools/lint_script.py paper-studio/papers/<id>` → 必须 **0 ERROR**。
   - `python3 paper-studio/tools/argon.py fields paper-studio/papers/<id>/script.json` → 验证 `para` / `emph`。
   - **Gemini 4 观众视角审稿 & 润色**：
     - `python3 paper-studio/tools/argon.py review paper-studio/papers/<id> --model gemini-4-neon-high`
     - 如需跨模型二审（原 Codex 位），改用更高精度模型交叉核查：`python3 paper-studio/tools/argon.py review paper-studio/papers/<id> --model gemini-4-carbon-high`
     - `python3 paper-studio/tools/argon.py polish paper-studio/papers/<id>`（只合并机械核对通过且未改变事实的改法，拒收广告腔和程度词）。
   - **事实核查与可选引文审计**：
     - 逐句对照 `paper.txt` 和 `facts.curated.json` 写出 `paper-studio/papers/<id>/核查.md`（先备份 `script.before-check.json`，把事实错误修回 `script.json` 再重跑 `lint_script.py`）。
     - 若用户开启 `--audit-citations` 或论文引用了关键外部结论：调用 Scientific Literature 的 **`citation-checker`**（随后按 `citation-check-viewer` 加载视图）审计论文参考文献真伪与关键引文支撑度，对存在 `MAJOR_INCONSISTENCY` 或无支撑的二手引述在讲稿中加限定或剔除。
   - 预生成平台标题与简介草稿：`python3 paper-studio/tools/argon.py titles paper-studio/papers/<id>`。

> **停顿点（`--plan-only` 或用户先看方案时）**：在此汇报 `plan.md`、开场句候选、估算时长、`facts.curated.json` 与 `核查.md` 摘要，待用户确认后再进入配音与渲染。

---

## 阶段 2：配音与配乐（Gemini TTS + Lyria）

先检查预算：`python3 paper-studio/tools/gemini_api.py spent`。

1. **Gemini TTS 整段配音**（云端，不占本机 heavy 槽）：
   ```bash
   # 先 dry-run 看分段和预估费用
   .tools/sound/bin/python -I paper-studio/tools/tts_v4.py paper-studio/papers/<id> --dry-run
   # 正式合成（默认男声 local-tts/lecture-v4/voice.json；女声加 --voice local-tts/lecture-v4/voice-female.json）
   .tools/sound/bin/python -I paper-studio/tools/tts_v4.py paper-studio/papers/<id>
   ```
2. **逐字对齐 + 爆音清理 + 开场闸门**：
   ```bash
   .tools/asr/bin/python scripts/gametheory/vo_align.py paper-studio/papers/<id>/vo
   python3 paper-studio/tools/click_scan.py paper-studio/papers/<id>/vo --fix
   python3 paper-studio/tools/check_open.py paper-studio/papers/<id>
   ```
3. **Gemini 听音质检**：
   ```bash
   python3 paper-studio/tools/gemini_review.py audio paper-studio/papers/<id>/vo/vo.wav \
     --script paper-studio/papers/<id>/script.json
   ```
   读音不稳的专名写入 `paper-studio/papers/<id>/tts_lexicon.json`，确认念错的句子用 `tts_v4.py <dir> --redo ID1,ID2` 单句重配后再对齐。
4. **Lyria 配乐**：
   - 默认直接使用 `assets/music/v4/` + `paper-studio/tools/mix-v4.json` 的角色分轨底乐（lecture / mechanism / result）。
   - 如需为本篇定制新配乐：使用 Google AI Ultra Flow Music（Lyria 3.5，提示词写明 `Instrumental only, no vocals` 与 BPM/情绪），或开通计费后经 `paper-studio/tools/lyria.py` 生成。

---

## 阶段 3：画面搭建（MechSet 2D + World3D + Google 视觉资产）

1. **并行模块搭建**：
   - 先由主代理或第一个子代理复制 `paper-studio/templates/film.js` 为 `paper-studio/papers/<id>/film.js`，填好顶部 `FILM` 块并写出 `seg/open.js`（第 0 帧即呈现开场结论大字 ≥96 px + 英文原句出处，不淡入）。
   - 其余 2D 章节模块（`seg/*.js`，按 `画面语法-v4.md` 的 MechSet 配方 + `engine/v4/chart*.js`）和 1–3 个 3D 舞台模块（`seg/*3d.js`，用 `engine/v4/world3d.js` 的 `World3D`）通过 `invoke_subagent` 或 `run_workflow`（见 `.agents/workflows/paper_video_v4.py`）并行编写。
2. **按需调用 Google 图像 / 视频素材**：
   - **通用概念图标**：优先复用 `assets/icons/v4/`；缺图标时用 `python3 paper-studio/tools/icon_set.py make <库名> --spec spec.json`（Vertex Gemini Image）或 `scripts/flowvideo/fv.sh image t2i "<prompt>" --model nano-pro --aspect 16:9`（Nano Banana Pro，不花 Flow 额度）。使用 AI 图标的画面角标标注「图标 AI 生成」。
   - **AI 动态镜头（可选）**：核心机制演示优先用确定性矢量/3D 引擎（保证论文文字、符号、箭头零乱码）；仅在开场氛围空镜或宏观场景确有需要且用户明确同意花 Flow 额度时，按 `.agents/skills/flow-video/SKILL.md` 先 `fv.sh quote` 再调用 `veo-lite` / `omni-1.2-flash`。
3. **整片集成、抽帧与预检**：
   ```bash
   node paper-studio/engine/render.mjs --film papers/<id>/film.js --vo vo
   python3 paper-studio/tools/check_cues.py paper-studio/papers/<id>/film.js
   nice -n 10 node paper-studio/engine/render.mjs --film papers/<id>/film.js --vo vo \
     --stills t1,t2,...,t12 --sheet --out paper-studio/previews/<id>/check/s
   python3 paper-studio/tools/gemini_review.py stills paper-studio/previews/<id>/check/s-sheet.png --hard-only
   python3 paper-studio/tools/preflight.py paper-studio/papers/<id>
   ```
   确保 `preflight.py` 退出码为 0、3D 交接帧 PSNR ≥ 28 dB、无主舞台空洞（主体 ≥ 35% 面积）与常驻光带。

---

## 阶段 4：渲染、混音、Gemini 整片验收与包装

1. **渲染视频轨（直接执行，无需冷却排队）**：
   ```bash
   node paper-studio/engine/render.mjs \
     --film papers/<id>/film.js --vo vo \
     --pipe paper-studio/exports/<id>/video-v1.mp4 --preset slow --blur 6
   ```
2. **v4 讲课混音 + 响度质检 + 封装 MP4/SRT**：
   ```bash
   .tools/sound/bin/python paper-studio/tools/finish.py \
     paper-studio/papers/<id> \
     --video paper-studio/exports/<id>/video-v1.mp4 \
     --out paper-studio/exports/<id>/<短名>-论文讲解-v1.mp4 --mix v4
   ```
   （要求 −14 LUFS ±1，真峰值 ≤ −1.5 dBTP；音频质检失败会自动非零退出、不出片。）
3. **画面质检 + Gemini 多模态看片验收**：
   ```bash
   python3 paper-studio/tools/qc_video.py paper-studio/exports/<id>/<短名>-论文讲解-v1.mp4 \
     --md paper-studio/exports/<id>/<短名>-论文讲解-v1-qc.md \
     --json paper-studio/exports/<id>/<短名>-论文讲解-v1-qc.json
   python3 paper-studio/tools/check_open.py paper-studio/papers/<id> \
     --video paper-studio/exports/<id>/<短名>-论文讲解-v1.mp4 \
     --sheet paper-studio/exports/<id>/<短名>-论文讲解-v1-open.png
   python3 paper-studio/tools/gemini_review.py film paper-studio/exports/<id>/<短名>-论文讲解-v1.mp4 \
     --script paper-studio/papers/<id>/script.json \
     --out paper-studio/exports/<id>/<短名>-论文讲解-v1-gemini.md
   ```
   核对 Gemini 报告的每条硬伤（抽帧确认），成立的写入 `papers/<id>/qc.md`「必须修」并派回对应模块返工出 `v2`（最多 2 轮）。
4. **封面与平台包装**：
   ```bash
   .tools/vision/bin/python paper-studio/tools/cover.py auto \
     paper-studio/exports/<id>/<短名>-论文讲解-v1.mp4 \
     --paper paper-studio/papers/<id> \
     --out paper-studio/exports/<id>/cover --no <期号>
   ```
   更新 `papers/<id>/status.json` 为 `delivered`。

---

## 最终向用户汇报清单

1. **产物路径**：成片 `.mp4`、字幕 `.srt`、讲解方案 `plan.md`、溯源事实表 `facts.curated.json`、封面与标题包装目录。
2. **内容与溯源**：开场结论句（及原文出处、说完秒数）、3D 舞台时间段、示意画面（`schematic`）说明、如运行了引文审计则汇总异常项。
3. **质检摘要**：总时长、响度 LUFS、Gemini 听音/看片验收结论、待用户抽听的多音字或专名、本次 Google API / Flow 花费摘要。
