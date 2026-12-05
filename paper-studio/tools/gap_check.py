#!/usr/bin/env python3
"""大变化间隔预检（qc_video「大变化间隔 >12 s」同一规则），出片前用抽帧、出片后用成片，按章节判过 / 不过。

用法（项目根目录；system python3 或 .tools/sound/bin/python）：
  python3 paper-studio/tools/gap_check.py paper-studio/papers/<id>                      # 出片前：全部章节，1 s 一帧抽帧
  python3 paper-studio/tools/gap_check.py paper-studio/papers/<id> --scene abs,mot,con  # 只看这几章（每章前后各 --pad 4 s）
  python3 paper-studio/tools/gap_check.py paper-studio/prebuild/<id> --scene abs --vo vo-est
  python3 paper-studio/tools/gap_check.py paper-studio/papers/<id> --video paper-studio/exports/<id>/<名>-论文讲解-v1.mp4
  python3 paper-studio/tools/gap_check.py paper-studio/exports/<id>/<名>-论文讲解-v1.mp4 [--timeline T]   # 成片，章节按 timeline
  选项：--film film.js --vo vo --step 1 --pad 4 --fresh --limit S --one S --json OUT
退出码：0 = 全部所选章节过，1 = 有章节不过，2 = 输入有问题 / 渲染失败。

规则（同 qc_video.py）：内容带 y 120–950 缩到 192×84 灰度；与 1 s 前比 ≥ 25 % 的像素变了 > 25 级 = 一次大变化
（镜头飞行、换版、3D 平躺）；1.5 s 内的并成一次。全片的大变化把时间轴切成间隔，每个间隔归重叠最多的那一章。
每章：间隔都 ≤ limit，最多一处 ≤ one。
- 抽帧（出片前，默认）：render.mjs --stills 每 --step 秒一帧，≤ 12 帧一批、nice 10、走全机渲染槽（全片 1 s 一帧约
  300 帧，几分钟到十几分钟，长跑请套 scripts/heavy.sh；preflight.py 会套）。抽帧在 paper-studio/previews/<id>/gapcheck/
  （all/ 或 <scene>/），已有的复用，--fresh 重渲。1 s 采样只看到成片 4 fps 帧对里的 1/4：不到 1 s 的转场（两段读句之间
  纸面短暂变清、闪白）会落在两帧之间漏掉，所以超限的间隔（连同前 1 s）再按 0.25 s 补抽一遍重判；事件时刻仍可能差
  ±0.75 s，门限收紧为 limit 10 s、one 13 s（7a 批中约定「按 ≤10 s 修」）。
- 成片（--video 或直接给 mp4）：4 fps 解码（nice 10、2 线程，7 分钟片约 20 s），门限与 qc_video 相同：12 s / 15 s。
  章节按 timeline 的 scene（有论文目录或 exports/<id>/ 能找到 papers/<id>/ 时），否则按 mp4 的章节标记。
不过怎么修：只改该章模块，在长间隔里加镜头推拉 / 换版（句间至少每 8–10 s 一次），不加内容。
"""
import argparse, json, shutil, subprocess, sys
from pathlib import Path

sys.dont_write_bytecode = True
HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
PS = ROOT / "paper-studio"
sys.path.insert(0, str(HERE))
import qc_video as Q  # noqa: E402  (same folder: FF, BAND, CW, CH, FPS, cadence, chapters_of, overlap)

BAND = Q.BAND + f",scale={Q.CW}:{Q.CH}:flags=area,format=gray"


def band_png(png):
    return subprocess.run([Q.FF, "-v", "error", "-i", str(png), "-vf", BAND, "-f", "rawvideo", "-"],
                          capture_output=True, check=True).stdout


def guess_timeline(film, vo="vo"):
    """paper-studio/exports/<id>/x.mp4 -> paper-studio/papers/<id>/<vo>/timeline.json (or None)"""
    p = Path(film).resolve()
    for d in p.parents:
        if d.name == "exports" and len(p.relative_to(d).parts) >= 2:
            c = d.parent / "papers" / p.relative_to(d).parts[0] / vo / "timeline.json"
            return c if c.exists() else None
    return None


def scene_chapters(tl):
    """consecutive scene runs -> [[start, end, scene]] (first starts at 0, last ends at duration), like qc_video"""
    chs = []
    for L in tl["lines"]:
        if not chs or chs[-1][2] != L["scene"]:
            chs.append([L["start"] if chs else 0.0, None, L["scene"]])
    for i in range(len(chs) - 1):
        chs[i][1] = chs[i + 1][0]
    chs[-1][1] = tl["duration"]
    return chs


def big_events(times, frames, thr=25, share=0.25):
    """times sorted; a big change at times[i] when ≥ share of pixels differ by > thr against the frame 1 s before"""
    idx = {round(t, 2): i for i, t in enumerate(times)}
    px = len(frames[0])
    hits = []
    for i, t in enumerate(times):
        j = idx.get(round(t - 1.0, 2))
        if j is None:
            continue
        p, q = frames[j], frames[i]
        if Q.np is not None:
            a = Q.np.frombuffer(p, Q.np.uint8).astype(Q.np.int16); b = Q.np.frombuffer(q, Q.np.uint8).astype(Q.np.int16)
            n = int((Q.np.abs(a - b) > thr).sum())
        else:
            n = sum(1 for x, y in zip(p, q) if abs(x - y) > thr)
        if n > share * px:
            hits.append(t)
    ev = []
    for t in hits:
        if not ev or t - ev[-1] > 1.5:
            ev.append(t)
    return ev


def judge(chs, ev, lo, hi, limit, one):
    """film-wide edges [lo] + ev + [hi] -> per-chapter rows (gaps owned by the chapter with most overlap)"""
    edges = [lo] + [t for t in ev if lo < t < hi] + [hi]
    gaps = [(edges[i], edges[i + 1]) for i in range(len(edges) - 1)]
    owner = lambda s, e: max(range(len(chs)), key=lambda c: Q.overlap(s, e, chs[c][0], chs[c][1]))
    rows = []
    for c, (c0, c1, name) in enumerate(chs):
        mine = [(s, e) for s, e in gaps if Q.overlap(s, e, c0, c1) > 0 and owner(s, e) == c]
        over = sorted((e - s for s, e in mine if e - s > limit + 1e-6), reverse=True)
        ok = not over or (len(over) == 1 and over[0] <= one + 1e-6)
        rows.append(dict(scene=name, start=round(c0, 2), end=round(c1, 2), big=sum(1 for t in ev if c0 <= t < c1),
                         gaps=[(round(s, 2), round(e, 2)) for s, e in mine], longest=round(max((e - s for s, e in mine), default=0), 1),
                         over=[round(x, 1) for x in over], ok=ok))
    return rows


def stills_mode(a, d):
    tl = json.loads((d / a.vo / "timeline.json").read_text())
    chs = scene_chapters(tl)
    want = None if a.scene == "all" else [s for s in a.scene.split(",") if s]
    if want:
        missing = [s for s in want if s not in {c[2] for c in chs}]
        if missing:
            print(f"timeline 里没有 scene {missing}；有：{' '.join(dict.fromkeys(c[2] for c in chs))}"); sys.exit(2)
    k = round(1 / a.step)
    if abs(k * a.step - 1) > 1e-6:
        print("--step 必须整除 1 s（1、0.5、0.25）"); sys.exit(2)
    dur = tl["duration"]
    jobs = []                                            # (dir, times, lo, hi, chapters)
    if not want:
        ts = [round(i * a.step, 2) for i in range(int((dur - 0.05) / a.step) + 1)]
        jobs.append((PS / "previews" / d.name / "gapcheck" / "all", ts, 0.0, ts[-1], chs))
    else:
        for c in chs:
            if c[2] not in want:
                continue
            t0, t1 = max(0.0, c[0] - a.pad), min(dur - 0.05, c[1] + a.pad)
            ts = [round(t0 + i * a.step, 2) for i in range(int((t1 - t0) / a.step) + 1)]
            jobs.append((PS / "previews" / d.name / "gapcheck" / c[2], ts, t0, ts[-1], [c]))
    film = (d / a.film).resolve()
    rows, rendered, refined = [], 0, 0

    def render(out, todo, label):
        nonlocal rendered
        for i in range(0, len(todo), 12):
            batch = todo[i:i + 12]
            r = subprocess.run(["nice", "-n", "10", "node", str(PS / "engine/render.mjs"), "--film", str(film.relative_to(PS)),
                                "--vo", a.vo, "--stills", ",".join(f"{t:.2f}" for t in batch), "--out", str(out / "g")],
                               cwd=ROOT, capture_output=True, text=True)
            if r.returncode:
                print("render.mjs 失败：\n" + r.stdout[-800:] + r.stderr[-800:]); sys.exit(2)
            rendered += len(batch)
            print(f"  {label} {out.name} {min(i + 12, len(todo))}/{len(todo)}", flush=True)

    for out, ts, lo, hi, cs in jobs:
        if a.fresh and out.exists():
            shutil.rmtree(out)
        out.mkdir(parents=True, exist_ok=True)
        name = lambda t: out / f"g_{t:.2f}s.png"
        render(out, [t for t in ts if not name(t).exists()], "抽帧")
        fr = {t: band_png(name(t)) for t in ts}
        ev = big_events(ts, [fr[t] for t in ts])
        res = judge(cs, ev, lo, hi, a.limit, a.one)
        # refine: a transition that lasts < 1 s (blur lifting between two reads, a flash) falls between 1 s samples.
        # Re-sample every over-limit gap (and the second before it) at 0.25 s, like qc_video's 4 fps, and judge again.
        extra = set()
        if a.step > 0.25 + 1e-9:
            for r in res:
                for s0, e0 in r["gaps"]:
                    if e0 - s0 > a.limit + 1e-6:
                        g0 = max(lo, s0 - 1.0)
                        extra.update(round(g0 + 0.25 * j, 2) for j in range(1, int((e0 - g0) / 0.25)))
        extra = sorted(t for t in extra if t not in fr and lo <= t <= hi)
        if extra:
            render(out, [t for t in extra if not name(t).exists()], "加密")
            refined += len(extra)
            fr.update({t: band_png(name(t)) for t in extra})
            allt = sorted(fr)
            ev = big_events(allt, [fr[t] for t in allt])
            res = judge(cs, ev, lo, hi, a.limit, a.one)
        for r in res:
            r["stills"] = str(out.relative_to(ROOT))
            rows.append(r)
    return rows, f"抽帧每 {a.step:g} s，超限间隔加密到 0.25 s（加密 {refined} 帧；本次新渲 {rendered} 帧）"


def video_mode(a, video, tlp):
    tl = json.loads(Path(tlp).read_text()) if tlp else None
    chs = scene_chapters(tl) if tl else Q.chapters_of(video, None)
    p = subprocess.run(["nice", "-n", "10", Q.FF, "-v", "error", "-threads", "2", "-i", str(video), "-an", "-sn", "-dn",
                        "-vf", f"fps={Q.FPS},{BAND}", "-f", "rawvideo", "-"], capture_output=True)
    if p.returncode or not p.stdout:
        print(f"解码失败：{p.stderr.decode(errors='ignore')[-400:]}"); sys.exit(2)
    n = len(p.stdout) // (Q.CW * Q.CH)
    dur = n / Q.FPS
    if not chs:
        chs = [[0.0, dur, "film"]]
    chs[-1][1] = max(chs[-1][1] or dur, dur)
    _, big, _ = Q.cadence(p.stdout)
    ev = []
    for i, b in enumerate(big):
        if b and (not ev or i / Q.FPS - ev[-1] > 1.5):
            ev.append(i / Q.FPS)
    rows = judge(chs, ev, 0.0, dur, a.limit, a.one)
    if a.scene != "all":
        want = set(a.scene.split(","))
        rows = [r for r in rows if r["scene"] in want]
    return rows, f"成片 4 fps（{dur:.1f} s）"


def main():
    ap = argparse.ArgumentParser(description="大变化间隔预检（说明见文件头）", formatter_class=argparse.RawDescriptionHelpFormatter,
                                 epilog=__doc__.split("\n\n")[1])
    ap.add_argument("target", help="论文目录（出片前抽帧）或成片 mp4")
    ap.add_argument("--scene", default="all", help="all（默认）或 scene 名，逗号分隔（abs,mot,con）")
    ap.add_argument("--video", default=None, help="用成片代替抽帧")
    ap.add_argument("--timeline", default=None, help="成片模式的 timeline.json（默认从论文目录 / exports 路径找）")
    ap.add_argument("--film", default="film.js"); ap.add_argument("--vo", default="vo")
    ap.add_argument("--step", type=float, default=1.0); ap.add_argument("--pad", type=float, default=4.0)
    ap.add_argument("--fresh", action="store_true", help="抽帧重渲（不复用 previews 里的）")
    ap.add_argument("--limit", type=float, default=None, help="间隔上限（抽帧默认 10，成片默认 12）")
    ap.add_argument("--one", type=float, default=None, help="每章可放宽一处的上限（抽帧默认 13，成片默认 15）")
    ap.add_argument("--json", type=Path, default=None)
    a = ap.parse_args()
    t = Path(a.target).resolve()
    video = Path(a.video).resolve() if a.video else (t if t.is_file() else None)
    if video:
        a.limit = 12.0 if a.limit is None else a.limit; a.one = 15.0 if a.one is None else a.one
        tlp = Path(a.timeline) if a.timeline else (t / a.vo / "timeline.json" if t.is_dir() else None)
        if tlp is None or not tlp.exists():
            tlp = guess_timeline(video, a.vo)
        rows, how = video_mode(a, video, tlp)
        name = video.relative_to(ROOT) if video.is_relative_to(ROOT) else video
    else:
        if not (t / a.vo / "timeline.json").exists():
            print(f"{t} 里没有 {a.vo}/timeline.json（先配音或估时）"); sys.exit(2)
        a.limit = 10.0 if a.limit is None else a.limit; a.one = 13.0 if a.one is None else a.one
        rows, how = stills_mode(a, t)
        name = t.name
    bad = [r for r in rows if not r["ok"]]
    print(f"gap_check {name}：{how}，门限每处 ≤ {a.limit:g} s、每章一处 ≤ {a.one:g} s")
    for r in rows:
        gl = "、".join(f"{s:.0f}–{e:.0f}" for s, e in r["gaps"] if e - s > a.limit + 1e-6)
        print(f"  {'PASS' if r['ok'] else 'FAIL'} {r['scene']:10s} {r['start']:7.2f}–{r['end']:7.2f} s  大变化 {r['big']:2d} 次  "
              f"最长间隔 {r['longest']:5.1f} s" + (f"  超限 {gl} s" if gl else ""))
    if a.json:
        a.json.write_text(json.dumps(dict(target=str(name), mode=how, limit=a.limit, one=a.one, chapters=rows), ensure_ascii=False, indent=1))
    print(("PASS" if not bad else "FAIL") + f" 大变化间隔（{len(rows)} 章" + (f"，{len(bad)} 章不过：{' '.join(r['scene'] for r in bad)}" if bad else "") + "）")
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
