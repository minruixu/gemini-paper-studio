"""PDF -> assets for a paper video.

Usage (project root):
  .tools/pdf/bin/python -I paper-studio/tools/pdf_kit.py paper-studio/papers/<id> [--svg 1,2,3 | --svg all]

Reads <dir>/paper.pdf and writes into <dir>/kit/:
  manifest.json   page sizes + every Figure/Table caption with a guessed content box, vector/raster counts
  words/pN.json   every word with its box in PDF points (top-left origin), for exact highlights
  svg/pN.svg      chosen pages as vector SVG, glyphs as paths (sharp at any zoom, same look as the PDF)
  thumbs/pN.png   small page thumbnails for the page strip

All boxes are PDF points on the unrotated page, origin top-left, so SVG viewBox = page rect and a box maps 1:1.
"""
import json, re, sys
from pathlib import Path
import pymupdf

d = Path(sys.argv[1])
svg_pages = []
doc = pymupdf.open(d / "paper.pdf")
if "--svg" in sys.argv:
    arg = sys.argv[sys.argv.index("--svg") + 1]
    svg_pages = list(range(1, len(doc) + 1)) if arg == "all" else [int(x) for x in arg.split(",") if x]
out = d / "kit"
for sub in ("words", "svg", "thumbs"):
    (out / sub).mkdir(parents=True, exist_ok=True)

CAP = re.compile(r"^(Figure|Table)\s+(\d+)\s*[|:.]")
pages, items = [], []
for pno, page in enumerate(doc, 1):
    assert page.rotation == 0, "rotated pages are not handled yet"
    W, H = page.rect.width, page.rect.height
    pages.append(dict(n=pno, w=round(W, 2), h=round(H, 2)))
    words = page.get_text("words")
    (out / "words" / f"p{pno}.json").write_text(json.dumps(
        [[round(w[0], 2), round(w[1], 2), round(w[2], 2), round(w[3], 2), w[4], w[5], w[6], w[7]] for w in words],
        ensure_ascii=False, separators=(",", ":")))
    draws = [pymupdf.Rect(dr["rect"]) for dr in page.get_drawings()]
    imgs = [pymupdf.Rect(i["bbox"]) for i in page.get_image_info()]
    for blk in page.get_text("dict")["blocks"]:
        for ln in blk.get("lines", []):
            t = "".join(s["text"] for s in ln["spans"]).strip()
            m = CAP.match(t)
            if not m:
                continue
            cap = pymupdf.Rect(ln["bbox"])
            kind, num = m.group(1), int(m.group(2))
            # content: figures sit above the caption, tables below it
            if kind == "Figure":
                win = pymupdf.Rect(0, max(0, cap.y0 - 330), W, cap.y0 - 0.5)
            else:
                win = pymupdf.Rect(0, cap.y1 + 0.5, W, min(H, cap.y1 + 240))
            parts = [r for r in draws + imgs if r.intersects(win) and r.width < W * 0.95]
            box = None
            for r in parts:
                box = r if box is None else box | r
            items.append(dict(kind=kind, num=num, page=pno, caption=t[:160],
                              caption_bbox=[round(v, 1) for v in cap],
                              content_guess=[round(v, 1) for v in box] if box else None,
                              vector_paths=sum(1 for r in draws if r.intersects(win)),
                              raster=sum(1 for r in imgs if r.intersects(win))))
    pix = page.get_pixmap(matrix=pymupdf.Matrix(96 / W, 96 / W), alpha=False)
    pix.save(out / "thumbs" / f"p{pno}.png")

for pno in svg_pages:
    svg = doc[pno - 1].get_svg_image(text_as_path=True)
    (out / "svg" / f"p{pno}.svg").write_text(svg)

(out / "manifest.json").write_text(json.dumps(dict(pdf="paper.pdf", pages=pages, items=items), ensure_ascii=False, indent=1))
print(f"pages {len(pages)} | figures/tables {len(items)} | svg {svg_pages}")
for it in items:
    print(f"  p{it['page']:>2} {it['kind']} {it['num']:>2}  vec {it['vector_paths']:>4} img {it['raster']:>2}  {it['content_guess']}")
