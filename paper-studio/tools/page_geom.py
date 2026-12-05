"""Page geometry for 3D staging: filled / stroked boxes and embedded image boxes of one PDF page (PDF points).

    .tools/pdf/bin/python -I paper-studio/tools/page_geom.py paper-studio/papers/<id> 3 [out.json]

Output (default paper-studio/papers/<id>/kit/geom/p<N>.json):
  { "page": [w, h], "rects": [[x0, y0, x1, y1, fill "#rrggbb"|null, stroke "#rrggbb"|null], ...],
    "images": [[x0, y0, x1, y1], ...] }
Only boxes >= 8 pt on both sides and paths that are a single rectangle-ish shape are kept, so a figure's node boxes
(fill + outline) come out as one record each. Stage3D uses them to turn a phrase on the page ("Worker Agent")
into the box that encloses it, plus the icon that sits on top of that box.
"""
import json, sys, os
import pymupdf

def hx(c):
    return None if c is None else '#%02x%02x%02x' % tuple(round(v * 255) for v in c[:3])

def main():
    paper, n = sys.argv[1], int(sys.argv[2])
    pid = os.path.basename(os.path.normpath(paper))
    out = sys.argv[3] if len(sys.argv) > 3 else os.path.join(paper, 'kit', 'geom', f'p{n}.json')
    os.makedirs(os.path.dirname(out), exist_ok=True)
    doc = pymupdf.open(os.path.join(paper, 'paper.pdf'))
    pg = doc[n - 1]
    rects = []
    for d in pg.get_drawings():
        r = d['rect']
        if r.width < 8 or r.height < 8:
            continue
        fill, stroke = d.get('fill'), d.get('color')
        if fill == (0.0, 0.0, 0.0) and stroke is None:   # black clip / mask shapes of embedded icons
            continue
        rects.append([round(r.x0, 2), round(r.y0, 2), round(r.x1, 2), round(r.y1, 2), hx(fill), hx(stroke)])
    images = [[round(v, 2) for v in im['bbox']] for im in pg.get_image_info()]
    os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
    with open(out, 'w') as f:
        json.dump({'page': [round(pg.rect.width, 2), round(pg.rect.height, 2)], 'rects': rects, 'images': images}, f)
    print(out, len(rects), 'rects', len(images), 'images')

if __name__ == '__main__':
    main()
