# paper-studio：论文 PDF → 中文讲解视频（引擎和命令）

这个文件夹自成一体：渲染引擎、工具、每篇论文的素材和成片都在这里。整套流程不用 After Effects：论文页做成矢量网页，无头 Chromium 按口播时间逐帧截图，ffmpeg 编码。

- **怎么做一篇新论文**（标准、流程、闸门、代理分工）：项目技能 `.agents/skills/paper-video-google/SKILL.md`，一页速查卡 [速查卡.md](速查卡.md)。本文件只讲引擎架构和命令。
- 效果点子和实现状态：[效果库.md](效果库.md)。
- 成片：`exports/duodiscover-2610.17184/`（DuoDiscover，arXiv 2610.17184）：v1 书桌风格（3:15）；v2 / v2.1 Liquid Glass（6:53，2026-10-26 用户认可，冻结存档 `archive/2026-10-26_v2.1-liquid-glass/`）；v3（开场结论句 + 3D 论文舞台，施工中，见 `upgrade-v3/`）。

## 为什么清晰而且文件小

- **论文页面全用矢量**：PDF 页导出成 SVG，文字转成矢量形状。推近 3 倍以上依然锐利，和 PDF 一模一样。
- **高亮精确到词**：从 PDF 读出每个词的坐标，选中、圈注、行带都贴在原文上，跨行自动拆开，镜头怎么动都不错位。
- **静止的帧不重复截图**：引擎记录每帧有没有变化，没变就复用上一张，停留画面几乎不占体积。3D 段也一样：舞台状态没变就不重画。
- **背景是静态的**（不加颗粒）。编码 H.264、`-tune animation`。v2.1：6:53、45.9 MB（约 6.7 MB / 分钟，CRF 22）；3D 段码率高（连续运镜约 6–11 Mbps），镜头「动—停—动」。
- **渲染耗时**：2D 约为片长的 1.4 倍；3D 段约 1.9 倍（每帧约 50 ms）。

## 架构

```
engine/stage.html    舞台页面和全部样式；#world（世界层，论文页和相机）、#gl（WebGL 画布，默认隐藏）、#scr（屏幕层，玻璃 UI 和字幕）
                     importmap 把 three / postprocessing 指到 scripts/gtv2/node_modules（只读）
engine/core.js       纯时间函数（p、env、keys、spring、ease）、只在变化时写 DOM、口播锚点 Cues、音效登记 sfx
engine/camera.js     世界相机：位姿 {x, y, z, rx, ry, rz}、cam.start / cam.move / cam.cut / cam.pose(t)、fit(框, 区域)
engine/paper.js      Board：一页矢量 SVG + 词坐标；find / box / anchor / show；marker、circle、spot、band、outline、cover、sweep、colorSweep
engine/glass.js      Liquid Glass 材质：SVG 位移贴图折射 + 磨砂 + 高光（Chromium 的 backdrop-filter: url()）
engine/glassui.js    玻璃 UI：gcard、gpill、segmented 导航、gsubs 字幕（size 参数，v3 用 42）、focus 景深、loupe 放大镜、formula（KaTeX）、titleCard / chapterCard、APPLE 色板
engine/gdiagram.js   GGraph 玻璃流程图：节点、发光连线、流动光点、样例胶囊、徽章
engine/reading.js    读论文工具包 readingKit：read()（选中 + 放大镜 + 景深）、pin()、F()、flight()、H()、chipHtml()
engine/stage3d.js    Stage3D「论文即舞台」：一页做成 WebGL 地板，原图方框升起成卡（lift）、围栏 fence、光弧 arc、令牌 token、光流 stream、
                     闪点 glints、地板高亮 mark、跟随标签 tag；景深、泛光、色调；fromDom 让 3D 相机和 2D 画面逐像素对位
engine/transitions.js 转场和章节光（v3）：chapterCard、lightSweep 光带扫过、glassWipe 玻璃擦除、ambient 章节主光
engine/shutter.js    运动模糊（render.mjs --blur）期间的快门状态：字幕等不该拖影的元素读它
engine/ui.js、diagram.js   v1 的屏幕层组件和纸面流程图（老片用）
engine/render.mjs    无头 Chromium（GPU）渲染：加载检查 / --stills / --check / --pipe / --write-meta / --eval
```

- 一部片 = `papers/<id>/film.js`（页面、顶栏、字幕、章节）+ `seg/<章>.js`（每章一个模块，接收同一个 `ctx`）。写法见技能引用 `references/03-方法与3D舞台.md`。
- 每一帧只由 t 决定：不用计时器、不用 `Math.random`、不在帧之间存状态。
- 口播锚点：`at('句id', '片段')` = 这个片段开口的时间（片段取自 say，去掉标点和空格）。逐字时间来自 `vo/align.json`，没有时退回 `timeline.json` 按字均分。找不到片段时加载就报错。
- 引擎改动记录：`upgrade-v3/CHANGES-engine.md`。改全局函数要保持 API 不变（只修行为、加可选参数），并用 v2.1 回归（同命令渲染，画面不变）。

## 坐标约定

- 所有框都是 **PDF 点，未旋转的页，原点在左上**：SVG 的 viewBox 就是页面矩形，框 1:1 对应。
- `pdf_kit.py` 只支持不旋转的页（遇到旋转页 assert 失败）：先用 PyMuPDF 去旋转再跑。
- Board 在世界里的位置：`x, y`（世界像素）、`k`（每 pt 的世界像素）；`b.world(ptBox)` 换到世界坐标，`F(b, ptBox, 屏幕区域)` 给出把它放进屏幕区域的相机位姿。
- Stage3D 用页面点 (u, v) 加离纸高度 h（pt）；`S3.P(u, v, h)` 换到 3D 世界；CSS 相机等价于垂直视角 23.49° 的针孔相机，距离 = 2600 / (z·k) pt。

## 命令（项目根目录）

| 做什么 | 命令 |
|---|---|
| 起步：下载 arXiv PDF，生成 kit 和全文 | `paper-studio/tools/new_paper.sh <arXiv号> <短名>` → `papers/<短名>-<arXiv号>/{paper.pdf, source.json, paper.txt, kit/}` |
| 只重做 kit | `.tools/pdf/bin/python -I paper-studio/tools/pdf_kit.py paper-studio/papers/<id> --svg all`：`manifest.json`（页面尺寸、图表图注、猜的内容框，只当索引）、`words/pN.json`（每个词的框）、`svg/pN.svg`、`thumbs/pN.png` |
| 舞台页方框 | `.tools/pdf/bin/python -I paper-studio/tools/page_geom.py paper-studio/papers/<id> <页>` → `kit/geom/p<页>.json`（填色 / 描边方框、图片框） |
| 稿子检查 | `python3 paper-studio/tools/lint_script.py paper-studio/papers/<id>` |
| 配音（重） | `scripts/heavy.sh .tools/tts/bin/python paper-studio/tools/tts_lines.py paper-studio/papers/<id>`：语速和首句前空白读 script.json 顶层的 `tempo` / `lead`（命令行 `--tempo` / `--lead` 优先）；声音「书卷清欢」（`local-tts/scholarly-female`），按 say 缓存，改一句只重配一句；`--script`、`--out` 换文件名；`--trim onset`（默认）/ `legacy`（v2.1） |
| 逐字对齐（重） | `scripts/heavy.sh .tools/asr/bin/python scripts/gametheory/vo_align.py paper-studio/papers/<id>/vo` |
| 开场检查 | `python3 paper-studio/tools/check_open.py paper-studio/papers/<id> [--video 成片 --sheet 拼图.png]` |
| 锚点检查 | `python3 paper-studio/tools/check_cues.py paper-studio/papers/<id>/film.js [vo]`：连同 `seg/*.js` 查字面锚点，列出没有任何画面动作的句子 |
| 加载检查 | `node paper-studio/engine/render.mjs --film papers/<id>/film.js --vo vo` |
| 抽帧 | `node paper-studio/engine/render.mjs --film papers/<id>/film.js --vo vo --stills 5,20,40 --sheet [--out paper-studio/previews/<id>/x/s]`（每批 ≤12 帧；`--check --every 4` 整片每 4 秒一帧拼图） |
| 渲染整片（重） | `scripts/heavy.sh node paper-studio/engine/render.mjs --film papers/<id>/film.js --vo vo --pipe paper-studio/exports/<id>/video-vN.mp4 --preset veryslow [--crf 22] [--from a --to b] [--meta sfx.json] [--blur N]`（`--blur`：镜头在动的帧多渲 2–8 个子帧做运动模糊，其余帧不变；2026-10-31 新加，用不用由总导演定） |
| 混音、响度 qa、合成、章节、SRT（重） | `scripts/heavy.sh .tools/sound/bin/python paper-studio/tools/finish.py paper-studio/papers/<id> --video … --out …`（`--vo`、`--meta` 换文件名；`--music-db`、`--music-fade-in` 覆盖影片的 music 设置；音频质检失败时非零退出、不出片） |
| 成片画面质检 | `python3 paper-studio/tools/qc_video.py <成片> [--md …] [--json …] [--full-too]` |

- `render.mjs` 的 `--film` 路径相对 `paper-studio/`；`--vo` 默认 `vo`，`--meta` 默认 `sfx.json`（`--pipe` 和 `--write-meta` 写到论文目录，finish 读它）。
- `render.mjs` 不带 `--pipe` 时占全机 2 个渲染槽之一（`/tmp/gtv2-render-slot-N`），排队正常；`--pipe` 走 heavy.sh。
- `render.mjs --pipe` 和 `finish.py` 遇到已存在的输出会拒绝写，`--force` 才覆盖：已交付的成片不覆盖，重渲老片换输出名。
- `render.mjs --pipe` 默认 CRF 22、preset slow；v2.1 用的是 `--preset veryslow`。

## 文件地图

```
速查卡.md            一页卡：文件名、命令、字段、阈值
效果库.md            阅读动作和特效点子、实现状态
engine/              引擎（上表）
tools/               new_paper.sh、pdf_kit.py、page_geom.py、tts_lines.py、finish.py、check_cues.py、lint_script.py、check_open.py、qc_video.py
papers/<id>/         paper.pdf、source.json、paper.txt、kit/、script.json、plan.md、status.json、vo/、film.js、seg/、sfx.json、audio/
papers/_lab/         组件试验
exports/<id>/        成片 mp4 + srt + 质检报告和拼图
previews/<id>/       抽帧
archive/             冻结存档（带 SHA256，不改）
lab3d/               3D 舞台原型（已提升为 engine/stage3d.js）
upgrade-v3/          v3 升级方案、研究笔记、施工表、需求单
```

共用的外部依赖：

- `scripts/gtv2/node_modules`：playwright-core、three、postprocessing（只读复用）
- `node_modules/@ffmpeg-installer`：ffmpeg
- `assets/fonts/ofl`：开源字体；`assets/music`、`assets/sfx-lib`：CC0 音乐和音效
- `scripts/gtv2/audio`：混音器 mix.py 和响度检查 qa.py（−14 LUFS，真峰值 ≤ −1.5 dBTP）
- `scripts/gametheory/vo_align.py`：逐字对齐（faster-whisper，4 线程）
- `.tools/`：pdf（PyMuPDF）、tts（Qwen3-TTS / MLX）、asr、sound 的 Python 环境
- 重任务一律经 `scripts/heavy.sh` 排队（一次一个、线程 ≤4、nice 10、热警告暂停）
