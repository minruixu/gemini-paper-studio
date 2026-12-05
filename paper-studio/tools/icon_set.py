#!/usr/bin/env python3
"""MechSet 物件图标库（AI 生成，深色玻璃风，透明底）。Vertex + Codex 能力实验室 2026-11-28 采纳（双评审 PASS，见
paper-studio/upgrade-v4/vertex/judge/icons.md）。卡片：paper-studio/upgrade-v4/vertex/AI图标卡.md。

一次调用 Nano Banana 2（gemini-3.1-flash-image，Vertex）生成一张 3x2 图标板（6 个，风格天然统一），切格 + 亮度抠图成 RGBA PNG。
    python3 paper-studio/tools/icon_set.py make <库名> --spec spec.json [--model gemini-3.1-flash-image]
    python3 paper-studio/tools/icon_set.py list                    # 库里已有的图标（先复用，缺了再生成）
    python3 paper-studio/tools/icon_set.py rekey <库名>             # 只重新切格 / 抠图（调阈值用，不花钱）
spec.json：[{"name": "dataset", "accent": "teal #2dd4bf", "object": "a short stack of glass discs (a database)"}, ...]（≤ 6 个）
输出 assets/icons/v4/<库名>/<name>.png（引擎 URL：/assets/icons/v4/<库名>/<name>.png） + sheet.png + manifest.json（模型、提示词、日期、"ai_generated": true）。

护栏（双评审的条件）：
- 只给「通用物件」做图标（模型、程序、打分器、沙箱、数据集、测试、存档…）；论文自己的符号、后面要和原图逐项核对的物件，继续用 paperBit。
- 同一概念跨期用同一个图标（先 list，有就复用）；不要每篇重新生成。
- 用了 AI 图标的布景，schematic 角标后面加「图标 AI 生成」；不画论文没有的模块；图标里没有字和数字。
- 成片尺寸（图标高 ≥ 80 px）下验收：轮廓要能分开（模型 vs 程序），辉光压住，浅色纸卡上不加深色底板。
每张图标板约 0.10 美元（官方价 2K 输出 1680 tok × $60/M），账本 purpose = icons:<库名>。只发物件的通用描述，不发论文内容和个人信息。
"""
import argparse, json, sys, time
from pathlib import Path
from PIL import Image

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import gemini_api as G

LIB = HERE.parents[1] / "assets/icons/v4"          # served as /assets/icons/v4/<库名>/<name>.png
STYLE = ("Icon set, 3 columns by 2 rows, six separate icons, each centred in its own equal square cell with generous empty "
         "space around it. Uniform style for all six: dark smoked-glass material, translucent, soft rim light and a subtle "
         "inner glow in the icon's accent colour, gentle 3/4 isometric view, minimal and clean, simple silhouette that "
         "reads at small size, no text, no letters, no numbers, no labels, no frames, no grid lines. Background: pure flat "
         "black #000000 everywhere, no floor, no reflections, no vignette. Icons, left to right, top row then bottom row: ")


def key_black(im, lo=24, hi=80):
    """亮度抠图：近黑 -> 透明，颜色反预乘（黑底上生成的发光 / 玻璃图标适用）。"""
    im = im.convert("RGB"); W, H = im.size
    px = im.load(); out = Image.new("RGBA", (W, H)); po = out.load()
    for y in range(H):
        for x in range(W):
            r, g, b = px[x, y]; m = max(r, g, b)
            a = 0 if m <= lo else 255 if m >= hi else int(255 * (m - lo) / (hi - lo))
            if a == 0:
                po[x, y] = (0, 0, 0, 0); continue
            k = 255 / a if a < 255 else 1
            po[x, y] = (min(255, int(r * k)), min(255, int(g * k)), min(255, int(b * k)), a)
    return out


def bg_level(png):
    """mean brightness of the sheet's border band (should be ~0 for a black background)."""
    im = Image.open(png).convert("L"); W, H = im.size; b = max(4, W // 60)
    px = [im.getpixel((x, y)) for x in range(0, W, 7) for y in list(range(0, b, 3)) + list(range(H - b, H, 3))]
    return sum(px) / len(px)


def cut(d, names, margin=0.04):
    sh = Image.open(d / "sheet.png").convert("RGB"); W, H = sh.size
    for i, n in enumerate(names):
        cx, cy = i % 3, i // 3
        x0, y0, x1, y1 = cx * W // 3, cy * H // 2, (cx + 1) * W // 3, (cy + 1) * H // 2
        mx, my = int((x1 - x0) * margin), int((y1 - y0) * margin)
        cell = sh.crop((x0 + mx, y0 + my, x1 - mx, y1 - my))
        small = cell.resize((cell.width // 2, cell.height // 2), Image.LANCZOS)
        # adaptive black point: some sheets put each icon on a dark-grey rounded tile; key the tile out too
        g = small.convert("L"); w, h = g.size; band = max(3, w // 12)
        ring = sorted(g.getpixel((x, y)) for x in range(0, w, 3) for y in range(h) if x < band or x >= w - band or y < band or y >= h - band)
        inner = sorted(g.getpixel((x, y)) for x in range(w // 6, w - w // 6, 4) for y in (h // 6, h - h // 6))
        lo = max(24, max(ring[int(len(ring) * 0.9)], inner[int(len(inner) * 0.5)]) + 10)
        rgba = key_black(small, lo, lo + 56)
        bb = rgba.getbbox()
        if bb:
            pad = 8
            rgba = rgba.crop((max(0, bb[0] - pad), max(0, bb[1] - pad), min(rgba.width, bb[2] + pad), min(rgba.height, bb[3] + pad)))
        rgba.save(d / f"{n}.png")


def make(lib, spec, model="gemini-3.1-flash-image"):
    assert 1 <= len(spec) <= 6, "1–6 icons per sheet"
    d = LIB / lib; d.mkdir(parents=True, exist_ok=True)
    prompt = STYLE + "; ".join(f"({i + 1}) {s['object']}, accent {s['accent']}" for i, s in enumerate(spec)) + "."
    t = time.time()
    for attempt in range(3):   # the model sometimes ignores "black background" (2026-11-28: core-b came back on white)
        ims, _ = G.gemini_image(prompt if attempt == 0 else prompt + " IMPORTANT: the background must be pure black "
                                "#000000, not white, not grey.", model=model, aspect="3:2", size="2K", purpose=f"icons:{lib}")
        if ims:
            (d / "sheet.png").write_bytes(ims[0])
            if bg_level(d / "sheet.png") <= 40:
                break
            print(f"background too bright ({bg_level(d / 'sheet.png'):.0f}), retrying", file=sys.stderr)
    else:
        raise SystemExit("no usable sheet after 3 tries (white background or safety filter) — rephrase the objects")
    cut(d, [s["name"] for s in spec])
    (d / "manifest.json").write_text(json.dumps({"ai_generated": True, "model": model, "date": time.strftime("%Y-%m-%d"),
                                                 "prompt": prompt, "icons": spec, "wall_s": round(time.time() - t, 1)},
                                                ensure_ascii=False, indent=1))
    return d


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("cmd", choices=["make", "list", "rekey"])
    ap.add_argument("lib", nargs="?")
    ap.add_argument("--spec")
    ap.add_argument("--model", default="gemini-3.1-flash-image")
    a = ap.parse_args()
    if a.cmd == "list":
        for m in sorted(LIB.glob("*/manifest.json")):
            j = json.loads(m.read_text())
            print(f"{m.parent.name:12s} {j['model']:24s} " + ", ".join(f"{s['name']}({s['object'][:38]})" for s in j["icons"]))
    elif a.cmd == "rekey":
        d = LIB / a.lib
        cut(d, [s["name"] for s in json.loads((d / "manifest.json").read_text())["icons"]])
    else:
        print(make(a.lib, json.loads(Path(a.spec).read_text()), a.model))


if __name__ == "__main__":
    main()
