#!/usr/bin/env python3
"""cover.py — 论文讲解视频的封面与包装（paper-studio v4 包装实验室）

用成片里的真实画面做底图（不用 AI 生成图），排 3:4（1080×1440）和 16:9（1920×1080）两版封面；
用 agy（Gemini 4 Argon）出封面大字 / 平台标题 / 简介 / 话题，脚本机械核对数字和禁用词，再让 agy 看缩略图选定。

在 AE-Video 根目录运行，Python 用 .tools/vision（有 PIL / numpy / opencv）：
  PY=.tools/vision/bin/python

  # 一条命令出成品（约 10–15 分钟，大部分是等 agy；可放后台）
  $PY paper-studio/tools/cover.py auto paper-studio/exports/<id>/<片名>.mp4 \
      --paper paper-studio/papers/<id> --out paper-studio/exports/<id>/cover --no 03
  → cover-3x4.jpg  cover-16x9.jpg  包装.md  cover-缩略图检查.jpg  候选底图/  候选封面/  agy/

  # 分步
  $PY paper-studio/tools/cover.py frames <成片.mp4> --out <目录> [--n 10]        # 候选底图 + 编号拼图
  $PY paper-studio/tools/cover.py make 3 --frames <候选目录> --title "AI 自己/造【尺子】" \
      [--sub "副标题"] [--tag "Google · UC Berkeley · Stanford"] [--series "RSI 论文精讲"] [--no 02] \
      [--style A|B|C|D] [--num "1.92×"] --out <目录> [--name cover]
  $PY paper-studio/tools/cover.py make <图片.png> --title ... --out <目录>        # 任意图片做底
  $PY paper-studio/tools/cover.py check <封面目录>                                  # 270 px 缩略图 + 平台遮挡区示意

标题写法：「/」或换行 = 分行；【词】= 高亮关键词（只标一个；2–4 字用黄底黑字块，更长用黄字）。不写「/」时自动断成均衡的两行。
版式（--style）：D 三段式（默认，系列统一：纯黑顶、角标 + 期号 + 机构名、两行大字、副标题紧贴其下、成片画面在下方 / 右侧）
              · B（同 D，但副标题条压在画面下部）· A 暗场大字、C 数字海报（不推荐，只在特殊情况手动用；C 的标题不要重复大数字）。
16:9 一律左字右图。版式参数来自 agy 两轮看图意见（upgrade-v4/cover/agy-问答.md）；规则、禁用词见 paper-studio/包装卡.md。
"""
import argparse, json, math, re, shutil, subprocess, sys, time
from pathlib import Path

import numpy as np
import cv2
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageEnhance

ROOT = Path(__file__).resolve().parents[2]
FF = ROOT / "node_modules/@ffmpeg-installer/darwin-arm64/ffmpeg"
FONT_SC = ROOT / "assets/fonts/ofl/NotoSansSC-VF.ttf"
FONT_LAT = ROOT / "assets/fonts/ofl/Inter-VF.ttf"
AGY = Path.home() / ".local/bin/agy"
AGY_MODEL = "gemini-4-argon-high"

W34, H34 = 1080, 1440
W169, H169 = 1920, 1080
# paper-studio 成片（1920×1080）：顶栏 y≈28–88，字幕胶囊 y≈965–1047 —— 底图只取中间这块
SAFE_DEFAULT = (0, 98, 1920, 956)

SERIES_DEFAULT = "RSI 论文精讲"
D_ZOOM = 1.15          # D 版画面放大倍数（取主体最集中的窗口；agy：别切到数字）
BG = (11, 13, 18)      # 系列底色 #0B0D12
SUBC2 = (226, 232, 240)  # 副标题字色 #E2E8F0
TAGC = (248, 250, 252)   # 机构名 #F8FAFC
D169_PIC_W = 0.58      # 16:9 D 版画面占右侧宽度（左缘 30% 淡出）
D169_TXT_W = 0.52      # 16:9 D 版大字最大宽度（只伸进画面的淡出区）
D34_PIC = (0.415, 0.92)  # 3:4 D 版画面的上下沿（底部平台 UI 区可以压画面，不能压字）
ACCENT_DEFAULT = "#FFD000"      # 系列高亮色：品牌黄（agy：黑 + 黄 + 成片主色三色体系）
INK = (12, 12, 14)
WHITE = (255, 255, 255)
SUBC = (226, 229, 236)

# 平台 UI 遮挡区（比例 x0,y0,x1,y1,名称）。来自 agy 问答（upgrade-v4/cover/agy-问答.md）
UI_ZONES = {
    "34": [(0, 0.82, 1, 1, "播放量 / 账号 / 标题栏"), (0, 0, 0.22, 0.07, "置顶")],
    "169": [(0, 0.833, 1, 1, "播放 · 弹幕 · 时长"), (0, 0, 1, 0.045, "圆角"), ],
}
LIMIT_Y = {"34": 0.80, "169": 0.815}          # 大字 / 副标题底边不越过这条线

BANNED = ["炸裂", "封神", "颠覆", "吊打", "碾压", "王炸", "彻底", "史上", "最强", "无敌", "天花板", "秒杀", "完爆",
          "震惊", "人类完了", "失业", "取代人类", "逆天", "神级", "杀疯", "遥遥领先", "全网首", "必看", "绝了",
          "降维打击", "终结", "跪了", "吓傻", "细思极恐", "轰动", "完美解决", "100%", "暴涨", "狂飙", "颠覆性"]


HEADLINE = ""
# 原文（讲稿）里没有才算越界的词
CONDITIONAL = ["首次", "第一次", "SOTA", "刷新", "纪录", "砍半", "减半", "全面", "人类", "专家", "开源", "免费", "全自动",
               "零成本", "不掉点", "无损"]


def log(*a):
    print("[cover]", *a, flush=True)


# ───────────────────────────── 视频读取 ─────────────────────────────

def probe(video):
    r = subprocess.run([str(FF), "-hide_banner", "-i", str(video)], capture_output=True, text=True)
    err = r.stderr
    m = re.search(r"Duration: (\d+):(\d+):([\d.]+)", err)
    dur = int(m[1]) * 3600 + int(m[2]) * 60 + float(m[3]) if m else 0.0
    m = re.search(r"Video: .*?, (\d{3,5})x(\d{3,5})", err)
    size = (int(m[1]), int(m[2])) if m else (1920, 1080)
    chapters = []
    for cm in re.finditer(r"Chapter #\d+:\d+: start ([\d.]+), end ([\d.]+)\s*\n\s*Metadata:\s*\n\s*title\s*: (.*)", err):
        chapters.append((float(cm[1]), float(cm[2]), cm[3].strip()))
    return dur, size, chapters


def parse_srt(path):
    subs = []
    if not path or not Path(path).exists():
        return subs
    txt = Path(path).read_text(encoding="utf-8", errors="ignore")
    for block in re.split(r"\n\s*\n", txt.strip()):
        m = re.search(r"(\d+):(\d+):(\d+)[,.](\d+)\s*-->\s*(\d+):(\d+):(\d+)[,.](\d+)\s*\n(.*)", block, re.S)
        if not m:
            continue
        g = [int(x) for x in m.groups()[:8]]
        t0 = g[0] * 3600 + g[1] * 60 + g[2] + g[3] / 1000
        t1 = g[4] * 3600 + g[5] * 60 + g[6] + g[7] / 1000
        subs.append((t0, t1, m[9].strip().replace("\n", " ")))
    return subs


def at(items, t):
    for it in items:
        if it[0] <= t < it[1]:
            return it[2]
    return ""


def grab(video, t, out):
    """取一帧原尺寸画面（-ss 在前，快速定位）。"""
    subprocess.run(["nice", "-n", "10", str(FF), "-hide_banner", "-loglevel", "error", "-threads", "2",
                    "-ss", f"{t:.3f}", "-i", str(video), "-frames:v", "1", "-y", str(out)], check=True)


def safe_box(size, safe):
    if safe == "none":
        return (0, 0, size[0], size[1])
    if safe:
        return tuple(int(v) for v in safe.split(","))
    sx, sy = size[0] / 1920, size[1] / 1080
    x0, y0, x1, y1 = SAFE_DEFAULT
    return (int(x0 * sx), int(y0 * sy), int(x1 * sx), int(y1 * sy))


# ───────────────────────────── 底图打分 ─────────────────────────────

def frame_feats(rgb):
    """rgb: HxWx3 uint8（已裁掉顶栏和字幕）。"""
    f = rgb.astype(np.float32)
    gray = cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY)
    hsv = cv2.cvtColor(rgb, cv2.COLOR_RGB2HSV).astype(np.float32)
    S, V = hsv[..., 1] / 255, hsv[..., 2] / 255
    rg = f[..., 0] - f[..., 1]
    yb = 0.5 * (f[..., 0] + f[..., 1]) - f[..., 2]
    colorful = math.sqrt(rg.std() ** 2 + yb.std() ** 2) + 0.3 * math.sqrt(rg.mean() ** 2 + yb.mean() ** 2)
    gx = cv2.Sobel(gray, cv2.CV_32F, 1, 0, ksize=3)
    gy = cv2.Sobel(gray, cv2.CV_32F, 0, 1, ksize=3)
    mag = np.hypot(gx, gy)
    strong = mag > 60
    ang = (np.degrees(np.arctan2(gy, gx)) % 90)[strong]
    diag = float(((ang > 18) & (ang < 72)).mean()) if strong.any() else 0.0     # 透视 / 3D 舞台的斜线
    return dict(
        colorful=colorful,
        diag=diag,
        sharp=float(cv2.Laplacian(gray, cv2.CV_32F).var()),
        edges=float((cv2.Canny(gray, 60, 160) > 0).mean()),
        vivid=float(((S > 0.42) & (V > 0.45)).mean()),
        paper=float(((V > 0.62) & (S < 0.10)).mean()),     # 灰白论文页（agy：缩略图上是一团灰白噪点）
        dark=float((V < 0.22).mean()),
        bright=float(V.mean()),
    )


def rank01(vals):
    a = np.asarray(vals, dtype=np.float64)
    if len(a) < 2:
        return np.ones_like(a)
    return a.argsort().argsort() / (len(a) - 1)


# 开场结论句和论文标题页本身是大字 / 论文页，做封面底图会和封面大字打架 → 不加分
CH_BONUS = [(r"result|结果", 0.12), (r"hook|结论", -0.03), (r"title|论文$", -0.06), (r"method|方法|§|fig", 0.08),
            (r"abstract|摘要", 0.03)]


def chapter_bonus(title):
    t = title.lower()
    for pat, b in CH_BONUS:
        if re.search(pat, t):
            return b
    return 0.0


def saliency_cols(img_rgb):
    """列方向的「主体」能量：局部对比 + 鲜艳色 − 论文灰页。用于决定裁切窗口。"""
    sal, w = saliency_map(img_rgb)
    return sal.sum(axis=0), w


def zoom_window(img, aspect, zoom, rows=None):
    """在 img 里找宽高比 aspect、面积约 1/zoom² 的窗口，让主体能量最大（带居中偏好）。返回裁切框。
    rows：[(相对位置 0–1, 权重)]，窗口里各高度的可见程度（例如下部会被淡出 / 压副标题，就给低权重）。"""
    w, h = img.size
    ww = min(w, w / zoom)
    wh = ww / aspect
    if wh > h:
        wh = h
        ww = wh * aspect
    sal, sw = saliency_map(np.asarray(img.convert("RGB")))
    k = sw / w
    sh_ = sal.shape[0]
    cw, ch = max(1, int(ww * k)), max(1, int(wh * k))
    rows = rows or [(0, 1), (1, 1)]
    wrow = np.interp(np.linspace(0, 1, ch), [r[0] for r in rows], [r[1] for r in rows])
    cs = np.pad(sal.cumsum(1), ((0, 0), (1, 0)))                       # 行内前缀和
    bw = max(2, int(cw * 0.05))
    best, bx, by = -1e18, 0, 0
    for x in range(0, max(1, sw - cw + 1), 2):
        band = cs[:, x + cw] - cs[:, x]                                 # 每行在这几列里的能量
        edge = (cs[:, x + bw] - cs[:, x]) + (cs[:, x + cw] - cs[:, x + cw - bw])   # 左右边条：切到东西就扣分
        for y in range(0, max(1, sh_ - ch + 1), 2):
            e = float(band[y:y + ch] @ wrow) - 1.5 * float(edge[y:y + ch] @ wrow)
            e -= 1.5 * float(band[y:y + bw // 2 + 1].sum() + band[y + ch - bw // 2 - 1:y + ch].sum())
            cx, cy = (x + cw / 2) / sw - 0.5, (y + ch / 2) / sh_ - 0.5
            e *= 1.0 - 1.2 * cx * cx - 1.2 * cy * cy
            if e > best:
                best, bx, by = e, x, y
    x0, y0 = int(bx / k), int(by / k)
    return (x0, y0, x0 + int(ww), y0 + int(wh))


def pick_window(img, aspect, bg, cut_tol=0.32, steps=10, valign="top"):
    """按目标宽高比取画面：从最紧的裁切开始，逐步放宽，直到窗口左右边缘落在「空隙」里
    （边条的主体能量密度 < 窗口平均的 cut_tol），这样画面尽量大又不切到数字和图形。
    放宽到超过原图高度时上下补底色（羽化，不留接缝）。返回目标宽高比的 PIL 图。"""
    w, h = img.size
    sal, sw = saliency_map(np.asarray(img.convert("RGB")))
    k = sw / w
    col = sal.sum(axis=0)
    cs = np.concatenate([[0], np.cumsum(col)])
    best = None
    for ww in np.linspace(min(w, h * aspect), w, steps):
        cw = max(4, int(ww * k))
        bw = max(2, int(cw * 0.04))
        cand = []
        for x in range(0, sw - cw + 1):
            e = cs[x + cw] - cs[x]
            strip = (cs[x + bw] - cs[x]) + (cs[x + cw] - cs[x + cw - bw])
            dens = (strip / (2 * bw)) / max(e / cw, 1e-6)
            cand.append((e - 3.0 * strip, dens, x))
        sc, dens, x = max(cand)
        best = (ww, x / k, dens)
        if dens < cut_tol:
            break
    ww, x0, dens = best
    wh = ww / aspect
    if wh <= h:                                 # 竖向也按主体取窗
        row = sal[:, int(x0 * k):int((x0 + ww) * k)].sum(axis=1)
        rs = np.concatenate([[0], np.cumsum(row)])
        ch = max(2, int(wh * k))
        y = max(range(0, len(row) - ch + 1), key=lambda y: rs[y + ch] - rs[y]) if len(row) > ch else 0
        return img.crop((int(x0), int(y / k), int(x0 + ww), int(y / k + wh)))
    canvas = Image.new("RGB", (int(ww), int(wh)), bg)
    inner = img.crop((int(x0), 0, int(x0 + ww), h))
    f = max(6, int(h * 0.10))
    m = np.full((inner.size[1], inner.size[0]), 255, np.float32)
    ramp = np.linspace(0, 255, f)
    m[:f, :] = np.minimum(m[:f, :], ramp[:, None])
    m[-f:, :] = np.minimum(m[-f:, :], ramp[::-1][:, None])
    oy = int(h * 0.02) if valign == "top" else int((wh - h) / 2)       # 上对齐：多出来的空落在底部平台遮挡区
    canvas.paste(inner, (0, oy), Image.fromarray(m.astype(np.uint8), "L"))
    return canvas


def vignette(img, strength=0.38):
    """四周压暗，让成片画面（卡片灰底）融进纯黑底，不留接缝。"""
    w, h = img.size
    x = np.minimum(np.linspace(0, 1, w), np.linspace(1, 0, w))
    y = np.minimum(np.linspace(0, 1, h), np.linspace(1, 0, h))
    m = np.clip(np.minimum(x[None, :] / 0.10, 1) * np.minimum(y[:, None] / 0.12, 1), 0, 1)
    m = 1 - strength * (1 - m)
    a = np.asarray(img.convert("RGB")).astype(np.float32) * m[..., None]
    return Image.fromarray(a.clip(0, 255).astype(np.uint8))


def trim_paper_rows(img, min_keep=0.40):
    """去掉画面上下成片的论文页（灰白 + 文字）：留最长的一段「论文页占比 < 40%」的行。剩下不到 min_keep 就不裁。"""
    a = np.asarray(img.convert("RGB"))
    hsv = cv2.cvtColor(a, cv2.COLOR_RGB2HSV)
    gray = cv2.cvtColor(a, cv2.COLOR_RGB2GRAY).astype(np.float32)
    texture = cv2.dilate((np.abs(gray - cv2.GaussianBlur(gray, (0, 0), 2)) > 6).astype(np.uint8), np.ones((9, 9), np.uint8))
    frac = ((hsv[..., 2] > 110) & (hsv[..., 1] < 45) & (texture > 0)).mean(axis=1)    # 灰白底 + 有字的纹理
    frac = np.convolve(frac, np.ones(41) / 41, mode="same")
    ok = frac < 0.40
    best, cur, start, bs = 0, 0, 0, 0
    for i, v in enumerate(ok):
        if v:
            if cur == 0:
                start = i
            cur += 1
            if cur > best:
                best, bs = cur, start
        else:
            cur = 0
    h = a.shape[0]
    if best >= min_keep * h and best < h - 4:
        pad = int(h * 0.05)                         # 紧挨论文页的一侧再往里收 5%（论文页边缘是虚的），不留半行字
        y0 = bs + pad if bs > 0 else 0
        y1 = bs + best - pad if bs + best < h else h
        return img.crop((0, y0, img.size[0], y1))
    return img


def tame_paper(img, amount=0.6):
    """把画面里灰白的论文页压暗（缩略图上不再是一条刺眼的白带），彩色和暗部不动。"""
    a = np.asarray(img.convert("RGB")).astype(np.float32)
    hsv = cv2.cvtColor(a.astype(np.uint8), cv2.COLOR_RGB2HSV).astype(np.float32)
    m = np.clip((hsv[..., 2] - 120) / 80, 0, 1) * np.clip((40 - hsv[..., 1]) / 25, 0, 1)
    m = cv2.GaussianBlur(m, (0, 0), 6)[..., None]
    out = a * (1 - amount * m)
    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8))


def saliency_map(img_rgb):
    small = cv2.resize(img_rgb, (480, int(480 * img_rgb.shape[0] / img_rgb.shape[1])), interpolation=cv2.INTER_AREA)
    gray = cv2.cvtColor(small, cv2.COLOR_RGB2GRAY).astype(np.float32)
    contrast = np.abs(gray - cv2.GaussianBlur(gray, (0, 0), 12))
    hsv = cv2.cvtColor(small, cv2.COLOR_RGB2HSV).astype(np.float32)
    vivid = (hsv[..., 1] / 255) * (hsv[..., 2] / 255) * 255
    # 论文页（亮、灰）上的文字对比很强但不是主体：按论文页占比整片压下去
    paper = cv2.GaussianBlur(((hsv[..., 2] > 120) & (hsv[..., 1] < 30)).astype(np.float32), (0, 0), 10)
    dark_card = cv2.GaussianBlur((hsv[..., 2] < 70).astype(np.float32), (0, 0), 10)
    sal = (contrast * (1 - 0.85 * paper) + 1.2 * vivid) * (0.6 + 0.4 * dark_card + 0.4 * (1 - paper))
    sal = np.clip(cv2.GaussianBlur(sal, (0, 0), 6), 0, None)
    return sal, small.shape[1]


def best_window(cols, ncols, frac):
    ww = max(1, int(round(ncols * frac)))
    if ww >= ncols:
        return 0.0
    cs = np.concatenate([[0], np.cumsum(cols)])
    best, bx = -1e18, 0
    for x in range(0, ncols - ww + 1):
        e = cs[x + ww] - cs[x]
        c = (x + ww / 2) / ncols - 0.5
        e *= 1.0 - 1.4 * c * c
        if e > best:
            best, bx = e, x
    return bx / ncols


def crop_ratio(img, ratio, left_frac=None):
    """按 ratio(w/h) 全高裁切（太高则居中裁高）；left_frac 缺省按主体能量。"""
    w, h = img.size
    if w / h >= ratio:
        cw = int(round(h * ratio))
        if left_frac is None:
            cols, n = saliency_cols(np.asarray(img.convert("RGB")))
            left_frac = best_window(cols, n, cw / w)
        x0 = max(0, min(w - cw, int(round(left_frac * w))))
        return img.crop((x0, 0, x0 + cw, h)), x0 / w
    ch = int(round(w / ratio))
    y0 = (h - ch) // 2
    return img.crop((0, y0, w, y0 + ch)), 0.0


def base169(src):
    """16:9 横封面底图：左字右图。把主体放到右侧 58%，左边不够就用画面暗色补（agy：右移铺黑法）。"""
    src = trim_paper_rows(src, 0.62)
    w, h = src.size
    cw = int(round(h * 16 / 9))
    if cw > w:                                    # 画面比 16:9 还窄：按宽裁高
        ch = int(round(w * 9 / 16))
        return upscale(src.crop((0, (h - ch) // 2, w, (h - ch) // 2 + ch)), (W169, H169))
    P = int(cw * 0.24)
    bg = stage_bg(src)
    pad = Image.new("RGB", (w + P, h), bg)
    pad.paste(src, (P, 0))
    cols, n = saliency_cols(np.asarray(pad))
    k = n / pad.size[0]
    ww = int(cw * k)
    cs = np.concatenate([[0], np.cumsum(cols)])
    best, bx = -1e18, 0
    for x in range(0, n - ww + 1):
        xl = x + int(ww * 0.42)
        e = (cs[x + ww] - cs[xl]) - 0.5 * (cs[xl] - cs[x])
        if e > best:
            best, bx = e, x
    x0 = int(bx / k)
    x0 = max(0, min(pad.size[0] - cw, x0))
    return upscale(pad.crop((x0, 0, x0 + cw, h)), (W169, H169))


def upscale(img, size):
    out = img.resize(size, Image.LANCZOS)
    if size[0] > img.size[0] * 1.15:
        out = out.filter(ImageFilter.UnsharpMask(radius=2, percent=55, threshold=2))
    return out


def cmd_frames(a):
    video = Path(a.video).resolve()
    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    dur, size, chapters = probe(video)
    subs = parse_srt(a.srt or str(video.with_suffix(".srt")))
    box = safe_box(size, a.safe)
    log(f"{video.name}: {dur:.1f}s {size[0]}×{size[1]}，{len(chapters)} 章，{len(subs)} 条字幕；底图区域 {box}")

    # 1) 低清扫一遍：2 fps、320 宽、单进程 2 线程、nice，逐帧流式算特征（内存里只留小缩略图）
    sw, sh = 320, int(320 * size[1] / size[0]) // 2 * 2
    fps = 2.0
    bx0, by0 = int(box[0] * sw / size[0]), int(box[1] * sh / size[1])
    bx1, by1 = int(box[2] * sw / size[0]), int(box[3] * sh / size[1])
    cmd = ["nice", "-n", "10", str(FF), "-hide_banner", "-loglevel", "error", "-threads", "2", "-i", str(video),
           "-an", "-sn", "-dn", "-vf", f"fps={fps},scale={sw}:{sh}:flags=area", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"]
    p = subprocess.Popen(cmd, stdout=subprocess.PIPE)
    nbytes = sw * sh * 3
    feats, thumbs_, grays = [], [], []
    while True:
        buf = p.stdout.read(nbytes)
        if len(buf) < nbytes:
            break
        fr = np.frombuffer(buf, np.uint8).reshape(sh, sw, 3)[by0:by1, bx0:bx1]
        feats.append(frame_feats(fr))
        thumbs_.append(cv2.resize(fr, (64, 32), interpolation=cv2.INTER_AREA).astype(np.int16))
        grays.append(cv2.cvtColor(cv2.resize(fr, (160, 64), interpolation=cv2.INTER_AREA), cv2.COLOR_RGB2GRAY).astype(np.int16))
    p.wait()
    n = len(feats)
    log(f"扫描 {n} 帧")
    dprev = [0.0] + [float(np.abs(grays[i] - grays[i - 1]).mean()) for i in range(1, n)]
    stab = [max(dprev[i], dprev[i + 1] if i + 1 < n else 0) for i in range(n)]

    # 2) 打分
    R = {k: rank01([f[k] for f in feats]) for k in ("colorful", "vivid", "sharp", "edges", "diag")}
    cands = []
    for i, f in enumerate(feats):
        t = i / fps
        if t < 0.5 or t > dur - 1.5:
            continue
        reason = "过渡帧" if stab[i] > 10 else ("空画面" if f["bright"] < 0.07 or f["edges"] < 0.004 else None)
        ch, sub = at(chapters, t), at(subs, t)
        s = (0.24 * R["colorful"][i] + 0.20 * R["vivid"][i] + 0.12 * R["sharp"][i] + 0.08 * R["edges"][i]
             + 0.10 * R["diag"][i] - 0.50 * f["paper"] + 0.08 * min(f["dark"], 0.6) + chapter_bonus(ch)
             + (0.06 if re.search(r"\d.*(×|%|倍|x\b)|[×%]", sub) else 0.0)
             - 0.30 * min(stab[i] / 8.0, 1.0))
        cands.append(dict(i=i, t=round(t, 2), score=round(float(s), 4), chapter=ch, sub=sub, stab=round(stab[i], 2),
                          paper=round(f["paper"], 3), reject=reason))
    ok = sorted([c for c in cands if not c["reject"]], key=lambda c: -c["score"])

    # 3) 去重：时间隔开、画面不像、每章 ≤ 3 张
    picked, per_ch = [], {}
    for c in ok:
        if len(picked) >= a.n + 6:
            break
        if any(abs(c["t"] - q["t"]) < a.gap for q in picked):
            continue
        if any(np.abs(thumbs_[c["i"]] - thumbs_[q["i"]]).mean() < 16 for q in picked):
            continue
        if per_ch.get(c["chapter"], 0) >= 3:
            continue
        per_ch[c["chapter"]] = per_ch.get(c["chapter"], 0) + 1
        picked.append(c)

    # 4) 原尺寸取帧（每批 ≤ 8 张，批间歇一下），复核清晰度
    tmp = out / "_src"
    tmp.mkdir(exist_ok=True)
    for k, c in enumerate(picked):
        src = tmp / f"t{c['t']:07.2f}.png"
        if not src.exists():
            grab(video, c["t"], src)
        if k % 8 == 7:
            time.sleep(0.5)
        g = cv2.cvtColor(np.asarray(Image.open(src).convert("RGB").crop(box)), cv2.COLOR_RGB2GRAY)
        c["sharp_full"] = float(cv2.Laplacian(g, cv2.CV_32F).var())
        c["_src"] = src
    med = float(np.median([c["sharp_full"] for c in picked])) if picked else 0
    for c in picked:
        c["score"] = round(c["score"] + (0.06 if c["sharp_full"] >= med else -0.04 if c["sharp_full"] < 0.5 * med else 0), 4)
    picked = sorted(picked, key=lambda c: -c["score"])[: a.n]

    # 5) 裁两种比例 + 拼图
    for old in out.glob("cand-*"):
        old.unlink()
    rows = []
    for no, c in enumerate(picked, 1):
        im = Image.open(c["_src"]).convert("RGB").crop(box)
        im.save(out / f"cand-{no:02d}-src.jpg", quality=93)
        c34, l34 = crop_ratio(im, W34 / H34)
        l169 = None
        upscale(c34, (W34, H34)).save(out / f"cand-{no:02d}-34.jpg", quality=92)
        base169(im).save(out / f"cand-{no:02d}-169.jpg", quality=92)
        rows.append(dict(no=no, t=c["t"], score=c["score"], chapter=c["chapter"], sub=c["sub"], stab=c["stab"],
                         paper=c["paper"], sharp_full=round(c["sharp_full"], 1), crop34_left=round(l34, 4),
                         file34=f"cand-{no:02d}-34.jpg", file169=f"cand-{no:02d}-169.jpg",
                         src=f"cand-{no:02d}-src.jpg"))
    shutil.rmtree(tmp, ignore_errors=True)
    meta = dict(video=str(video), duration=dur, safe_box=box, rows=rows,
                rule="得分 = 色彩 + 鲜艳色占比 + 清晰度 + 边缘 + 斜线(3D 透视) − 论文灰页占比 + 暗场 + 章节加分(结果/方法；开场大字和标题页减分) "
                     "+ 字幕含数字 − 运动；去掉过渡帧 / 空画面；隔开 ≥gap 秒、画面不像、每章 ≤3 张")
    (out / "candidates.json").write_text(json.dumps(meta, ensure_ascii=False, indent=1))
    contact(out, rows, "src", out / "候选拼图-整幅.jpg")
    contact(out, rows, "34", out / "候选拼图-3x4.jpg")
    contact(out, rows, "169", out / "候选拼图-16x9.jpg")
    log(f"候选 {len(rows)} 张 → {out}（候选拼图-整幅 / 3x4 / 16x9 .jpg，candidates.json）")
    for r in rows:
        log(f"  {r['no']:2d}  {r['t']:7.2f}s  {r['score']:.3f}  {r['chapter'][:24]:24s}  {r['sub'][:30]}")
    return out


def contact(d, rows, kind, path):
    if kind == "34":
        tw, th, cols = 300, 400, 5
    elif kind == "169":
        tw, th, cols = 480, 270, 4
    else:
        tw, cols = 480, 4
        im0 = Image.open(d / rows[0]["src"])
        th = int(tw * im0.size[1] / im0.size[0])
    nrow = math.ceil(len(rows) / cols)
    pad, lab = 14, 34
    sheet = Image.new("RGB", (cols * (tw + pad) + pad, nrow * (th + lab + pad) + pad), (18, 18, 22))
    dr = ImageDraw.Draw(sheet)
    for k, r in enumerate(rows):
        x = pad + (k % cols) * (tw + pad)
        y = pad + (k // cols) * (th + lab + pad)
        key = "src" if kind == "src" else "file" + kind
        sheet.paste(Image.open(d / r[key]).convert("RGB").resize((tw, th), Image.LANCZOS), (x, y))
        dr.rounded_rectangle((x + 8, y + 8, x + 62, y + 50), 10, fill=hexrgb(ACCENT_DEFAULT))
        dr.text((x + 35, y + 29), str(r["no"]), font=font_sc(30), fill=INK, anchor="mm")
        mm, ss = divmod(r["t"], 60)
        dr.text((x, y + th + 6), f"{int(mm)}:{ss:05.2f}  {r['chapter'][:16]}", font=font_sc(18, "Medium"),
                fill=(200, 200, 205))
    sheet.save(path, quality=90)


# ───────────────────────────── 字体与排字 ─────────────────────────────

_FONTS = {}
LAT_SCALE = 1.06     # 英文 / 数字用 Inter Black，略放大以和汉字视觉等高


def font_sc(size, weight="Black"):
    key = ("sc", int(size), weight)
    if key not in _FONTS:
        f = ImageFont.truetype(str(FONT_SC), int(size))
        f.set_variation_by_name(weight)
        _FONTS[key] = f
    return _FONTS[key]


def font_lat(size, wght=900):
    key = ("lat", int(size), wght)
    if key not in _FONTS:
        f = ImageFont.truetype(str(FONT_LAT), int(size))
        f.set_variation_by_axes([32, wght])
        _FONTS[key] = f
    return _FONTS[key]


def hexrgb(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def is_lat(ch):
    return ord(ch) < 0x2000 and ch not in "【】"


def segs(text):
    """按字体切段：[(子串, 是否英文数字)]。"""
    out = []
    for ch in text:
        l = is_lat(ch)
        if out and out[-1][1] == l:
            out[-1] = (out[-1][0] + ch, l)
        else:
            out.append((ch, l))
    return out


def seg_font(size, lat, weight="Black"):
    if lat:
        return font_lat(round(size * LAT_SCALE), {"Black": 900, "Bold": 760, "Medium": 560}.get(weight, 900))
    return font_sc(size, weight)


def text_len(text, size, weight="Black", track=0.0):
    n_cjk = sum(1 for t, l in segs(text) if not l for _ in t)
    return sum(seg_font(size, l, weight).getlength(t) for t, l in segs(text)) + track * size * n_cjk


def draw_text(dr, x, y, text, size, fill, weight="Black", track=0.0):
    """在基线 (x, y) 画混排文字（track：汉字字距，字号倍数），返回 (bbox, 新 x)。"""
    boxes = []
    for t, l in segs(text):
        f = seg_font(size, l, weight)
        if l or not track:
            dr.text((x, y), t, font=f, fill=fill, anchor="ls")
            if t.strip():
                boxes.append(dr.textbbox((x, y), t, font=f, anchor="ls"))
            x += f.getlength(t)
            continue
        for ch in t:
            dr.text((x, y), ch, font=f, fill=fill, anchor="ls")
            if ch.strip():
                boxes.append(dr.textbbox((x, y), ch, font=f, anchor="ls"))
            x += f.getlength(ch) + track * size
    if not boxes:
        return (x, y, x, y), x
    return (min(b[0] for b in boxes), min(b[1] for b in boxes), max(b[2] for b in boxes), max(b[3] for b in boxes)), x


def units(s):
    """视觉字数：汉字 1，英文 / 数字 / 符号 0.55。"""
    return sum(1.0 if ord(ch) > 0x2E80 else 0.55 for ch in s if not ch.isspace()) + 0.3 * s.count(" ")


LINE_SEP = r"(?<![0-9])/|/(?![0-9])"      # 「/」分行；两边都是数字（1/3）时不算


def parse_title(title):
    """→ [[(text, hl), ...], ...]，每行一组 run。"""
    title = title.replace("\\n", "\n").replace("／", "/")
    lines = [ln.strip() for ln in re.split(LINE_SEP + r"|\n", title) if ln.strip()]
    out = []
    for ln in lines:
        runs, pos = [], 0
        for m in re.finditer(r"【(.*?)】", ln):
            if m.start() > pos:
                runs.append((ln[pos:m.start()], False))
            runs.append((m[1], True))
            pos = m.end()
        if pos < len(ln):
            runs.append((ln[pos:], False))
        out.append([r for r in runs if r[0].strip()])
    return out


def plain_title(title):
    return re.sub(r"\s+", " ", re.sub(LINE_SEP, " ", title.replace("【", "").replace("】", ""))).strip()


def split_two(runs):
    """把一行切成均衡的两行（不拆英文单词、数字、高亮词）。"""
    flat = [(ch, hl) for txt, hl in runs for ch in txt]
    n = len(flat)
    best, bk = None, None
    for k in range(2, n - 1):
        a, b = flat[k - 1][0], flat[k][0]
        if re.match(r"[A-Za-z0-9.%×+\-/$]", a) and re.match(r"[A-Za-z0-9.%×+\-/$]", b):
            continue
        if flat[k - 1][1] and flat[k][1]:
            continue
        left = "".join(c for c, _ in flat[:k])
        right = "".join(c for c, _ in flat[k:])
        cost = abs(units(left) - units(right))
        if a in "，、：；？！,:" or b == " ":
            cost -= 1.2
        if b in "，、：；？！,.":
            cost += 3
        if best is None or cost < best:
            best, bk = cost, k
    if bk is None:
        return [runs]

    def regroup(seq):
        rs = []
        for ch, hl in seq:
            if rs and rs[-1][1] == hl:
                rs[-1] = (rs[-1][0] + ch, hl)
            else:
                rs.append((ch, hl))
        rs = [(t.strip(" ，、") if i in (0, len(rs) - 1) else t, h) for i, (t, h) in enumerate(rs)]
        return [r for r in rs if r[0]]

    return [regroup(flat[:bk]), regroup(flat[bk:])]


HL_PAD = 0.10     # 色块高亮的左右内边距（字号倍数）
TRACK = -0.02     # 大字的汉字字距（agy：-2%）
LH = 1.08         # 大字行高（agy：两行收紧到 1.08）


def line_width(runs, size, mode):
    w = 0
    for t, hl in runs:
        w += text_len(t, size, track=TRACK)
        if hl and mode == "block":
            w += 2 * HL_PAD * size + 0.06 * size
    return w


def fit_title(lines, max_w, max_h, smax, smin, mode="color", lh=1.16):
    """找最大字号；单行太长时自动两行。返回 (lines, size)。"""
    cands = [lines]
    if len(lines) == 1 and units("".join(t for t, _ in lines[0])) > 5:
        cands.append(split_two(lines[0]))
    best = None
    for ls in cands:
        lo, hi, size = smin, smax, None
        while lo <= hi:
            mid = (lo + hi) // 2
            w = max(line_width(r, mid, mode) for r in ls)
            h = mid * (1 + lh * (len(ls) - 1))
            if w <= max_w and h <= max_h:
                size, lo = mid, mid + 1
            else:
                hi = mid - 1
        size = size or smin
        key = size - (4 if len(ls) > 1 else 0)
        if best is None or key > best[0]:
            best = (key, ls, size)
    return best[1], best[2]


def draw_line(dr, x, y, runs, size, acc, mode):
    """画一行（基线 y），mode=color：高亮词换色；mode=block：高亮词黑字 + 色块底。"""
    boxes = []
    for t, hl in runs:
        if hl and mode == "block":
            w = text_len(t, size, track=TRACK)
            asc = size * 0.86
            px, py = HL_PAD * size, 0.08 * size
            bb = (x, y - asc - py, x + w + 2 * px, y + size * 0.13 + py)
            dr.rounded_rectangle(bb, radius=int(size * 0.08), fill=acc + (255,))
            draw_text(dr, x + px, y, t, size, BG + (255,), track=TRACK)
            boxes.append(bb)
            x = bb[2] + 0.06 * size
            continue
        bb, x = draw_text(dr, x, y, t, size, (acc if hl else WHITE) + (255,), track=TRACK)
        boxes.append(bb)
    return (min(b[0] for b in boxes), min(b[1] for b in boxes), max(b[2] for b in boxes), max(b[3] for b in boxes))


def first_number(s):
    m = re.search(r"[$]?\d[\d,./]*(?:\s*[–\-~]\s*[$]?\d[\d,.]*)?\s*(?:×|倍|%|x\b|小时|分钟|天|个)?", s)
    return m[0].strip() if m else None


# ───────────────────────────── 合成 ─────────────────────────────

def gradient(size, stops, axis="y"):
    """stops: [(pos 0–1, alpha 0–255)] → L 蒙版。"""
    w, h = size
    n = h if axis == "y" else w
    v = np.interp(np.linspace(0, 1, n), [s[0] for s in stops], [s[1] for s in stops]).astype(np.uint8)
    arr = np.tile(v[:, None], (1, w)) if axis == "y" else np.tile(v[None, :], (h, 1))
    return Image.fromarray(arr, "L")


def darken(base, amount):
    return ImageEnhance.Brightness(ImageEnhance.Color(base).enhance(1.08)).enhance(amount)


def scrim(img, mask, color=(7, 9, 14)):
    return Image.composite(Image.new("RGB", img.size, color), img, mask)


def shadowed(base, layer, W):
    """双层阴影（agy）：硬影 85% 偏移 ~5px 模糊 2px + 环境影 60% 偏移 ~10px 模糊 24px（按 1080 宽换算）。"""
    k = W / 1080
    a = layer.split()[3]
    out = base.convert("RGBA")
    for alpha, off, blur in ((0.60, 10, 24), (0.85, 5, 2)):
        sh = Image.new("RGBA", layer.size, (0, 0, 0, 0))
        sh.putalpha(a.point(lambda v: int(v * alpha)).filter(ImageFilter.GaussianBlur(max(1, blur * k))))
        out.alpha_composite(sh, (int(off * k * 0.5), int(off * k)))
    out.alpha_composite(layer)
    return out


def draw_badge(dr, x, y, series, no, h, acc):
    """系列角标：色块「RSI 论文精讲」+ 深色「No.02」。"""
    size = int(h * 0.50)
    padx = h * 0.34
    w1 = text_len(series, size) + 2 * padx
    dr.rounded_rectangle((x, y, x + w1 + (h * 0.3 if no else 0), y + h), radius=int(h * 0.22), fill=acc + (255,))
    draw_text(dr, x + padx, y + h * 0.5 + size * 0.36, series, size, BG + (255,))
    x1 = x + w1
    if no:
        lab = f"No.{no}"
        w2 = text_len(lab, size, "Bold") + 2 * padx * 0.8
        dr.rounded_rectangle((x1, y, x1 + w2, y + h), radius=int(h * 0.22), fill=(30, 36, 48, 255))
        draw_text(dr, x1 + padx * 0.8, y + h * 0.5 + size * 0.36, lab, size, WHITE + (255,), "Bold")
        x1 += w2
    return (x, y, x1, y + h)


def stage_bg(src):
    """D 版：从画面取暗底色。"""
    a = np.asarray(src.convert("RGB").resize((64, 32))).reshape(-1, 3).astype(np.float32)
    lum = a.mean(axis=1)
    dark = a[lum <= np.percentile(lum, 30)].mean(axis=0) if len(a) else np.array([12, 14, 20])
    c = tuple(int(v) for v in np.clip(dark * 0.55, 6, 26))
    return c


def compose(bases, kind, title, sub=None, tag=None, series=SERIES_DEFAULT, no=None, style="D", accent=ACCENT_DEFAULT,
            num=None):
    """bases: dict(34=PIL, 169=PIL, src=PIL)。kind: '34' | '169'。返回 (RGB 图, 报告)。"""
    if style in ("D", "B"):
        return compose_stage(bases, kind, title, sub, tag, series, no, style, accent)
    return compose_poster(bases, kind, title, sub, tag, series, no, style, accent, num)


def badge_row(dr, W, H, M, is34, series, no, tag, acc, boxes, rep):
    """左上：系列角标 + 期号 + 机构名（同一行放不下就换行）。返回角标区底边 y。"""
    bh = int(H * (0.045 if is34 else 0.078))
    top = int(H * 0.085)
    yend = top
    if series:
        bb = draw_badge(dr, M, top, series, no, bh, acc)
        boxes.append(("角标", bb))
        yend = bb[3]
        if not no:
            rep["warnings"].append("没有期号（--no），系列感会弱：请总导演给本篇定期号")
    if tag:
        ts_ = int(bh * (0.50 if is34 else 0.58))
        bx1 = boxes[-1][1][2] if series else M
        if series and bx1 + bh * 0.35 + text_len(tag, ts_, "Bold") <= W - M:
            bb, _ = draw_text(dr, bx1 + bh * 0.35, top + bh * 0.5 + ts_ * 0.36, tag, ts_, TAGC + (255,), "Bold")
        else:
            bb, _ = draw_text(dr, M + 2, yend + int(bh * 0.30) + ts_ * 0.86, tag, ts_, TAGC + (255,), "Bold")
            yend = bb[3]
        boxes.append(("机构", bb))
    return yend


def sub_bar(dr, x, ys, sub, fb, acc, pill=True):
    """副标题：左侧高亮竖条 + 85% 深底 + 冷白字（agy：不要四边闭合细框）。ys 为基线。返回 bbox。"""
    w = text_len(sub, fb, "Bold")
    bar = max(6, int(fb * 0.11))
    if pill:
        bb = (x, ys - fb * 1.04, x + bar + w + fb * 0.75, ys + fb * 0.38)
        dr.rounded_rectangle(bb, radius=int(fb * 0.12), fill=BG + (217,))
        dr.rectangle((bb[0], bb[1], bb[0] + bar, bb[3]), fill=acc + (255,))
        draw_text(dr, x + bar + fb * 0.38, ys, sub, fb, SUBC2 + (255,), "Bold")
        return bb
    bb, _ = draw_text(dr, x + bar + fb * 0.38, ys, sub, fb, SUBC2 + (255,), "Bold")
    dr.rectangle((x, bb[1] - fb * 0.06, x + bar, bb[3] + fb * 0.06), fill=acc + (255,))
    return (x, bb[1], bb[2], bb[3])


def compose_stage(bases, kind, title, sub, tag, series, no, style, accent):
    """D 三段式（默认：副标题紧贴大字下方，画面完整让出来）/ B（副标题条压在画面下部）：纯黑底 #0B0D12，左上角标 + 期号 + 机构名，2 行大字，成片画面放大放在下方（3:4）或右侧（16:9）。
    参数来自 agy 两轮看图意见（upgrade-v4/cover/agy-问答.md）。"""
    is34 = kind == "34"
    W, H = (W34, H34) if is34 else (W169, H169)
    acc = hexrgb(accent)
    rep = dict(kind=kind, style=style, warnings=[])
    M = int(W * (0.07 if is34 else 0.047))
    img = Image.new("RGB", (W, H), BG)
    src0 = trim_paper_rows(bases["src"])

    # —— 画面：3:4 放在 36%（B 40%）以下到底，上缘 10% 淡入、底部 18% 压暗 ~70%；16:9 放在右侧 55%，左缘淡出
    if is34:
        py0 = int(H * (0.405 if style == "D" else 0.36))
        px0, pw, ph = 0, W, H - py0
        r_ui = (0.82 - py0 / H) / (1 - py0 / H)
        alpha_rows = [(0, 0), (0.10, 255), (r_ui, 255), (1, 76)]
        alpha_cols = None
    else:
        px0, py0 = int(W * 0.45), int(H * 0.06)
        pw, ph = W - px0, int(H * 0.88)
        r_ui = (0.833 - 0.06) / 0.88
        alpha_rows = [(0, 0), (0.08, 255), (r_ui, 255), (1, 70)]
        alpha_cols = [(0, 0), (0.26, 255), (0.90, 255), (1, 40)]          # 右缘也淡出：裁到的小字不会是硬切
    # 画面可见部分（3:4 去掉上缘淡入和底部压暗；16:9 去掉左缘淡出）里装下主体，不切数字
    if is34:
        vis_top, vis_bot = 0.10, r_ui
        vis = pick_window(src0, pw / (ph * (vis_bot - vis_top)), BG, cut_tol=0.40, valign="center")
        pic_full = Image.new("RGB", (vis.size[0], int(vis.size[1] / (vis_bot - vis_top))), BG)
        oy = int(pic_full.size[1] * vis_top)
        pic_full.paste(vis, (0, oy))
        crop_src = pic_full
    else:
        vis_l = 0.22
        vis = pick_window(src0, (pw * (1 - vis_l)) / (ph * (r_ui - 0.08)), BG, cut_tol=0.45, valign="center")
        pic_full = Image.new("RGB", (int(vis.size[0] / (1 - vis_l)), int(vis.size[1] / (r_ui - 0.08))), BG)
        pic_full.paste(vis, (pic_full.size[0] - vis.size[0], int(pic_full.size[1] * 0.08)))
        crop_src = pic_full
    box_ = (0, 0) + crop_src.size
    pic = ImageEnhance.Color(tame_paper(crop_src)).enhance(1.15)                  # 成片主色饱和度 +15%
    pic = vignette(pic)
    pic = ImageEnhance.Brightness(pic).enhance(0.96).resize((pw, ph), Image.LANCZOS)
    pic = pic.filter(ImageFilter.UnsharpMask(radius=2, percent=50, threshold=2))
    mask = np.array(gradient((pw, ph), alpha_rows), dtype=np.float32)
    if alpha_cols:
        mask = mask * np.array(gradient((pw, ph), alpha_cols, axis="x"), dtype=np.float32) / 255
    img.paste(pic, (px0, py0), Image.fromarray(mask.astype(np.uint8), "L"))
    rep["pic_box"] = [int(v) for v in box_]

    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    dr = ImageDraw.Draw(layer)
    boxes = []
    ytag = badge_row(dr, W, H, M, is34, series, no, tag, acc, boxes, rep)

    # —— 大字：高亮词 2–4 字用黄底黑字块，更长用黄字
    lines = parse_title(title)
    hl = [t for ln in lines for t, h in ln if h]
    mode = "block" if hl and units(hl[0]) <= 4.6 else "color"
    if is34:
        zone_top = max(ytag + H * 0.035, H * 0.15)
        zone_bot = H * (0.335 if style == "D" else 0.345)
        max_w, smax, smin = W - 2 * M, int(H * 0.11), 92
    else:
        zone_top, zone_bot = max(ytag + H * 0.07, H * 0.22), H * (0.56 if style == "D" else 0.60)
        max_w, smax, smin = W * 0.52 - M, int(H * 0.17), 112
    tl, ts = fit_title(lines, max_w, zone_bot - zone_top, smax, smin, mode, lh=LH)
    if ts <= smin:
        rep["warnings"].append(f"标题太长，字号到下限 {ts}px —— 建议删字")
    y = zone_top + ts * 0.90
    for ln in tl:
        boxes.append(("标题", draw_line(dr, M, y, ln, ts, acc, mode)))
        y += ts * LH
    ylast = y - ts * LH

    # —— 副标题
    sub_size = 0
    if sub:
        if style == "B":                                   # B：副标题条压在画面上（68–75% / 66–77%）
            limit = H * (0.755 if is34 else 0.775)
            cap = (W - 2 * M - 40) if is34 else (W * 0.52 - M)
            fb = sub_size = int(min(H * (0.042 if is34 else 0.068), cap / max(units(sub) + 0.8, 1)))
            bb = sub_bar(dr, M, limit - fb * 0.38, sub, fb, acc, pill=True)
        else:
            cap = (W - 2 * M - 40) if is34 else (W * 0.52 - M)
            fb = sub_size = int(min(H * (0.040 if is34 else 0.062), cap / max(units(sub) + 0.8, 1)))
            bb = sub_bar(dr, M, ylast + ts * 0.30 + fb * 1.10, sub, fb, acc, pill=False)
        boxes.append(("副标题", bb))
    rep.update(title_size=ts, sub_size=sub_size, lines=["".join(t for t, _ in l) for l in tl], highlight=mode)

    # —— 检查：出界、越过底部安全线、字压到画面主体上（3:4 大字不能伸进画面区）
    limit_y = H * LIMIT_Y[kind]
    for name, bb in boxes:
        if bb[0] < M * 0.5 or bb[2] > W - M * 0.5 or bb[1] < 0 or bb[3] > H:
            rep["warnings"].append(f"{name} 出界 {tuple(int(v) for v in bb)}")
        if name in ("标题", "副标题") and bb[3] > limit_y + 2:
            rep["warnings"].append(f"{name} 越过底部安全线 y={int(limit_y)}（{int(bb[3])}）")
        if name == "标题" and is34 and bb[3] > py0 + H * 0.06:
            rep["warnings"].append("大字伸进了画面区")
    rep["boxes"] = [[n_] + [int(v) for v in b] for n_, b in boxes]
    rep["title_px_at_270"] = round(ts * 270 / W, 1)
    rep["sub_px_at_270"] = round(sub_size * 270 / W, 1)
    return shadowed(img, layer, W).convert("RGB"), rep


def compose_poster(bases, kind, title, sub, tag, series, no, style, accent, num):
    """A 暗场大字 / C 数字海报：整幅画面压暗做底（agy 第二轮评为不推荐，只在特殊情况手动用）。"""
    is34 = kind == "34"
    W, H = (W34, H34) if is34 else (W169, H169)
    acc = hexrgb(accent)
    rep = dict(kind=kind, style=style, warnings=[])
    if style == "C":
        num = num or first_number(plain_title(title))
        if not num:
            style = "A"
            rep["warnings"].append("C 版要一个带单位的数字（--num），没有就改用 A 版")
        elif num in plain_title(title):
            rep["warnings"].append(f"大字里又写了一遍「{num}」——C 版的标题不要重复大数字")
    rep["style"] = style
    M = int(W * (0.07 if is34 else 0.047))
    limit = H * LIMIT_Y[kind]
    if style == "C":
        img = darken(bases[kind], 0.62)
        img = scrim(img, gradient((W, H), [(0, 170), (0.30, 110), (0.58, 200), (1, 245)]) if is34 else
                    gradient((W, H), [(0, 238), (0.55, 196), (0.85, 60), (1, 30)], axis="x"))
    else:
        img = darken(bases[kind], 0.80)
        if is34:
            img = scrim(img, gradient((W, H), [(0, 200), (0.22, 120), (0.36, 40), (0.50, 150), (0.74, 236), (1, 250)]))
        else:
            img = scrim(img, gradient((W, H), [(0, 238), (0.40, 214), (0.62, 70), (1, 0)], axis="x"))
            img = scrim(img, gradient((W, H), [(0, 110), (0.18, 0), (0.70, 0), (1, 190)]))
    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    dr = ImageDraw.Draw(layer)
    boxes = []
    badge_row(dr, W, H, M, is34, series, no, tag, acc, boxes, rep)
    max_w = (W - 2 * M) if is34 else W * 0.56
    sub_size = 0
    y = limit
    if style == "C":
        nf = 400 if is34 else 300
        while nf > 120 and text_len(num, nf) > (W - 2 * M if is34 else W * 0.56):
            nf -= 6
        tl, ts = fit_title(parse_title(title.replace("【", "").replace("】", "")), max_w, H * 0.20,
                           120 if is34 else 104, 64, lh=LH)
    else:
        tl, ts = fit_title(parse_title(title), max_w, H * (0.34 if is34 else 0.50), 190 if is34 else 172,
                           96 if is34 else 112, lh=LH)
    if sub:
        sub_size = int(max(40, min(ts * 0.40, 58 if is34 else 54)))
        bb = sub_bar(dr, M, y - sub_size * 0.24, sub, sub_size, acc, pill=False)
        boxes.append(("副标题", bb))
        y = bb[1] - ts * 0.40
    for ln in reversed(tl):
        boxes.append(("标题", draw_line(dr, M, y, ln, ts, acc, "color")))
        y -= ts * LH
    if style == "C":
        bb, _ = draw_text(dr, M - nf * 0.03, y + ts * LH - ts - nf * 0.12, num, nf, acc + (255,))
        boxes.append(("大数字", bb))
        rep["num_size"] = nf
    for name, bb in boxes:
        if bb[0] < M * 0.5 or bb[2] > W - M * 0.5 or bb[1] < 0 or bb[3] > H:
            rep["warnings"].append(f"{name} 出界 {tuple(int(v) for v in bb)}")
        if name in ("标题", "大数字", "副标题") and bb[3] > limit + 2:
            rep["warnings"].append(f"{name} 越过底部安全线 y={int(limit)}（{int(bb[3])}）")
    rep.update(title_size=ts, sub_size=sub_size, lines=["".join(t for t, _ in l) for l in tl])
    rep["boxes"] = [[n_] + [int(v) for v in b] for n_, b in boxes]
    rep["title_px_at_270"] = round(ts * 270 / W, 1)
    rep["sub_px_at_270"] = round(sub_size * 270 / W, 1)
    return shadowed(img, layer, W).convert("RGB"), rep


def load_bases(src, frames_dir=None):
    """src: 候选编号 / 图片路径。→ (dict(34, 169, src), 说明)"""
    if re.fullmatch(r"\d{1,2}", str(src)):
        if not frames_dir:
            sys.exit("用编号时要给 --frames <候选目录>")
        fd = Path(frames_dir)
        no = int(src)
        src = Image.open(fd / f"cand-{no:02d}-src.jpg").convert("RGB")
        return dict(**{"34": tame_paper(Image.open(fd / f"cand-{no:02d}-34.jpg").convert("RGB"), 0.45),
                       "169": tame_paper(base169(src), 0.45), "src": src}), f"{fd}/cand-{no:02d}"
    im = Image.open(src).convert("RGB")
    c34, _ = crop_ratio(im, W34 / H34)
    return {"34": tame_paper(upscale(c34, (W34, H34)), 0.45), "169": tame_paper(base169(im), 0.45), "src": im}, str(src)


def make_pair(src, frames_dir, out, name, quiet=False, **kw):
    out = Path(out)
    out.mkdir(parents=True, exist_ok=True)
    bases, desc = load_bases(src, frames_dir)
    reps = {"base": desc}
    for kind in ("34", "169"):
        im, rep = compose(bases, kind, **kw)
        fn = out / f"{name}-{'3x4' if kind == '34' else '16x9'}.jpg"
        im.save(fn, quality=93)
        rep["file"] = str(fn)
        reps[kind] = rep
        for w in rep["warnings"]:
            log(f"  ⚠ {fn.name}: {w}")
    return reps


def cmd_make(a):
    reps = make_pair(a.src, a.frames, a.out, a.name, title=a.title, sub=a.sub, tag=a.tag, series=a.series,
                     no=a.no, style=a.style, accent=a.accent, num=a.num)
    for k in ("34", "169"):
        r = reps[k]
        log(f"{Path(r['file']).name}: 版式 {r['style']}，大字 {r.get('title_size')} px（缩到 270 宽：大字 {r['title_px_at_270']} px，"
            f"副标题 {r['sub_px_at_270']} px），"
            f"{' / '.join(r.get('lines', []))}" + (f"；警告 {len(r['warnings'])}" if r["warnings"] else "；无出界"))
    thumbs([Path(reps["34"]["file"]), Path(reps["169"]["file"])], Path(a.out) / f"{a.name}-缩略图检查.jpg")


# ───────────────────────────── 检查 ─────────────────────────────

def guides(img, kind):
    im = img.convert("RGBA")
    ov = Image.new("RGBA", im.size, (0, 0, 0, 0))
    dr = ImageDraw.Draw(ov)
    W, H = im.size
    for zx0, zy0, zx1, zy1, zn in UI_ZONES[kind]:
        dr.rectangle((zx0 * W, zy0 * H, zx1 * W, zy1 * H), fill=(255, 40, 40, 80), outline=(255, 60, 60, 220), width=3)
        draw_text(dr, zx0 * W + 12, zy0 * H + W * 0.035, zn, int(W * 0.026), (255, 230, 230, 255), "Bold")
    im.alpha_composite(ov)
    return im.convert("RGB")


def thumbs(files, path, width=270):
    """缩到手机信息流大小（宽 270 px）+ 同尺寸带平台遮挡区示意，拼一张检查图。"""
    tiles = []
    for f in files:
        im = Image.open(f).convert("RGB")
        kind = "34" if im.size[0] < im.size[1] else "169"
        h = int(width * im.size[1] / im.size[0])
        tiles.append(im.resize((width, h), Image.LANCZOS))
        tiles.append(guides(im, kind).resize((width, h), Image.LANCZOS))
    pad = 12
    sheet = Image.new("RGB", (sum(t.size[0] for t in tiles) + pad * (len(tiles) + 1),
                              max(t.size[1] for t in tiles) + 2 * pad), (240, 240, 242))
    x = pad
    for t in tiles:
        sheet.paste(t, (x, pad))
        x += t.size[0] + pad
    sheet.save(path, quality=92)
    return path


def cmd_check(a):
    d = Path(a.dir)
    files = sorted(f for f in d.glob("*.jpg") if re.search(r"-(3x4|16x9)\.jpg$", f.name))
    if not files:
        sys.exit("目录里没有 *-3x4.jpg / *-16x9.jpg")
    log(f"→ {thumbs(files, d / '缩略图检查.jpg', a.width)}")


# ───────────────────────────── agy（Gemini 4 Argon） ─────────────────────────────

def run_agy(prompt, rundir, timeout_s=900, fresh=False, attach=()):
    """在空目录里跑 agy，回答缓存到 out.txt（提问没变就复用；--fresh 重问）。prompt 里只放论文内容，不放任何个人信息。"""
    rundir = Path(rundir)
    rundir.mkdir(parents=True, exist_ok=True)
    out = rundir / "out.txt"
    old = rundir / "prompt.txt"
    if out.exists() and out.stat().st_size > 50 and not fresh and old.exists() and old.read_text() == prompt:
        log(f"agy：复用 {out}（提问没变）")
        return out.read_text()
    for f in attach:
        shutil.copy(f, rundir / Path(f).name)
    (rundir / "prompt.txt").write_text(prompt)
    log(f"agy：提问中（{rundir.name}，一般要几分钟）…")
    t0 = time.time()
    with open(out, "w") as fo, open(rundir / "err.txt", "w") as fe:
        r = subprocess.run([str(AGY), "--model", AGY_MODEL, "--sandbox", "--print-timeout", f"{timeout_s}s", "-p", prompt],
                           cwd=rundir, stdout=fo, stderr=fe)
    txt = out.read_text()
    log(f"agy：{time.time() - t0:.0f}s，{len(txt)} 字，退出码 {r.returncode}")
    return txt


def extract_json(txt):
    m = re.search(r"```(?:json)?\s*(\{.*\})\s*```", txt, re.S)
    s = m[1] if m else txt[txt.find("{"): txt.rfind("}") + 1]
    try:
        return json.loads(s)
    except Exception:
        return json.loads(re.sub(r",\s*([}\]])", r"\1", s))


def pick_script(paper_dir, script=None):
    if script:
        return Path(script)
    pd = Path(paper_dir)
    vs = sorted((int(m[1]), f) for f in pd.glob("script-v*.json") if (m := re.fullmatch(r"script-v(\d+)\.json", f.name)))
    return vs[-1][1] if vs else pd / "script.json"


def paper_brief(paper_dir, script=None):
    sp = pick_script(paper_dir, script)
    d = json.loads(sp.read_text())
    lines = [ln.get("text", "") for ln in d.get("lines", []) if ln.get("text")]
    global HEADLINE
    HEADLINE = "\n".join(ln.get("text", "") for ln in d.get("lines", [])
                          if str(ln.get("scene", "")).lower() in ("hook", "abs", "abstract") or str(ln.get("id", "")).startswith(("H", "A")))
    title = d.get("paper", "")
    srcj = Path(paper_dir) / "source.json"
    if not title and srcj.exists():
        title = json.loads(srcj.read_text()).get("metadata", {}).get("title", "")
    arxiv = ""
    m = re.search(r"\d{4}\.\d{4,5}", title + " " + Path(paper_dir).name)
    if m:
        arxiv = m[0]
    return title, lines, sp, arxiv


GEN_PROMPT = """你是很懂 B站、抖音、视频号「网感」的科技内容运营。我在做中文 AI 论文讲解视频系列「{series}」（每期 3–7 分钟，配音讲课，画面是 3D 舞台和动画演示论文机制）。观众：AI 从业者、学生、关注 AI 最新进展的人。目标：看到封面和标题就想点进来学习、了解最新进展。

铁律（忠实）：
- 只能用下面「视频讲稿」里出现过的事实和数字；不加原文没有的数字、程度词和评价。「相当 / 持平 / 保留 9x%」不能说成「更强 / 不掉点」；某项不如对手就不能说「全面」；「超过人类」只能用在讲稿明说的那个任务上，并带上任务限定词。
- 数字要带主语和限定（例如「评估快 22–53 倍」不能写成「快 22–53 倍」）。可以把「约三分之一」写成「1/3」，把「一倍」写成「翻倍」，但不能改大改小。
- 禁用词：{banned}。
- 不写个人信息，不 @ 任何人。

封面大字优先讲这篇论文摘要里的主结果或核心想法（观众最关心的那件事），不要拿实现细节、环境数量、中间步骤当大字。
封面大字规则：竖封面上排 2 行，共 6–10 个汉字（英文和数字按半个字算，最多 12）；用「/」分行；只用【】标 1 个高亮词（2–4 个字，最好是数字结果或核心名词）；配一句副标题（≤14 字，补足「谁 / 做了什么」）。8 个候选要覆盖不同钩子：数字结果、反常识、提问、机制一句话（用动词，不用术语）、对比、机构背书。英文术语最多 1 个，看不懂的缩写不上封面。

论文：{title}（arXiv {arxiv}）
视频讲稿（字幕原文，事实以此为准）：
{lines}

另外，当前目录有一张图 {sheet}：从成片里截的 {nframes} 张候选底图（左上角黄色编号）。请打开看，选一张做封面底图。封面会把整幅画面放在竖封面中部、横封面右侧，上面 / 左边压大字。好底图：主体大而简单、暗底、对比强，一眼看出这篇论文讲什么（结果大数字、机制画面、3D 舞台）；不要满屏论文文字或表格，不要画面里已经有一行大标题的。

只输出一个 JSON（放在 ```json 代码块里），不要别的文字：
{{
 "base": 底图编号,
 "base_why": "一句话",
 "cover": [ {{"title": "封面大字（/ 分行，【】高亮）", "sub": "副标题", "hook": "钩子类型", "basis": "依据讲稿哪句"}} ... 共 8 个 ],
 "tag": "封面角标下的小字：机构名，用 · 分隔，≤24 个字符",
 "bilibili": [ "B站标题（22–34 字，核心钩子在前 18 字，可带【】栏目标签）" ... 5 条 ],
 "douyin": [ "抖音标题（18–30 字，第一句给结果或痛点，口语）" ... 5 条 ],
 "shipinhao": [ "视频号标题（14–22 字，稳，适合转发）" ... 3 条 ],
 "desc_bilibili": "B站简介 120–200 字：一句钩子 + 讲了什么 + 关键数字 + 论文英文原名 + arXiv 号",
 "desc_douyin": "抖音 / 视频号配文 40–80 字，口语，结尾可抛一个问题",
 "pin_comment": "置顶评论：论文英文原名 + arXiv 号 + 一句话说明适用范围或局限（讲稿里有的才写）",
 "tags": [ "话题 5 个，不带 #：1 个泛科技大词 + 2 个垂类词 + 1 个本期细分词 + 系列词「{series_tag}」" ],
 "risky": [ "你认为有标题党风险或数字容易说错的地方" ]
}}
"""

PICK_PROMPT = """你是很懂 B站、抖音、视频号「网感」的科技内容运营。当前目录有一张图 {sheet}：同一期 AI 论文讲解视频的 {n} 个封面候选，每列一个（上面是 3:4 竖封面、下面是 16:9 横封面，都已缩到手机信息流大小，宽 270 px），每列顶上有编号。请打开图片看。

候选封面大字：
{cands}

论文：{title}
视频讲稿（事实以此为准）：
{lines}

先逐个核对忠实：大字和副标题的说法是否和讲稿一致——不能把代理 / 近似说成真实结果变快了，不能把「相当」说成「更强」，不能把某个任务上的结果说成全部，不能把例子说成普遍结论。不忠实的编号放进 unfaithful，不能选。
再站在刷到它的观众（AI 从业者、学生、关注 AI 进展的人）角度：剩下的哪一个最让人想点进来学习，同时不像标题党、缩略图上一眼能读清？也看底图和排版（字够不够大、对比够不够、主体清不清楚）。
只输出一个 JSON（放在 ```json 代码块里）：
{{"could_see_image": true 或 false, "unfaithful": [编号], "unfaithful_why": "一句话", "pick": 编号, "ranking": [编号从好到差], "why": "一句话理由", "layout_fix": ["对排版的具体改进建议，最多 4 条"]}}
"""

PICK_PROMPT_TEXT = """你是很懂 B站、抖音、视频号「网感」的科技内容运营。下面是同一期 AI 论文讲解视频的封面大字候选（封面是：深色真实画面做底、白色粗黑大字、一个黄色高亮词、左上角系列角标「{series}」）。

{cands}

论文：{title}

站在刷到它的观众（AI 从业者、学生、关注 AI 进展的人）角度：哪一个最让人想点进来学习，同时不像标题党、手机缩略图上一眼能读清？
只输出一个 JSON（放在 ```json 代码块里）：{{"pick": 编号, "ranking": [编号从好到差], "why": "一句话理由"}}
"""

CN_FRAC = {"二分之一": "1/2", "三分之一": "1/3", "三分之二": "2/3", "四分之一": "1/4", "四分之三": "3/4",
           "五分之一": "1/5", "十分之一": "1/10", "一半": "1/2", "翻倍": "2×", "翻了一倍": "2×"}
UNIT_EQ = {"×": "×", "倍": "×", "x": "×", "X": "×", "%": "%", "小时": "小时", "天": "天", "分钟": "分钟",
           "个": "个", "次": "次", "题": "题", "$": "$"}


def norm(s):
    s = s.replace(",", "").replace("，", "").replace("−", "-").replace("–", "-").replace("—", "-").replace("~", "-")
    for k, v in CN_FRAC.items():
        s = s.replace(k, v)
    return s


def nums_in(s):
    """→ [(数字串, 单位)]，单位归一。"""
    s = norm(s)
    out = []
    for m in re.finditer(r"(\$?)(\d+(?:\.\d+)?(?:/\d+)?)\s*(×|倍|x(?![a-zA-Z])|X|%|小时|天|分钟|个|次|题)?", s):
        unit = "$" if m[1] else UNIT_EQ.get(m[3] or "", "")
        n = m[2]
        if "." in n and "/" not in n:
            n = n.rstrip("0").rstrip(".")                       # 49.0 = 49，13.50 = 13.5
        out.append((n, unit))
    return out


def fact_check(text, source):
    """机械核对：数字（连同单位）要在讲稿里出现过；禁用词。返回问题列表。"""
    probs = []
    src_nums = nums_in(source)
    src_set = {n for n, _ in src_nums}
    src_pairs = set(src_nums)
    plain = plain_title(text)
    for n, u in nums_in(plain):
        if n not in src_set:
            probs.append(f"数字 {n}{u} 不在讲稿里")
        elif u and u not in ("个", "次", "题") and (n, u) not in src_pairs:
            probs.append(f"{n}{u} 的单位和讲稿对不上")
    for w in BANNED:
        if w in plain:
            probs.append(f"禁用词「{w}」")
    for w in CONDITIONAL:
        if w in plain and w not in source:
            probs.append(f"「{w}」讲稿里没有")
    return probs


RESULT_UNITS = ("%", "×", "$", "小时", "天", "分钟")


def score_cover(c, headline=""):
    """封面大字的规则分：字数 6–10、两行、有高亮（2–4 字）、讲摘要里的主结果（数字在开场 / 摘要句里）、英文少。"""
    t = c["title"]
    plain = plain_title(t)
    u = units(plain.replace(" ", ""))
    s = 1.0
    s -= 0.12 * max(0, u - 10) + 0.15 * max(0, 6 - u)
    hl = re.findall(r"【(.*?)】", t)
    s += 0.15 if hl else -0.2
    if hl and not (1.5 <= units(hl[0]) <= 4.5):
        s -= 0.08
    ns = nums_in(plain + " " + c.get("sub", ""))
    if any(u in RESULT_UNITS or "/" in n for n, u in ns):
        s += 0.10                                          # 结果型数字（倍、%、$、时长、分数）
    elif ns:
        s += 0.03                                          # 计数型数字（几个环境、几次运行）
    hn = {n for n, _ in nums_in(headline)}
    if any(n in hn for n, _ in nums_in(plain)) or any(w in headline for w in CN_FRAC if w in plain):
        s += 0.12                                          # 讲的是摘要里的主结果
    s += 0.04 if re.search(r"[？?]", plain) else 0
    s -= 0.12 * max(0, len(re.findall(r"[A-Za-z]{2,}", plain)) - 1)
    nl = len(parse_title(t))
    s -= 0.15 if nl > 2 else 0
    return round(s, 3)


def pick_sheet(pairs, path, width=270):
    tiles = []
    for k, (f34, f169) in enumerate(pairs, 1):
        a = Image.open(f34).convert("RGB").resize((width, int(width * 4 / 3)), Image.LANCZOS)
        b = Image.open(f169).convert("RGB").resize((width, int(width * 9 / 16)), Image.LANCZOS)
        col = Image.new("RGB", (width, 48 + a.size[1] + 10 + b.size[1]), (245, 245, 247))
        ImageDraw.Draw(col).text((width // 2, 24), str(k), font=font_sc(36), fill=(20, 20, 20), anchor="mm")
        col.paste(a, (0, 48))
        col.paste(b, (0, 48 + a.size[1] + 10))
        tiles.append(col)
    pad = 16
    sheet = Image.new("RGB", (len(tiles) * (width + pad) + pad, tiles[0].size[1] + 2 * pad), (245, 245, 247))
    for k, t in enumerate(tiles):
        sheet.paste(t, (pad + k * (width + pad), pad))
    sheet.save(path, quality=92)
    return path


def cmd_auto(a):
    video = Path(a.video).resolve()
    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    cand_dir, agy_dir = out / "候选底图", out / "agy"

    # 1) 候选底图（留档）+ 自动选底图：得分最高的那张（--base 可指定）
    if not (cand_dir / "candidates.json").exists() or a.fresh_frames:
        cmd_frames(argparse.Namespace(video=str(video), out=str(cand_dir), n=a.n, gap=a.gap, safe=a.safe, srt=None))
    rows = json.loads((cand_dir / "candidates.json").read_text())["rows"]
    base_no = rows[0]["no"]
    frame_sheet = cand_dir / "候选拼图-整幅.jpg"

    # 2) agy 出候选
    title, lines, sp, arxiv = paper_brief(a.paper, a.script)
    source_text = title + "\n" + "\n".join(lines)
    if a.titles:
        pack = json.loads(Path(a.titles).read_text())
    else:
        gen = GEN_PROMPT.format(series=a.series, series_tag=a.series.replace(" ", ""), banned="、".join(BANNED),
                                title=title, arxiv=arxiv or "见题名", lines="\n".join(f"- {ln}" for ln in lines),
                                sheet=frame_sheet.name, nframes=len(rows))
        txt = run_agy(gen, agy_dir / "1-候选", fresh=a.fresh, attach=[frame_sheet])
        try:
            pack = extract_json(txt)
        except Exception as e:
            sys.exit(f"agy 输出不是 JSON：{e}；见 {agy_dir / '1-候选' / 'out.txt'}")
        (out / "agy" / "1-候选" / "pack.json").write_text(json.dumps(pack, ensure_ascii=False, indent=1))
    if a.base:
        base_no, pack["base_why"] = int(a.base), "人工指定"
    elif str(pack.get("base", "")).strip().isdigit() and any(r["no"] == int(pack["base"]) for r in rows):
        base_no = int(pack["base"])
    else:
        pack["base_why"] = "规则分第一（agy 没给有效编号）"

    # 3) 机械核对 + 规则分
    covers = []
    for c in pack.get("cover", []):
        c["problems"] = fact_check(c.get("title", "") + " " + c.get("sub", ""), source_text)
        c["score"] = score_cover(c, HEADLINE) if not c["problems"] else -1
        covers.append(c)
    good = sorted([c for c in covers if not c["problems"]], key=lambda c: -c["score"])
    if not good:
        sys.exit("所有封面大字都没过核对，见 agy/1-候选/out.txt")
    top = good[: a.k]
    for key in ("bilibili", "douyin", "shipinhao"):
        pack[key + "_checked"] = [(t, fact_check(t, source_text)) for t in pack.get(key, [])]
    for key in ("desc_bilibili", "desc_douyin", "pin_comment"):
        pack[key + "_problems"] = fact_check(pack.get(key, ""), source_text)
    tag = a.tag if a.tag is not None else (pack.get("tag") or "")

    # 4) 前 k 个在同一底图上排出来，拼成 270 px 缩略图让 agy 看图选
    cdir = out / "候选封面"
    cdir.mkdir(exist_ok=True)
    for k, c in enumerate(top, 1):
        reps = make_pair(base_no, cand_dir, cdir, f"候选{k}", title=c["title"], sub=c.get("sub"), tag=tag,
                         series=a.series, no=a.no, style=a.style, accent=a.accent)
        c["files"] = [reps["34"]["file"], reps["169"]["file"]]
        c["warnings"] = reps["34"]["warnings"] + reps["169"]["warnings"]
    sheet = pick_sheet([c["files"] for c in top], cdir / "候选封面-缩略图.jpg")
    cands = "\n".join(f"{k}. {plain_title(c['title'])}（副标题：{c.get('sub', '')}）" for k, c in enumerate(top, 1))
    choice = None
    if not a.no_agy_pick:
        try:
            choice = extract_json(run_agy(PICK_PROMPT.format(sheet=sheet.name, n=len(top), cands=cands, title=title,
                                                             lines="\n".join(f"- {ln}" for ln in lines)),
                                          agy_dir / "2-看图选", fresh=a.fresh, attach=[sheet]))
            if choice.get("could_see_image") is False:
                raise ValueError("看不到图")
        except Exception as e:
            log(f"看图选失败（{e}），改用文字选")
            try:
                choice = extract_json(run_agy(PICK_PROMPT_TEXT.format(series=a.series, cands=cands, title=title),
                                              agy_dir / "2-文字选", fresh=a.fresh))
            except Exception:
                choice = None
    bad = set()
    if choice:
        for u in choice.get("unfaithful", []) or []:
            if str(u).strip().isdigit():
                bad.add(int(u))
        for k in bad:
            if 1 <= k <= len(top):
                top[k - 1]["problems"].append("agy 核对：说法和讲稿不一致" + (f"（{choice.get('unfaithful_why', '')}）" if choice.get("unfaithful_why") else ""))
    order = [int(r) for r in (choice or {}).get("ranking", []) if str(r).strip().isdigit() and 1 <= int(r) <= len(top)]
    if choice and str(choice.get("pick", "")).strip().isdigit():
        order = [int(choice["pick"])] + order
    order += list(range(1, len(top) + 1))                      # 兜底：规则分顺序
    pick = next((k for k in order if 1 <= k <= len(top) and k not in bad), None)
    if pick is None:
        sys.exit("看图候选全部被判为不忠实：见 agy/2-看图选/out.txt，换 --k 或 --fresh 重出候选")
    chosen = top[pick - 1]
    log(f"选定：{plain_title(chosen['title'])}（规则分 {chosen['score']}；agy {'选 ' + str(pick) if choice else '未参与，用规则分第一'}）")

    # 5) 成品
    reps = make_pair(base_no, cand_dir, out, "cover", title=chosen["title"], sub=chosen.get("sub"), tag=tag,
                     series=a.series, no=a.no, style=a.style, accent=a.accent)
    thumbs([Path(reps["34"]["file"]), Path(reps["169"]["file"])], out / "cover-缩略图检查.jpg")
    write_pack(out, a, title, arxiv, sp, pack, covers, top, chosen, choice, base_no, rows, reps, tag)
    log(f"完成 → {out}/cover-3x4.jpg、cover-16x9.jpg、包装.md")


def write_pack(out, a, title, arxiv, sp, pack, covers, top, chosen, choice, base_no, rows, reps, tag):
    def flag(probs):
        return "" if not probs else "　⚠ " + "；".join(probs)

    row = next(r for r in rows if r["no"] == base_no)
    mm, ss = divmod(row["t"], 60)
    try:
        spr = sp.resolve().relative_to(ROOT)
    except ValueError:
        spr = sp
    L = [f"# 包装 · {title.split(':')[0].split('：')[0]}\n",
         f"> `paper-studio/tools/cover.py auto` 生成于 {time.strftime('%Y-%m-%d %H:%M')}。事实来源：`{spr}`。"
         "大字、标题、简介由 agy（Gemini 4 Argon）出候选，脚本核对数字和禁用词，agy 看 270 px 缩略图选定。"
         "⚠ 标记的条目不要直接用。发布前人再读一遍。\n",
         "## 封面\n",
         "- 3:4（抖音 / 视频号 / B站竖版）：`cover-3x4.jpg`",
         "- 16:9（B站横版）：`cover-16x9.jpg`",
         f"- 大字：**{plain_title(chosen['title'])}**　副标题：{chosen.get('sub', '')}　角标下小字：{tag}",
         f"- 底图：候选 {base_no}（成片 {int(mm)}:{ss:05.2f}，{row['chapter']}）——{pack.get('base_why', '').rstrip('。')}；所有候选见 `候选底图/候选拼图-*.jpg`",
         f"- 版式 {a.style}，系列角标「{a.series}" + (f" · No.{a.no}" if a.no else "") + "」，高亮色 " + a.accent]
    if choice:
        L.append(f"- agy 选择理由：{choice.get('why', '')}")
        if choice.get("layout_fix"):
            L.append("- agy 的排版意见：" + "；".join(choice["layout_fix"]))
    L.append("\n## 平台标题\n")
    for key, name in (("bilibili", "B站（22–34 字）"), ("douyin", "抖音（18–30 字）"), ("shipinhao", "视频号（14–22 字）")):
        L.append(f"**{name}**\n")
        for k, (t, probs) in enumerate(pack.get(key + "_checked", []), 1):
            L.append(f"{k}. {t}{flag(probs)}")
        L.append("")
    L += ["## 简介\n", "**B站**\n", pack.get("desc_bilibili", "") + flag(pack.get("desc_bilibili_problems")) + "\n",
          "**抖音 / 视频号**\n", pack.get("desc_douyin", "") + flag(pack.get("desc_douyin_problems")) + "\n"]
    if pack.get("pin_comment"):
        L += ["**置顶评论**\n", pack["pin_comment"] + flag(pack.get("pin_comment_problems")) + "\n"]
    L += ["## 话题\n", " ".join("#" + t.lstrip("#").replace(" ", "") for t in pack.get("tags", [])) + "\n",
          "## 封面大字候选（全部）\n", "| # | 大字 | 副标题 | 钩子 | 规则分 | 核对 |", "|---|---|---|---|---|---|"]
    for k, c in enumerate(covers, 1):
        mark = " ✅ 选定" if c is chosen else (" · 进入看图" if c in top else "")
        L.append(f"| {k} | {plain_title(c['title'])}{mark} | {c.get('sub', '')} | {c.get('hook', '')} | {c['score']} | "
                 f"{'；'.join(c['problems']) or '通过'} |")
    if choice and choice.get("ranking"):
        names = []
        for r in choice["ranking"]:
            try:
                names.append(plain_title(top[int(r) - 1]["title"]))
            except Exception:
                pass
        L.append("\nagy 看图排名：" + " ＞ ".join(names))
    if pack.get("risky"):
        L.append("\n## agy 自查的风险\n")
        L += [f"- {r}" for r in pack["risky"]]
    L += ["\n## 文件\n",
          "- `cover-3x4.jpg` `cover-16x9.jpg` 成品；`cover-缩略图检查.jpg` 270 px 缩略图 + 平台遮挡区示意",
          "- `候选底图/` 候选拼图（整幅 / 3:4 / 16:9）和 candidates.json；`候选封面/` 进入看图的几版；`agy/` 提问和原始回答"]
    (out / "包装.md").write_text("\n".join(L) + "\n")


# ───────────────────────────── CLI ─────────────────────────────

def main():
    ap = argparse.ArgumentParser(description="论文讲解视频封面与包装", formatter_class=argparse.RawDescriptionHelpFormatter,
                                 epilog=__doc__)
    sp = ap.add_subparsers(dest="cmd", required=True)

    f = sp.add_parser("frames", help="从成片挑候选底图")
    f.add_argument("video")
    f.add_argument("--out", required=True)
    f.add_argument("--n", type=int, default=10)
    f.add_argument("--gap", type=float, default=6.0, help="候选之间至少隔几秒")
    f.add_argument("--safe", default=None, help="底图区域 x0,y0,x1,y1；none=整帧；缺省=去掉 paper-studio 顶栏和字幕")
    f.add_argument("--srt", default=None)

    def style_args(p):
        p.add_argument("--tag", default=None, help="角标下的小字，如机构名")
        p.add_argument("--series", default=SERIES_DEFAULT, help="系列角标；空字符串 = 不要角标")
        p.add_argument("--no", default=None, help="期号，如 02")
        p.add_argument("--style", default="D", choices=["A", "B", "C", "D"])
        p.add_argument("--accent", default=ACCENT_DEFAULT)

    m = sp.add_parser("make", help="排封面（3:4 + 16:9）")
    m.add_argument("src", help="候选编号（配 --frames）或图片路径")
    m.add_argument("--frames", default=None)
    m.add_argument("--title", required=True)
    m.add_argument("--sub", default=None)
    m.add_argument("--num", default=None, help="C 版的大数字")
    m.add_argument("--out", required=True)
    m.add_argument("--name", default="cover")
    style_args(m)

    c = sp.add_parser("check", help="缩略图检查")
    c.add_argument("dir")
    c.add_argument("--width", type=int, default=270)

    u = sp.add_parser("auto", help="全自动：底图 + agy 标题 + 封面 + 包装.md")
    u.add_argument("video")
    u.add_argument("--paper", required=True, help="paper-studio/papers/<id>")
    u.add_argument("--script", default=None, help="缺省取最新的 script-vN.json，没有则 script.json")
    u.add_argument("--out", required=True)
    u.add_argument("--n", type=int, default=10)
    u.add_argument("--gap", type=float, default=6.0)
    u.add_argument("--safe", default=None)
    u.add_argument("--base", default=None, help="指定底图编号（缺省用得分最高的）")
    u.add_argument("--k", type=int, default=4, help="进入看图比较的封面大字个数")
    u.add_argument("--titles", default=None, help="不问 agy，直接用这个 JSON（结构同 agy/1-候选/pack.json）")
    u.add_argument("--fresh", action="store_true", help="重新问 agy（缺省复用缓存）")
    u.add_argument("--fresh-frames", action="store_true")
    u.add_argument("--no-agy-pick", action="store_true", help="只用规则分选，不让 agy 看图")
    style_args(u)

    a = ap.parse_args()
    {"frames": cmd_frames, "make": cmd_make, "check": cmd_check, "auto": cmd_auto}[a.cmd](a)


if __name__ == "__main__":
    main()
