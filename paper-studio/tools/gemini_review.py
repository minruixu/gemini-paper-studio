#!/usr/bin/env python3
"""看片工具（paper-studio v4，2026-11-28）—— 用 Gemini 自动看片审片，减少逐帧看拼图开销。

Gemini 一律经 tools/gemini_api.py（默认走 Vertex AI、ledger、费用上限、key 只在那里读；AI Studio / Files API 关闭）。
媒体全部内联：film 把每段（≈100 s）转成 540p 低清代理，audio 压成 MP3，stills 大图转 JPEG；每个 part ≤7 MB（保守上限）。
Codex 走用户的 ChatGPT 订阅：Cursor 扩展里最新版的 codex CLI，`codex exec --ephemeral --ignore-user-config -s read-only`，
工作目录是系统临时目录，只附抽帧拼图 + 稿子，提示里要求不运行命令、不读写文件。
purpose 一律写 `review:<论文id>`。只发我们的视频帧 / 配音、稿子（script.json 的 text/say/rules）；不发个人信息。

三种模式：
  film   <成片.mp4> --script papers/<id>/script.json [--engine both|gemini|codex] [--focus ...] [--range a-b] --out x.md
         两种视角（刷 B 站知识区的观众 + 严格剪辑师）出问题清单 + 四项 1–10 分，时间码按 vo/timeline.json 对上句 id。
         --engine both（默认）：Gemini（看画面 + 听声音）和 Codex（每 2 s 一帧、每张 20 帧的拼图 + 稿子，没有声音）并行，
         同类问题时间差 ≤4 s 合并成一条（source=gemini+codex），另存 x.gemini.json / x.codex.json。
  stills <拼图.png | 帧目录> [--script ...] --out x.md      只看静帧（builder 交片前预审）。
  audio  <vo.wav | 段落.wav> [--script ...] [--text ...] [--offset 秒] --out x.md   只听配音。

默认与实测（2026-11-28，SoL-Pi v2 基准，见 upgrade-v4/review/报告.md 和 bench-solpi-v2.json）：
  film both：Gemini 3 次 Vertex 请求（约 3.8 万输入 token、约 0.08–0.11 美元）+ 1 次 Codex（约 4.8 万输入 token，订阅内），
             并行约 2–2.5 分钟；合并后核过的准确率约 85%，画面召回 16/24（单用 Gemini 11/24、单用 Codex 11/24）。
  audio：gemini-3.8-flash，1 次请求，5 分钟约 1.3 万 token、约 0.05 美元；结果不稳定，读音以 align.json 的 ASR 核对。
  stills：gemini-3.8-flash，1 次请求，约 6k token、约 0.013 美元。
  gemini-3.1-pro-preview 可用 --model 指定：不更准，单片约 0.45 美元。
  --dry-run：不发请求，打印每次请求的大小（代理 MB）和 token 估算。

输出的每条问题：t、t_end、tc、line_id（按 timeline 重新对过）、category、severity、kind（硬伤 / 口味）、perspective、
source（gemini / codex / gemini+codex）、evidence、fix。模型自标的 severity 不当闸门；口味类只当参考（用户口味和 LLM 评委不一致）。

用法示例：
  python3 paper-studio/tools/gemini_review.py film paper-studio/exports/<id>/<片>.mp4 \
      --script paper-studio/papers/<id>/script.json --out paper-studio/papers/<id>/review-vN.md
  python3 paper-studio/tools/gemini_review.py audio paper-studio/papers/<id>/vo/vo.wav --script .../script.json --out ...
"""
import argparse, base64, json, mimetypes, re, shutil, subprocess, sys, tempfile, time
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import gemini_api as G  # noqa: E402

ROOT = HERE.parents[1]
REVIEW_DIR = ROOT / "paper-studio/upgrade-v4/review"
INLINE_MAX = 7 * 1024 * 1024   # Vertex 内联：每个媒体 part 不超过 7 MB（保守取值，超了就把段切短）
FFMPEG = ROOT / "node_modules/@ffmpeg-installer/darwin-arm64/ffmpeg"

DEFAULT_MODEL = {"film": "gemini-3.8-flash", "stills": "gemini-3.8-flash", "audio": "gemini-3.8-flash"}
DEFAULT_FALLBACK = "gemini-3.5-flash"
DEFAULT_RES = {"film": "medium", "stills": None, "audio": None}   # 视频 low 和 medium 实测 token 一样（约 91 token/s 含音轨）
DEFAULT_CHUNK = 100.0
DEFAULT_ENGINE = "both"   # 11-28 基准：Gemini（Vertex 540p 代理）+ Codex（2 s 拼图）合并召回最高
DRY = False
RES = {"low": "MEDIA_RESOLUTION_LOW", "medium": "MEDIA_RESOLUTION_MEDIUM", "high": "MEDIA_RESOLUTION_HIGH"}

FILM_CATS = ["画面空", "太久不动", "字太小看不清", "声画不同步", "配音念错或生硬", "术语读错",
             "看不懂", "想划走", "转场突兀", "信息过密", "其他"]
AUDIO_CATS = ["念错字", "多音字", "漏字或多字", "术语或英文读法", "生硬或机械", "停顿不当", "语速", "噪声或咔嗒", "其他"]
# 类别 → 性质：客观可核对的固定算硬伤，纯观感的固定算口味；其余（配音念错或生硬、看不懂、信息过密、其他）听模型的
FORCE_HARD = {"画面空", "太久不动", "字太小看不清", "声画不同步", "术语读错", "念错字", "多音字", "漏字或多字", "噪声或咔嗒"}
FORCE_TASTE = {"想划走", "转场突兀", "语速"}
HARD_CATS = {"画面空", "太久不动", "字太小看不清", "声画不同步", "配音念错或生硬", "术语读错",
             "念错字", "多音字", "漏字或多字", "术语或英文读法", "噪声或咔嗒"}


# ---------- 工具 ----------
def tc(t):
    t = max(0.0, float(t or 0))
    return f"{int(t // 60)}:{t % 60:04.1f}"


def load_rules(script_path):
    """script.json 里按用户要求定的这部片的规矩（照规矩做的不算毛病，例如不加总结结尾）。"""
    if not script_path:
        return ""
    r = json.loads(Path(script_path).read_text()).get("rules", "")
    return f"\n这部片按用户要求定的规矩（照这些规矩做的地方不算毛病，也不要建议违反它们）：{r}\n" if r else ""


def load_lines(script_path):
    """script.json 的句子 + vo/timeline.json 的起止时间。返回 (paper_id, [ {id,start,end,text,say,scene} ])."""
    if not script_path:
        return None, []
    sp = Path(script_path)
    pid = sp.parent.name
    s = json.loads(sp.read_text())
    tl = sp.parent / "vo/timeline.json"
    times = {}
    if tl.exists():
        for l in json.loads(tl.read_text()).get("lines", []):
            times[l["id"]] = (l.get("start"), l.get("end"))
    out = []
    for l in s.get("lines", []):
        st, en = times.get(l["id"], (None, None))
        out.append({"id": l["id"], "scene": l.get("scene", ""), "start": st, "end": en,
                    "text": l.get("text", ""), "say": l.get("say", l.get("text", ""))})
    return pid, out


def tc_seconds(it):
    """模型给的 tc（m:ss）优先；t 和 tc 对不上时（常见：把 2:22 写成 2.22）以 tc 为准。"""
    m = re.match(r"^\s*(?:(\d+):)?(\d+):(\d+(?:\.\d+)?)\s*$", str(it.get("tc") or ""))
    t = float(it.get("t") or 0)
    if m:
        sec = int(m[1] or 0) * 3600 + int(m[2]) * 60 + float(m[3])
        if abs(sec - t) > 1.5:
            if it.get("t_end") is not None and float(it["t_end"]) < sec:   # t_end 很可能也是同样的错写
                te = float(it["t_end"])
                it["t_end"] = sec + max(0.0, (int(te) * 60 + (te - int(te)) * 100) - sec) if te < 60 else None
            return sec
    return t


def line_at(lines, t):
    """时间 t 所在的句子；落在句间空隙就取最近的一句。"""
    timed = [l for l in lines if l["start"] is not None]
    if not timed or t is None:
        return None
    for l in timed:
        if l["start"] - 0.05 <= t <= l["end"] + 0.05:
            return l["id"]
    return min(timed, key=lambda l: min(abs(t - l["start"]), abs(t - l["end"])))["id"]


def lines_table(lines, with_times=True, offset=0.0):
    rows = []
    for l in lines:
        if with_times and l["start"] is not None:
            head = f"[{l['id']} {tc(l['start'] - offset)}–{tc(l['end'] - offset)}]"
        else:
            head = f"[{l['id']}]"
        say = "" if l["say"] == l["text"] else f" ｜配音稿：{l['say']}"
        rows.append(f"{head} 字幕：{l['text']}{say}")
    return "\n".join(rows)


def media_duration(path):
    r = subprocess.run([str(FFMPEG), "-hide_banner", "-i", str(path)], capture_output=True, text=True)
    m = re.search(r"Duration: (\d+):(\d+):([\d.]+)", r.stderr)
    return int(m[1]) * 3600 + int(m[2]) * 60 + float(m[3]) if m else None


def ff(*args):
    """ffmpeg（nice 10、2 线程）；只做小活：低清代理、抽帧拼图、音频压缩。"""
    subprocess.run(["nice", "-n", "10", str(FFMPEG), "-v", "error", "-y", *args], check=True)


def video_proxy(src, a, b, out, height=360, crf=30):
    """a–b 秒转成低清代理（640×360、5 fps、低码率、单声道 AAC），给 Vertex 内联用。Gemini 每秒只采 1 帧，
    视频 token 按帧数算、和分辨率无关，低清不多花钱，也正好接近手机上看到的清晰度。"""
    ff("-threads", "2", "-ss", f"{a:.2f}", "-to", f"{b:.2f}", "-i", str(src), "-vf", f"scale=-2:{height},fps=5",
       "-c:v", "libx264", "-preset", "veryfast", "-crf", str(crf), "-pix_fmt", "yuv420p",
       "-c:a", "aac", "-b:a", "64k", "-ac", "1", "-threads", "2", "-movflags", "+faststart", str(out))
    return Path(out).read_bytes()


def audio_mp3(src, out, kbps=96):
    """配音压成单声道 24 kHz MP3（5 分钟约 3.6 MB），够 Vertex 内联；咔嗒声这种瞬态 MP3 也保得住。"""
    ff("-i", str(src), "-ac", "1", "-ar", "24000", "-c:a", "libmp3lame", "-b:a", f"{kbps}k", str(out))
    return Path(out).read_bytes()


def image_inline(path, tmp):
    """静帧：PNG 太大就转成 JPEG（最长边 ≤1920），避免请求过大。"""
    p = Path(path)
    data = p.read_bytes()
    if len(data) <= 1.5e6:
        return (mimetypes.guess_type(p.name)[0] or "image/png"), data
    out = Path(tmp) / (p.stem + ".jpg")
    ff("-i", str(p), "-vf", "scale='min(1920,iw)':-2", "-q:v", "3", str(out))
    return "image/jpeg", out.read_bytes()


def inline_part(mime, data):
    return {"inlineData": {"mimeType": mime, "data": base64.b64encode(data).decode()}}


def codex_bin():
    """Cursor 扩展里自带的 Codex CLI，取版本号最大的那个。"""
    cands = list(Path.home().glob(".cursor/extensions/openai.chatgpt-*-darwin-arm64/bin/macos-aarch64/codex"))
    if not cands:
        raise RuntimeError("找不到 Codex CLI（~/.cursor/extensions/openai.chatgpt-*-darwin-arm64/...）")

    def ver(p):
        v = p.parts[-4].split("chatgpt-")[1].split("-darwin")[0]
        return tuple(int(x) for x in re.findall(r"\d+", v))
    return str(max(cands, key=ver))


def contact_sheets(src, a, b, every, per_sheet, tmp, cell_w=480):
    """a–b 秒每 every 秒抽一帧，cols×rows 拼成一张（每格 480 px 宽 ≈ 手机上看到的大小），左上角印整片时间。"""
    cols = 5
    rows = max(1, -(-per_sheet // cols))
    vf = (f"fps=1/{every},scale={cell_w}:-2,"
          f"drawtext=fontfile=/System/Library/Fonts/Supplemental/Arial.ttf:text='%{{pts\\:hms\\:{a:.3f}}}':"
          f"x=6:y=6:fontsize=22:fontcolor=yellow:box=1:boxcolor=black@0.7,tile={cols}x{rows}")
    ff("-threads", "2", "-ss", f"{a:.2f}", "-to", f"{b:.2f}", "-i", str(src), "-vf", vf, "-q:v", "3", "-threads", "2",
       str(Path(tmp) / "sheet_%02d.jpg"))
    return sorted(Path(tmp).glob("sheet_*.jpg"))


def issue_schema(cats, audio=False, sweep=False):
    item = {
        "type": "OBJECT",
        "properties": {
            "tc": {"type": "STRING", "description": "问题开始的时间码 m:ss（相对本次提供的媒体开头），如 2:22"},
            "t": {"type": "NUMBER", "description": "同一时刻换算成秒，如 2:22 写 142"},
            "t_end": {"type": "NUMBER"},
            "line_id": {"type": "STRING", "description": "对应的稿子句 id，不确定就写空"},
            "category": {"type": "STRING", "enum": cats},
            "severity": {"type": "STRING", "enum": ["must-fix", "should-fix", "nit"]},
            "kind": {"type": "STRING", "enum": ["硬伤", "口味"]},
            "evidence": {"type": "STRING", "description": "具体看到/听到了什么（画面上的元素、听到的原话）"},
            "fix": {"type": "STRING", "description": "建议怎么改，一句话"},
        },
        "required": ["tc", "t", "category", "severity", "kind", "evidence", "fix"],
    }
    if audio:
        item["properties"]["heard"] = {"type": "STRING", "description": "实际听到的读法"}
        item["properties"]["expected"] = {"type": "STRING", "description": "稿子里应读成的字"}
    else:
        item["properties"]["perspective"] = {"type": "STRING", "enum": ["观众", "剪辑师"]}
    score = {"type": "OBJECT", "properties": {"score": {"type": "INTEGER"}, "why": {"type": "STRING"}},
             "required": ["score", "why"]}
    names = ["讲课感", "自然度", "清晰度"] if audio else ["讲课感", "画面吸引力", "清晰度", "节奏"]
    sweep_schema = {"type": "ARRAY", "description": "先逐章过一遍：每章一条，写这一章画面和声音的实际情况和最大的毛病（没有就写无）",
             "items": {"type": "OBJECT", "properties": {
                 "chapter": {"type": "STRING"}, "range": {"type": "STRING", "description": "m:ss–m:ss"},
                 "seen": {"type": "STRING", "description": "这一章配音听起来怎样（语气、节奏、读法）" if audio else
                          "这一章画面上主要是什么（动画 / 论文原文 / 表格 / 原图 / 卡片）"},
                 "worst": {"type": "STRING", "description": "这一章最大的问题，带时间码；没有就写无"}},
                 "required": ["chapter", "range", "seen", "worst"]}}
    out = {
        "type": "OBJECT",
        "propertyOrdering": ["chapters", "issues", "scores", "summary", "best_moments"],
        "properties": {
            "chapters": sweep_schema,
            "issues": {"type": "ARRAY", "items": item},
            "scores": {"type": "OBJECT", "properties": {n: score for n in names}, "required": names},
            "summary": {"type": "STRING", "description": "三句话以内的总评"},
            "best_moments": {"type": "ARRAY", "items": {"type": "STRING"}, "description": "做得好的地方（时间码 + 一句话）"},
        },
        "required": ["chapters", "issues", "scores", "summary"],
    }
    if not sweep:   # 默认不要逐章表（11-28 实测的配置没有它）；--sweep 打开
        out["properties"].pop("chapters")
        out["propertyOrdering"].remove("chapters")
        out["required"].remove("chapters")
    return out


COMMON_RULES = """规则：
- 只报你真的看到/听到的问题，evidence 必须写具体画面元素或听到的原话，不要泛泛而谈；没把握的不报。
- 时间：tc 写 m:ss（相对本次媒体开头），t 写同一时刻的秒数（2:22 → 142），t_end 也写秒；尽量精确到 1 秒内。
  同一处问题只报一次，跨多句的写 t 和 t_end。
- kind：「硬伤」= 客观可核对、谁看都会认的毛病（画面空、长时间不动、字太小读不清、声画对不上、念错/读错、杂音）；
  「口味」= 风格和偏好（节奏快慢、好不好看、想不想继续看）。拿不准算口味。
- severity：must-fix = 观众会明显出戏或看不懂；should-fix = 值得改；nit = 小瑕疵。
- 动画和转场进行中的一两帧（飞入时的运动模糊重影、两段文字交叉淡化时的叠字）不算毛病；只报正常播放时持续 ≥1 秒、观众真能看到的问题。
- 快速推拉、甩镜头时的运动模糊（文字被拉成一道道竖条或横条、画面糊成一片）是正常转场，不是花屏、乱码、噪波或解码错误；
  只有这种转场本身持续 ≥1 秒，或真的出现黑帧、错帧、跳帧，才报「转场突兀」。
- 不评价论文本身的学术价值，也不要求加论文没有的内容（这是忠实的论文讲解，只讲论文说过的）。
- 中文输出。"""


SCORE_ANCHORS = """评分锚点（不要客气，按这个标尺打）：
10 = 顶级知识区 UP 主：每个机制都用动画演出来，像一个懂行的老师在你面前讲，口语、有提问、有承接；
7 = 合格：大部分内容有讲解画面，配音自然，偶有念稿感；
5 = 像在念论文 PPT：画面主要是论文原文 / 表格 / 原图截图，配音一句接一句念要点、句与句之间没有承接；
3 = 看不下去。多数自动生成的论文讲解视频在 4–6 分。"""

FILM_CHECKS = """逐项检查（每一章都要过一遍；确实没有就不报，不要硬凑）：
a. 整屏是论文原文段落、表格或原图截图，而且停留超过 4 秒：在手机上（B 站很多人用手机看）那些字能不能读清？观众该看哪里？
b. 配音讲到的东西（某个模块、某个数字、某张图）画面上找不到，或者画面上的高亮 / 动画和配音讲的对不上、早了或晚了。
c. 画面大面积空白 / 纯黑 / 只有背景，或者同一个画面几乎不动地挂着。
d. 配音：念错字、多音字、英文术语或缩写读得奇怪、句子之间断开像重新起头念稿、语气平铺没有讲课的抑扬。
e. 一屏塞了好几个意思、好几张子图或一长串术语，观众来不及看懂就切走了。
f. 转场突兀、跳切让人出戏。
g. 观众在哪一刻最可能划走（只报最可能的 1–3 处）。"""


def chapters_of(lines):
    out = []
    for l in lines:
        if l["start"] is None:
            continue
        if out and out[-1][0] == l["scene"]:
            out[-1][2] = l["end"]
        else:
            out.append([l["scene"], l["start"], l["end"]])
    return out


def film_prompt(lines, focus, rng, hard_only, rules=""):
    span = f"本次只给你成片的 {tc(rng[0])}–{tc(rng[1])} 这一段，时间都按这一段开头算起。\n" if rng else ""
    off = rng[0] if rng else 0.0
    focus = f"\n这次特别关注：{focus}\n" if focus else ""
    hard = "\n这次只报 kind=硬伤 的问题，口味问题不要报。\n" if hard_only else ""
    chap = "；".join(f"{c[0]} {tc(c[1] - off)}–{tc(c[2] - off)}" for c in chapters_of(lines))
    return f"""你在审一部中文论文讲解视频（B 站知识区横屏，画面 + 中文女声配音 + 底部字幕）。{span}
请用两种视角看完整段（画面和声音都要看/听）：
1. 观众：刷 B 站知识区的普通观众，有理工科底子但没读过这篇论文，多半在手机上看。哪里看不懂、哪里想划走、哪里字太小看不清、哪里画面没东西看。
2. 剪辑师：严格的剪辑师，你的工作是找毛病，不是夸。画面空、太久不动、声画不同步、配音念错字或语气生硬、术语读错、转场突兀、一屏信息太多。

章节：{chap}

下面是这段的配音稿（句 id、配音时间、字幕；「配音稿」是 TTS 实际念的文字，英文缩写有意写成分开读的字母）。
判断「念错」时以配音稿为准；画面上该出现的内容以字幕和配音意思为准。
{lines_table(lines, offset=off)}

{FILM_CHECKS}
{rules}{focus}{hard}
{COMMON_RULES}
- category 只能用：{"、".join(FILM_CATS)}。
- perspective 写这条是哪种视角发现的。
- scores 四项各 1–10 分：讲课感（像不像一个懂行的人在给你讲课）、画面吸引力、清晰度（看完能不能懂）、节奏。每项写一句理由。
{SCORE_ANCHORS}"""


def stills_prompt(lines, labels, focus):
    lab = "\n".join(f"图 {i + 1}：{x}" for i, x in enumerate(labels))
    focus = f"\n这次特别关注：{focus}\n" if focus else ""
    tbl = f"\n配音稿（句 id、时间、字幕）：\n{lines_table(lines)}\n" if lines else ""
    return f"""你在预审一部中文论文讲解视频（B 站知识区横屏，1920×1080）的静帧。没有声音，只看画面。
每张图的标签（文件名或时间）：
{lab}
如果是拼图（一张图里多个小格），每格角上通常印着秒数，用那个秒数当 t。
用两种视角看：刷 B 站知识区的观众（看不看得懂、想不想继续看、字看不看得清）和严格的剪辑师
（画面空、一屏信息太多、字太小、版面挤或重叠、对比度太低、和字幕意思对不上）。{tbl}{focus}
{COMMON_RULES}
- 静帧看不出运动和声音，不要报「太久不动」「声画不同步」「配音念错或生硬」「术语读错」。
- category 只能用：{"、".join(FILM_CATS)}。t 写那一帧的秒数（拼图里印的秒数，或文件名里的秒数；都没有就写图序号）。
- scores 四项各 1–10 分（讲课感按画面能不能撑起讲解来判断）。
{SCORE_ANCHORS}"""


def audio_prompt(lines, text, offset):
    tbl = lines_table(lines, offset=offset) if lines else ""
    src = f"配音稿（句 id、时间、字幕；「配音稿」是 TTS 实际该念的文字，英文缩写有意写成分开读的字母）：\n{tbl}" if tbl \
        else f"配音稿：\n{text}"
    return f"""你是中文配音导演，只听这段论文讲解视频的配音（TTS 合成的中文女声）。这段音频可能是从整段配音里截出来的，
开头或结尾被截断、最后一句没念完都不算问题。逐句对着稿子听：
- 念错字、多音字读错、漏字或多字（heard 写听到的，expected 写稿子里的）；
- 英文术语、缩写、数字的读法（读错或读得别扭）；
- 语气生硬或机械（像念稿、每句重新起头、重音放错、句尾突然掉下去）、停顿不当（该停没停、句中乱停）、语速；
- 咔嗒声、喷麦、电流声等杂音；
- 整体像不像一个懂行的人在讲课（而不是在念稿）。
{src}

{COMMON_RULES}
- category 只能用：{"、".join(AUDIO_CATS)}。
- scores 三项各 1–10 分：讲课感、自然度、清晰度（每个字听不听得清）。每项写一句理由。
评分锚点（不要客气）：10 = 像一个懂行的老师在面前讲，有轻重、有承接、会停顿等你想；7 = 自然的朗读，偶有念稿感；
5 = 明显在念稿：每句重新起头、平铺直叙、句与句之间没有承接；3 = 机器腔，听不下去。多数 TTS 讲解配音在 4–6 分。"""


def call(model, parts, prompt, schema, purpose, res=None, thinking=None, temperature=0.3, fallback=()):
    cfg = {"responseMimeType": "application/json", "responseSchema": schema, "temperature": temperature}
    if res:
        cfg["mediaResolution"] = RES[res]
    if thinking:
        cfg["thinkingConfig"] = {"thinkingLevel": thinking}
    contents = [{"role": "user", "parts": parts + [{"text": prompt}]}]
    if DRY:
        est = sum(p.get("_est", 0) for p in parts) + int(len(prompt) / 1.3)
        print(f"[dry-run] {model} res={res} parts={[k for p in parts for k in p if not k.startswith('_')]} "
              f"prompt {len(prompt)} 字 ≈ 输入 {est} token")
        return {"issues": [], "scores": {}, "summary": "dry-run"}, {
            "model": model, "res": res, "thinking": thinking, "wall_s": 0, "retries": [],
            "usage": {"promptTokenCount": est}, "usd_est": round(G._cost(model, {"promptTokenCount": est}), 4)}
    for p in parts:
        p.pop("_est", None)
    t = time.time()
    tried = []
    chain = [model] + [m for m in fallback if m != model]
    resp = None
    for m in chain:   # gemini_api 自己会对 429/503 退避重试（每日额度用完不重试）；这里只负责换备用模型
        try:
            resp = G.generate(m, contents, cfg, purpose=purpose, timeout=900)
        except RuntimeError as e:
            s = str(e)
            tried.append(f"{m}: {s[:120]}")
            if "thinking" in s.lower() and "thinkingConfig" in cfg:   # 模型不认 thinkingLevel 就去掉再试一次
                cfg.pop("thinkingConfig")
                try:
                    resp = G.generate(m, contents, cfg, purpose=purpose, timeout=900)
                except RuntimeError as e2:
                    tried.append(f"{m}: {str(e2)[:120]}")
            if resp is None:
                continue
        model = m
        break
    if resp is None:
        raise RuntimeError("all models failed: " + " | ".join(tried))
    wall = time.time() - t
    raw = G.text_of(resp)
    try:
        data = json.loads(raw)
    except json.JSONDecodeError:
        m = re.search(r"\{.*\}", raw, re.S)
        data = json.loads(m[0]) if m else {"issues": [], "scores": {}, "summary": raw[:2000]}
    usage = resp.get("usageMetadata", {})
    meta = {"model": model, "res": res, "thinking": thinking, "wall_s": round(wall, 1), "usage": usage, "retries": tried,
            "usd_est": round(G._cost(model, usage), 4), "finish": (resp.get("candidates") or [{}])[0].get("finishReason")}
    return data, meta


def codex_schema():
    """Codex --output-schema 用的严格 JSON Schema（所有字段必填、不许多余字段；可空的用 null）。"""
    issue = {"type": "object", "additionalProperties": False,
             "properties": {"tc": {"type": "string"}, "t": {"type": "number"}, "t_end": {"type": ["number", "null"]},
                            "line_id": {"type": "string"}, "category": {"type": "string", "enum": FILM_CATS},
                            "severity": {"type": "string", "enum": ["must-fix", "should-fix", "nit"]},
                            "kind": {"type": "string", "enum": ["硬伤", "口味"]},
                            "perspective": {"type": "string", "enum": ["观众", "剪辑师"]},
                            "evidence": {"type": "string"}, "fix": {"type": "string"}}}
    issue["required"] = list(issue["properties"])
    score = {"type": "object", "additionalProperties": False,
             "properties": {"score": {"type": "integer"}, "why": {"type": "string"}}, "required": ["score", "why"]}
    names = ["讲课感", "画面吸引力", "清晰度", "节奏"]
    return {"type": "object", "additionalProperties": False,
            "properties": {"issues": {"type": "array", "items": issue},
                           "scores": {"type": "object", "additionalProperties": False,
                                      "properties": {n: score for n in names}, "required": names},
                           "summary": {"type": "string"}, "best_moments": {"type": "array", "items": {"type": "string"}}},
            "required": ["issues", "scores", "summary", "best_moments"]}


def codex_prompt(lines, rng, every, n_sheets, per_sheet, focus, hard_only, rules=""):
    chap = "；".join(f"{c[0]} {tc(c[1])}–{tc(c[2])}" for c in chapters_of(lines))
    focus = f"\n这次特别关注：{focus}\n" if focus else ""
    hard = "\n这次只报 kind=硬伤 的问题，口味问题不要报。\n" if hard_only else ""
    checks = FILM_CHECKS.replace(
        "d. 配音：念错字、多音字、英文术语或缩写读得奇怪、句子之间断开像重新起头念稿、语气平铺没有讲课的抑扬。\n",
        "d. 稿子：一句话塞一串英文术语、像念论文摘要、句与句之间没有承接（你听不到声音，只按稿子文字判断）。\n")
    return f"""你在审一部中文论文讲解视频（B 站知识区横屏，底部中文是烧进画面的字幕）。你看不到视频、听不到声音，只能看附图。
附图：成片 {tc(rng[0])}–{tc(rng[1])} 每 {every:g} 秒抽一帧，共 {n_sheets} 张拼图，每张最多 {per_sheet} 帧（5 列），
从左到右、从上到下按时间排；每帧左上角黄字是整片时间（时:分:秒.毫秒）。每格只有 480 px 宽，约等于手机上看到的大小：
格子里读不清的字，观众在手机上也读不清。
不要运行任何命令，不要读或写任何文件，只根据附图和下面的文字判断。

请用两种视角看：刷 B 站知识区的普通观众（多半在手机上看），和严格的剪辑师（你的工作是找毛病，不是夸）。

章节：{chap}

配音稿（句 id、配音时间、字幕；「配音稿」是 TTS 实际念的文字，英文缩写有意写成分开读的字母）：
{lines_table(lines)}

{checks}
{rules}{focus}{hard}
{COMMON_RULES}
- 你没有声音：不要报「配音念错或生硬」「术语读错」。
- 「声画不同步」：对照每句的配音时间和那几秒的帧，配音讲到的东西画面上找不到，或明显早了 / 晚了 2 秒以上才报。
- 「太久不动」：连续 3 帧以上（≥{3 * every:g} 秒）画面几乎一样才报。相邻两帧不同不代表有内容，只有高亮在动也算「几乎一样」。
- 时间：t 写整片时间的秒数（按帧上印的时间），tc 写同一时刻的 m:ss；line_id 写那一刻正在念的句 id。
- category 只能用：{"、".join(FILM_CATS)}。
- scores 四项各 1–10 分：讲课感（按稿子和画面判断像不像一个懂行的人在给你讲课）、画面吸引力、清晰度、节奏。
{SCORE_ANCHORS}
只输出符合给定 schema 的 JSON。"""


def codex_review(src, lines, rng, a, dur):
    """Codex 看整片：抽帧拼图 + 稿子 → codex exec（只读沙箱、不落盘会话、不读用户配置）→ 结构化问题清单。
    工作目录用系统临时目录（路径里没有用户名），拼图也放在那里，用完删掉。"""
    rng = rng or (0.0, dur)
    tmp = tempfile.mkdtemp(prefix="review-codex-")
    try:
        per = max(1, a.codex_per_sheet)
        sheets = contact_sheets(src, rng[0], rng[1], a.codex_every, per, tmp)
        use = [l for l in lines if (l["end"] or 0) > rng[0] + 0.2 and (l["start"] or 0) < rng[1] - 0.2] if lines else []
        prompt = codex_prompt(use, rng, a.codex_every, len(sheets), per, a.focus, a.hard_only, load_rules(a.script))
        schema = Path(tmp) / "schema.json"
        schema.write_text(json.dumps(codex_schema(), ensure_ascii=False))
        out = Path(tmp) / "last.json"
        cmd = [codex_bin(), "exec", "--ephemeral", "--skip-git-repo-check", "--ignore-user-config", "--ignore-rules",
               "-s", "read-only", "-m", a.codex_model, "-c", f'model_reasoning_effort="{a.codex_effort}"',
               "-C", tmp, "--output-schema", str(schema), "-o", str(out), "--color", "never", "--json"]
        for sh in sheets:
            cmd += ["-i", str(sh)]
        if DRY:
            print(f"[dry-run] codex {a.codex_model}/{a.codex_effort} · {len(sheets)} 张拼图 · prompt {len(prompt)} 字")
            return {"issues": [], "scores": {}, "summary": "dry-run"}, {"model": f"codex:{a.codex_model}", "usage": {},
                                                                        "usd_est": 0, "wall_s": 0}
        t = time.time()
        r = subprocess.run(cmd, input=prompt, text=True, capture_output=True, timeout=a.codex_timeout)
        wall = time.time() - t
        usage = {}
        for ln in r.stdout.splitlines():   # --json 事件流：取最后一个带 usage 的事件（只用来报告用量）
            try:
                ev = json.loads(ln)
            except json.JSONDecodeError:
                continue
            u = ev.get("usage") or (ev.get("msg") or {}).get("usage") or (ev.get("payload") or {}).get("usage")
            if isinstance(u, dict):
                usage = u
        if r.returncode != 0 or not out.exists():
            raise RuntimeError(f"codex exec 失败 rc={r.returncode}: {(r.stderr or r.stdout)[-800:]}")
        raw = out.read_text()
        try:
            data = json.loads(raw)
        except json.JSONDecodeError:
            m = re.search(r"\{.*\}", raw, re.S)
            data = json.loads(m[0]) if m else {"issues": [], "scores": {}, "summary": raw[:2000]}
        for it in data.get("issues", []):
            it["t"] = tc_seconds(it)
            it.pop("tc", None)
            it["source"] = "codex"
        meta = {"model": f"codex:{a.codex_model}", "effort": a.codex_effort, "res": f"{len(sheets)} 张拼图/每 {a.codex_every:g} s",
                "thinking": None, "wall_s": round(wall, 1), "usage": {"codex": usage}, "usd_est": 0.0, "retries": []}
        return data, meta
    finally:
        if not a.keep_tmp:
            shutil.rmtree(tmp, ignore_errors=True)


CAT_GROUP = {"字太小看不清": "读不清", "信息过密": "读不清", "画面空": "没东西看", "太久不动": "没东西看",
             "想划走": "想划走", "看不懂": "读不清"}


def merge_engines(g, c):
    """Gemini（有声音）+ Codex（只看帧）的问题合并：同类问题时间差 ≤4 s 算同一条，标 source=gemini+codex（两边都报，
    更可信）；各自独有的保留并标来源。分数两边分开保存，给人看的总分用 Gemini 的（它听得到配音）。"""
    gi = [dict(i, source="gemini") for i in g[0].get("issues", [])]
    ci = list(c[0].get("issues", []))
    used = set()
    for it in gi:
        grp = CAT_GROUP.get(it.get("category"), it.get("category"))
        best = None
        for k, ct in enumerate(ci):
            if k in used:
                continue
            if CAT_GROUP.get(ct.get("category"), ct.get("category")) == grp and abs(ct["t"] - it["t"]) <= 4:
                if best is None or abs(ct["t"] - it["t"]) < abs(ci[best]["t"] - it["t"]):
                    best = k
        if best is not None:
            used.add(best)
            it["source"] = "gemini+codex"
            it["evidence"] += f"｜Codex：{ci[best].get('evidence', '')}"
    issues = gi + [ct for k, ct in enumerate(ci) if k not in used]
    gm, cm = g[1], c[1]
    data = {"issues": issues, "scores": g[0].get("scores", {}), "scores_codex": c[0].get("scores", {}),
            "summary": f"Gemini：{g[0].get('summary', '')}\nCodex：{c[0].get('summary', '')}",
            "best_moments": (g[0].get("best_moments") or []) + (c[0].get("best_moments") or [])}
    meta = {**gm, "model": f"{gm['model']} + {cm['model']}", "wall_s": max(gm["wall_s"], cm["wall_s"]),
            "codex": {k: cm.get(k) for k in ("model", "effort", "res", "wall_s", "usage")}}
    return data, meta


def finish(data, meta, lines, offset, mode, src, out, hard_only):
    issues = data.get("issues", [])
    for it in issues:
        t = (tc_seconds(it) if it.get("tc") else float(it.get("t") or 0)) + offset
        it["t"] = round(t, 1)
        if it.get("t_end") is not None:
            it["t_end"] = round(float(it["t_end"]) + offset, 1)
        it["tc"] = tc(t)
        model_line = it.get("line_id") or ""
        if lines:
            lid = line_at(lines, t)
            ml = next((l for l in lines if l["id"] == model_line and l["start"] is not None), None)
            if ml and ml["start"] - 2.5 <= t <= ml["end"] + 2.5:   # 模型给的句 id 和时间对得上（±2.5 s）就用它
                lid = model_line
            if lid and model_line and lid != model_line:
                it["line_id_model"] = model_line
            it["line_id"] = lid or model_line
        cat = it.get("category")
        if cat in FORCE_HARD and it.get("kind") != "硬伤":
            it["kind_model"], it["kind"] = it.get("kind"), "硬伤"
        elif cat in FORCE_TASTE and it.get("kind") != "口味":
            it["kind_model"], it["kind"] = it.get("kind"), "口味"
    if hard_only:
        issues = [i for i in issues if i.get("kind") == "硬伤"]
    issues.sort(key=lambda i: i.get("t", 0))
    data["issues"] = issues
    data["meta"] = {**meta, "mode": mode, "source": src, "offset": offset,
                    "time": time.strftime("%Y-%m-%d %H:%M")}
    out = Path(out)
    out.parent.mkdir(parents=True, exist_ok=True)
    jpath = out.with_suffix(".json")
    jpath.write_text(json.dumps(data, ensure_ascii=False, indent=1))
    if out.suffix != ".json":
        out.write_text(render_md(data))
    u = meta["usage"]
    print(f"{len(issues)} issues · {meta['model']} · in {u.get('promptTokenCount')} out {u.get('candidatesTokenCount')}"
          f" think {u.get('thoughtsTokenCount', 0)} · ~{meta['usd_est']} USD · {meta['wall_s']} s → {out}")
    return data


def render_md(d):
    m = d["meta"]
    u = m["usage"]
    det = ", ".join(f"{x['modality']} {x['tokenCount']}" for x in u.get("promptTokensDetails", []))
    L = [f"# Gemini 看片 · {m['mode']} · {m['source']}", "",
         f"{m['time']}｜{m['model']}｜res {m['res'] or '默认'}｜thinking {m['thinking'] or '默认'}｜"
         f"输入 {u.get('promptTokenCount')}（{det}）｜输出 {u.get('candidatesTokenCount')} + 思考 {u.get('thoughtsTokenCount', 0)}｜"
         f"≈{m['usd_est']} USD（ledger 估价）｜{m['wall_s']} s", "",
         (f"Codex：{m['codex']['model']}（{m['codex']['effort']}，{m['codex']['res']}，{m['codex']['wall_s']} s）" if m.get("codex") else ""),
         "", "> 口味类（kind=口味）只当参考，不当闸门：用户的口味和 LLM 评委不一致（2026-11-04 盲评）。", ""]
    sc = d.get("scores", {})
    if sc:
        L += ["| 维度 | 分 | 理由 |", "|---|---|---|"]
        L += [f"| {k} | {v.get('score')} | {v.get('why', '')} |" for k, v in sc.items()]
        L.append("")
    if d.get("scores_codex"):
        L += ["Codex 打分（只看帧和稿子，没有声音）：" + "，".join(f"{k} {v.get('score')}" for k, v in d["scores_codex"].items()), ""]
    L += [f"**总评**：{d.get('summary', '')}", ""]
    if d.get("chapters"):
        L += ["## 逐章过一遍", "", "| 章 | 时间 | 画面主要是 | 最大的问题 |", "|---|---|---|---|"]
        L += [f"| {c.get('chapter', '')} | {c.get('range', '')} | {c.get('seen', '').replace('|', '／')} | "
              f"{c.get('worst', '').replace('|', '／')} |" for c in d["chapters"]]
        L.append("")
    iss = d.get("issues", [])
    for kind in ("硬伤", "口味"):
        sub = [i for i in iss if i.get("kind") == kind]
        if not sub:
            continue
        L += [f"## {kind}（{len(sub)} 条）", "",
              "| 时间 | 句 | 类别 | 级别 | 视角 · 来源 | 问题（看到/听到） | 建议 |", "|---|---|---|---|---|---|---|"]
        for i in sub:
            ev = i.get("evidence", "").replace("|", "／").replace("\n", " ")
            if i.get("heard"):
                ev += f"（听到「{i['heard']}」，稿子「{i.get('expected', '')}」）"
            end = f"–{tc(i['t_end'])}" if i.get("t_end") else ""
            L.append(f"| {i['tc']}{end} | {i.get('line_id', '')} | {i.get('category')} | {i.get('severity')} | "
                     f"{i.get('perspective', '')}{' · ' + i['source'] if i.get('source') else ''} | {ev} | {i.get('fix', '').replace('|', '／')} |")
        L.append("")
    if d.get("best_moments"):
        L += ["## 做得好的", ""] + [f"- {x}" for x in d["best_moments"]] + [""]
    return "\n".join(L)


def split_spans(lines, rng, chunk_sec):
    """把 rng 切成约 chunk_sec 秒的段，切点放在句子开头（不切断句子）。"""
    a, b = rng
    starts = [l["start"] for l in lines if l["start"] is not None and a < l["start"] < b]
    cuts, cur = [a], a
    for st in starts:
        if st - cur >= chunk_sec and b - st >= chunk_sec * 0.4:
            cuts.append(st - 0.1)
            cur = st
    cuts.append(b)
    return [(cuts[i], cuts[i + 1]) for i in range(len(cuts) - 1)]


def merge_chunks(parts, spans):
    issues, summ, best = [], [], []
    tot = sum(w for _, _, w in parts) or 1
    scores = {}
    usage = {"promptTokenCount": 0, "candidatesTokenCount": 0, "thoughtsTokenCount": 0, "promptTokensDetails": []}
    det = {}
    usd, wall, models = 0.0, 0.0, set()
    for (d, m, w), sp in zip(parts, spans):
        issues += d.get("issues", [])
        summ.append(f"[{tc(sp[0])}–{tc(sp[1])}] {d.get('summary', '')}")
        best += d.get("best_moments", []) or []
        for k, v in (d.get("scores") or {}).items():
            scores.setdefault(k, []).append((v.get("score", 0), w, v.get("why", "")))
        u = m["usage"]
        for k in ("promptTokenCount", "candidatesTokenCount", "thoughtsTokenCount"):
            usage[k] += u.get(k, 0) or 0
        for x in u.get("promptTokensDetails", []):
            det[x["modality"]] = det.get(x["modality"], 0) + x["tokenCount"]
        usd += m["usd_est"]
        wall = max(wall, m["wall_s"])
        models.add(m["model"])
    usage["promptTokensDetails"] = [{"modality": k, "tokenCount": v} for k, v in det.items()]
    sc = {k: {"score": round(sum(s * w for s, w, _ in v) / tot, 1), "why": " / ".join(y for _, _, y in v)}
          for k, v in scores.items()}
    meta = {**parts[0][1], "model": "+".join(sorted(models)), "usage": usage, "usd_est": round(usd, 4),
            "wall_s": wall, "chunks": [[round(a, 1), round(b, 1)] for a, b in spans]}
    chapters = [c for d, _, _ in parts for c in (d.get("chapters") or [])]
    return {"chapters": chapters, "issues": issues, "scores": sc, "summary": "\n".join(summ), "best_moments": best}, meta


def parse_range(s):
    if not s:
        return None
    a, b = s.split("-")
    return float(a), float(b)


def frame_time(name):
    m = re.search(r"(\d+(?:\.\d+)?)s(?:\.\w+)?$", name) or re.search(r"t(\d+(?:\.\d+)?)", name)
    return float(m[1]) if m else None


def gemini_film(a, lines, rng, dur, model, res, purpose, fb):
    """Gemini 走 Vertex：每段（≈100 s，按句切）转成低清代理，base64 内联发送；超过 INLINE_MAX 就把段对半再切。"""
    spans = split_spans(lines, rng or (0.0, dur), a.chunk_sec) if a.chunk_sec else [rng or (0.0, dur)]
    tmp = tempfile.mkdtemp(prefix="review-gemini-")
    try:
        jobs, queue = [], list(spans)
        while queue:
            sp = queue.pop(0)
            out = Path(tmp) / f"proxy_{sp[0]:07.1f}.mp4"
            data = video_proxy(a.src, sp[0], sp[1], out, height=a.proxy_height)
            if len(data) > INLINE_MAX and sp[1] - sp[0] > 20:
                mid = (sp[0] + sp[1]) / 2
                queue[:0] = [(sp[0], mid), (mid, sp[1])]
                continue
            jobs.append((sp, data))
        jobs.sort(key=lambda j: j[0][0])
        spans = [j[0] for j in jobs]

        def one(job):
            sp, data = job
            part = inline_part("video/mp4", data)
            if a.fps:
                part["videoMetadata"] = {"fps": a.fps}
            secs = sp[1] - sp[0]
            part["_est"] = int(secs * (59 * (a.fps or 1) + 32))   # 实测：约 59 token/帧（low=medium）+ 32 token/s 音轨
            if DRY:
                print(f"[dry-run] 段 {tc(sp[0])}–{tc(sp[1])} 代理 {len(data) / 1e6:.1f} MB")
            use = [l for l in lines if (l["end"] or 0) > sp[0] + 0.2 and (l["start"] or 0) < sp[1] - 0.2]
            d, m = call(model, [part], film_prompt(use, a.focus, sp, a.hard_only, load_rules(a.script)),
                        issue_schema(FILM_CATS, sweep=a.sweep),
                        purpose, res, a.thinking, fallback=fb)
            span = sp[1] - sp[0]
            for it in d.get("issues", []):   # 时间换回整片时间
                raw = tc_seconds(it)
                # 模型偶尔直接写整片时间（11-28 pro 写出过超出片长的时间）：超出本段长度、又落在本段整片时间范围内的，
                # 按整片时间处理，不再加段起点
                absolute = raw > span + 2 and sp[0] - 1 <= raw <= sp[1] + 2
                it["t"] = raw if absolute else raw + sp[0]
                it.pop("tc", None)
                if it.get("t_end") is not None:
                    te = float(it["t_end"])
                    it["t_end"] = te if (absolute or (te > span + 2 and sp[0] - 1 <= te <= sp[1] + 2)) else te + sp[0]
            return d, m, span

        if len(jobs) == 1:
            data, meta, _ = one(jobs[0])
            meta["chunks"] = [[round(spans[0][0], 1), round(spans[0][1], 1)]]
        else:
            from concurrent.futures import ThreadPoolExecutor
            with ThreadPoolExecutor(max_workers=min(4, len(jobs))) as ex:
                parts = list(ex.map(one, jobs))
            data, meta = merge_chunks(parts, spans)
        meta["fps"] = a.fps or 1
        meta["proxy_mb"] = [round(len(j[1]) / 1e6, 2) for j in jobs]
        return data, meta
    finally:
        if not a.keep_tmp:
            shutil.rmtree(tmp, ignore_errors=True)


def main():
    ap = argparse.ArgumentParser(description="看片：film（Gemini / Codex / 两者合并）· stills · audio")
    ap.add_argument("mode", choices=["film", "stills", "audio"])
    ap.add_argument("src")
    ap.add_argument("--script", help="papers/<id>/script.json（时间取同目录 vo/timeline.json）")
    ap.add_argument("--paper", help="论文 id（用于 purpose；默认取 script 所在目录名）")
    ap.add_argument("--focus", default="")
    ap.add_argument("--range", help="film：只看 a-b 秒，如 110-230")
    ap.add_argument("--engine", choices=["gemini", "codex", "both"], default=DEFAULT_ENGINE,
                    help=f"film：gemini（Vertex，看画面 + 听声音）/ codex（只看抽帧拼图 + 稿子）/ both（并行跑再合并；默认 {DEFAULT_ENGINE}）")
    ap.add_argument("--chunk-sec", type=float, default=DEFAULT_CHUNK,
                    help=f"film/gemini：切成约 N 秒的段分别看（并行，按句切；默认 {DEFAULT_CHUNK:.0f}），0=整片一次请求")
    ap.add_argument("--text", help="audio：稿子文字或 @文件")
    ap.add_argument("--offset", type=float, default=0.0, help="audio：这段 wav 在 timeline 上的起点秒数")
    ap.add_argument("--model")
    ap.add_argument("--res", choices=list(RES))
    ap.add_argument("--fps", type=float, default=None, help="film/gemini：采样帧率（默认 1）")
    ap.add_argument("--thinking", choices=["low", "high"])
    ap.add_argument("--fallback", default=DEFAULT_FALLBACK, help="主模型 503/没额度时依次换的模型，逗号分隔；空串=不换")
    ap.add_argument("--sweep", action="store_true", help="先逐章过一遍（chapters 表）再列问题（实测不补召回，不推荐）")
    ap.add_argument("--proxy-height", type=int, default=540, help="film/gemini：低清代理的高度（默认 540：比 360 少把运动模糊看成花屏；token 不变，只影响内联大小）")
    ap.add_argument("--codex-model", default="gpt-6.2-astra")
    ap.add_argument("--codex-effort", default="high", help="Codex 推理强度（low / medium / high / xhigh …）")
    ap.add_argument("--codex-every", type=float, default=2.0, help="Codex：每 N 秒抽一帧（默认 2）")
    ap.add_argument("--codex-per-sheet", type=int, default=20, help="Codex：每张拼图最多几帧（默认 20，5 列）")
    ap.add_argument("--codex-timeout", type=int, default=1800)
    ap.add_argument("--keep-tmp", action="store_true", help="保留临时代理 / 拼图（排查用）")
    ap.add_argument("--dry-run", action="store_true", help="不发请求：打印每次请求的大小和 token 估算")
    ap.add_argument("--max-frames", type=int, default=24)
    ap.add_argument("--hard-only", action="store_true", help="只报硬伤（闸门用）")
    ap.add_argument("--out", required=True)
    a = ap.parse_args()
    global DRY
    DRY = a.dry_run

    pid, lines = load_lines(a.script)
    pid = a.paper or pid or Path(a.src).stem
    purpose = f"review:{pid}"
    fb = tuple(x for x in a.fallback.split(",") if x)
    model = a.model or DEFAULT_MODEL[a.mode]
    res = a.res or DEFAULT_RES[a.mode]
    src = str(Path(a.src).resolve().relative_to(ROOT)) if str(Path(a.src).resolve()).startswith(str(ROOT)) else Path(a.src).name

    if a.mode == "film":
        rng = parse_range(a.range)
        dur = media_duration(a.src) or 0
        if a.engine == "gemini":
            data, meta = gemini_film(a, lines, rng, dur, model, res, purpose, fb)
        elif a.engine == "codex":
            data, meta = codex_review(a.src, lines, rng, a, dur)
        else:
            from concurrent.futures import ThreadPoolExecutor
            with ThreadPoolExecutor(max_workers=2) as ex:
                fg = ex.submit(gemini_film, a, lines, rng, dur, model, res, purpose, fb)
                fc = ex.submit(codex_review, a.src, lines, rng, a, dur)
                g, c = fg.result(), fc.result()
            if not DRY:   # 两边的原始清单也各存一份，方便对账
                for tag, (d0, m0) in (("gemini", g), ("codex", c)):
                    Path(a.out).with_suffix(f".{tag}.json").write_text(
                        json.dumps({**d0, "meta": {k: v for k, v in m0.items() if k != "usage"} | {"usage": m0.get("usage")}},
                                   ensure_ascii=False, indent=1))
            data, meta = merge_engines(g, c)
        if DRY:
            print(f"[dry-run] film {dur:.0f} s · engine {a.engine}")
            return
        finish(data, meta, lines, 0.0, "film", src, a.out, a.hard_only)

    elif a.mode == "stills":
        p = Path(a.src)
        files = sorted(x for x in p.iterdir() if x.suffix.lower() in (".png", ".jpg", ".jpeg", ".webp")) if p.is_dir() else [p]
        files = files[:a.max_frames]
        parts, labels = [], []
        tmp = tempfile.mkdtemp(prefix="review-stills-")
        try:
            for x in files:
                mime, data = image_inline(x, tmp)
                parts.append(dict(inline_part(mime, data), _est=1300))   # 估算值：一张图约 1–1.3k token
                ft = frame_time(x.stem + x.suffix)
                labels.append(f"{x.name}" + (f"（{ft:.1f} s）" if ft is not None else ""))
        finally:
            shutil.rmtree(tmp, ignore_errors=True)
        data, meta = call(model, parts, stills_prompt(lines, labels, a.focus), issue_schema(FILM_CATS, sweep=a.sweep),
                          purpose, res, a.thinking, fallback=fb)
        meta["frames"] = len(files)
        if DRY:
            return
        finish(data, meta, lines, 0.0, "stills", src, a.out, a.hard_only)

    else:  # audio
        text = a.text or ""
        if text.startswith("@"):
            text = Path(text[1:]).read_text()
        use = lines
        adur = media_duration(a.src) or 0
        if lines:
            use = [l for l in lines if l["start"] is not None and l["end"] >= a.offset and l["start"] <= a.offset + adur + 0.5]
        if not use and not text:
            sys.exit("audio：需要 --script（整段 vo.wav 或配 --offset）或 --text")
        tmp = tempfile.mkdtemp(prefix="review-audio-")
        try:
            data = audio_mp3(a.src, Path(tmp) / "vo.mp3")
            if len(data) > INLINE_MAX:
                data = audio_mp3(a.src, Path(tmp) / "vo48.mp3", kbps=48)
            if len(data) > INLINE_MAX:
                sys.exit(f"audio：压缩后仍有 {len(data) / 1e6:.1f} MB，超过内联上限；请先切短（每段 ≤15 分钟）")
        finally:
            shutil.rmtree(tmp, ignore_errors=True)
        part = dict(inline_part("audio/mpeg", data), _est=int(adur * 32))   # 音频 32 token/s
        if DRY:
            print(f"[dry-run] 音频 {adur:.0f} s → MP3 {len(data) / 1e6:.1f} MB")
        data, meta = call(model, [part], audio_prompt(use, text, a.offset), issue_schema(AUDIO_CATS, audio=True, sweep=a.sweep),
                          purpose, res, a.thinking, fallback=fb)
        if DRY:
            return
        finish(data, meta, lines, a.offset, "audio", src, a.out, a.hard_only)


if __name__ == "__main__":
    main()
