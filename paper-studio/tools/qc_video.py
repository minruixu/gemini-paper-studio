"""Light picture QC of a finished paper video (decode only, no render): stills, big changes, black / empty frames,
per chapter. One ffmpeg pass at nice 10, 2 threads, 480-px / 192x84 copies — about 20 s for a 7-min film.

Usage (project root; system python3 works, .tools/sound/bin/python is faster):
  python3 paper-studio/tools/qc_video.py paper-studio/exports/<id>/<名>-论文讲解-v1.mp4 [--md OUT.md] [--json OUT.json]
  options: --timeline papers/<id>/vo/timeline.json (sections from `scene` when the mp4 has no chapters)
           --full-too (also measure near-stills on the whole frame, as 02-全片视觉审查.md did)  --n 0.003  --min-run 2.5

Measures (the "content band" is y 120–950 of 1080: no top bar, no subtitles):
  近静止 near-still   ffmpeg freezedetect n=0.003 on the 480-px content band: the mean change from the run's first frame
                      stays tiny. A loupe crawling a line or small pulsing dots still count as still. Share = runs ≥ 2.5 s.
  无可见变化 no change  4 fps, 192x84 gray: < 0.2 % of the band changes by > 6 % luminance between samples 0.25 s apart.
  大变化 big change    ≥ 25 % of the band changes by > 10 % against 1 s earlier (camera flight, layout swap, 3D lie-down);
                      events within 1.5 s merge. Dark glass cards swapping on a dark background do not count (strict).
  黑帧 / 空帧          blackdetect (pix_th 0.10, pic_th 0.98) on the whole frame; "empty" = < 1 % of band pixels above 20 %
                      luminance (background only). The last 1.5 s (end fade) is ignored.
Gates (paper-video skill, references/04 + 05): no-change runs ≤ 3 s (one ≤ 4 s per chapter allowed); big-change gaps
≤ 12 s (one ≤ 15 s per chapter); no near-still run > 8 s; method chapters near-still < 30 %; frame 0 not empty;
no black / empty run ≥ 0.3 s. Exit code 1 if a gate fails (use the table, not the exit code, for old films).
"""
import argparse, json, re, shutil, subprocess, sys, tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
FF = ROOT / "node_modules/@ffmpeg-installer/darwin-arm64/ffmpeg"
FF = str(FF) if FF.exists() else (shutil.which("ffmpeg") or "ffmpeg")
FPS, CW, CH = 4, 192, 84
BAND = "crop=w=iw:h=trunc(ih*83/108/2)*2:x=0:y=trunc(ih*12/108)"   # y 120–950 of 1080
try:
    import numpy as np                                   # optional: same numbers, faster
except Exception:                                        # noqa: BLE001
    np = None


def chapters_of(video, timeline):
    out = subprocess.run([FF, "-v", "error", "-i", str(video), "-f", "ffmetadata", "-"], capture_output=True, text=True).stdout
    chs = []
    for blk in out.split("[CHAPTER]")[1:]:
        kv = dict(x.split("=", 1) for x in blk.strip().splitlines() if "=" in x)
        num, den = (int(v) for v in kv.get("TIMEBASE", "1/1000").split("/"))
        chs.append([int(kv["START"]) * num / den, int(kv["END"]) * num / den, kv.get("title", "").replace("\\", "")])
    if chs or not timeline:
        return chs
    tl = json.loads(Path(timeline).read_text())
    for L in tl["lines"]:
        if not chs or chs[-1][2] != L["scene"]:
            chs.append([L["start"] if chs else 0.0, None, L["scene"]])
    for i in range(len(chs) - 1):
        chs[i][1] = chs[i + 1][0]
    chs[-1][1] = tl["duration"]
    return chs


def runs_from_meta(path, dur):
    """freeze runs from a metadata=print file: [(start, end)]"""
    rs, s = [], None
    for ln in Path(path).read_text(errors="ignore").splitlines():
        if "freeze_start=" in ln:
            s = float(ln.split("=", 1)[1])
        elif "freeze_end=" in ln and s is not None:
            rs.append((s, float(ln.split("=", 1)[1]))); s = None
    if s is not None:
        rs.append((s, dur))
    return rs


def overlap(a, b, c0, c1):
    return max(0.0, min(b, c1) - max(a, c0))


def cadence(raw):
    """per-sample flags from the 4 fps band frames: small[i] (change i-1 -> i), big[i] (vs 1 s before), empty[i]"""
    n = len(raw) // (CW * CH)
    fr = [raw[i * CW * CH:(i + 1) * CW * CH] for i in range(n)]
    px = CW * CH
    if np is not None:
        a = np.frombuffer(raw[:n * px], np.uint8).reshape(n, px).astype(np.int16)
        small = [True] + list(((np.abs(a[1:] - a[:-1]) > 15).sum(1) > 0.002 * px))
        big = [False] * FPS + list(((np.abs(a[FPS:] - a[:-FPS]) > 25).sum(1) > 0.25 * px))
        empty = list((a > 51).sum(1) < 0.01 * px)
        return [bool(x) for x in small], [bool(x) for x in big], [bool(x) for x in empty]
    def cnt(x, y, thr):
        return sum(1 for p, q in zip(x, y) if p - q > thr or q - p > thr)
    small = [True] + [cnt(fr[i], fr[i - 1], 15) > 0.002 * px for i in range(1, n)]
    big = [False] * FPS + [cnt(fr[i], fr[i - FPS], 25) > 0.25 * px for i in range(FPS, n)]
    empty = [sum(1 for v in f if v > 51) < 0.01 * px for f in fr]
    return small, big, empty


def flag_runs(flags, want, t_of):
    """runs where flags[i] == want, as (start, end) seconds"""
    out, s = [], None
    for i, f in enumerate(flags + [not want]):
        if f == want and s is None:
            s = i
        elif f != want and s is not None:
            out.append((t_of(s), t_of(i))); s = None
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("video", type=Path)
    ap.add_argument("--timeline", default=None)
    ap.add_argument("--n", type=float, default=0.003)
    ap.add_argument("--min-run", type=float, default=2.5)
    ap.add_argument("--full-too", action="store_true")
    ap.add_argument("--md", type=Path, default=None)
    ap.add_argument("--json", type=Path, default=None)
    a = ap.parse_args()
    v = a.video.resolve()
    tmp = Path(tempfile.mkdtemp(prefix="qc_video_"))
    fz = f"freezedetect=n={a.n}:d=1"
    branches = [f"[a]{BAND},scale=480:-2,{fz},metadata=mode=print:file={tmp}/band.txt,nullsink",
                f"[b]scale=480:-2,blackdetect=d=0.25:pix_th=0.10:pic_th=0.98,nullsink",
                f"[c]fps={FPS},{BAND},scale={CW}:{CH}:flags=area,format=gray[raw]"]
    if a.full_too:
        branches.append(f"[d]scale=480:-2,{fz},metadata=mode=print:file={tmp}/full.txt,nullsink")
    branches.append(f"[e]trim=end_frame=1,{BAND},scale={CW}:{CH}:flags=area,format=gray[f0]")   # the real frame 0
    keys = "abcde"[:len(branches) - 1] + "e"
    fc = f"[0:v]split={len(branches)}" + "".join(f"[{k}]" for k in keys) + ";" + ";".join(branches)
    with open(tmp / "err.txt", "wb") as err:
        p = subprocess.run(["nice", "-n", "10", FF, "-hide_banner", "-nostats", "-v", "info", "-threads", "2", "-filter_threads", "1",
                            "-i", str(v), "-an", "-sn", "-dn", "-filter_complex", fc, "-map", "[raw]", "-f", "rawvideo", "-",
                            "-map", "[f0]", "-frames:v", "1", "-f", "rawvideo", str(tmp / "f0.raw")],
                           stdout=subprocess.PIPE, stderr=err)
    log = (tmp / "err.txt").read_text(errors="ignore")
    if p.returncode:
        print(log[-2000:]); sys.exit(2)
    m = re.search(r"Duration: (\d+):(\d+):([\d.]+)", log)
    dur = int(m.group(1)) * 3600 + int(m.group(2)) * 60 + float(m.group(3)) if m else len(p.stdout) / (CW * CH) / FPS
    chs = chapters_of(v, a.timeline) or [[0.0, dur, "film"]]
    chs[-1][1] = max(chs[-1][1], dur) if chs[-1][1] is not None else dur
    freeze = runs_from_meta(tmp / "band.txt", dur)
    freeze_full = runs_from_meta(tmp / "full.txt", dur) if a.full_too else None
    blacks = [(float(x), float(y)) for x, y in re.findall(r"black_start:\s*([\d.]+)\s+black_end:\s*([\d.]+)", log)]
    small, big, empty = cadence(p.stdout)
    f0 = (tmp / "f0.raw").read_bytes() if (tmp / "f0.raw").exists() else b""
    frame0_empty = bool(f0) and sum(1 for x in f0 if x > 51) < 0.01 * len(f0)   # fps=4 slot 0 holds a later frame
    T = lambda i: i / FPS
    still = flag_runs(small, False, lambda i: T(i - 1) if i > 0 else 0.0)   # sample i flags the change from i-1
    ev = []
    for i, b in enumerate(big):
        if b and (not ev or T(i) - ev[-1] > 1.5):
            ev.append(T(i))
    edges = [0.0] + ev + [dur]
    gaps = [(edges[i], edges[i + 1]) for i in range(len(edges) - 1)]
    empties = [r for r in flag_runs(empty, True, T) if r[1] - r[0] >= 0.3 and r[0] < dur - 1.5]
    blacks = [r for r in blacks if r[0] < dur - 1.5]
    is_method = lambda title: bool(re.search(r"Method|方法|§", title))
    owner = lambda s, e: max(((c0, c1) for c0, c1, _ in chs), key=lambda c: overlap(s, e, *c))

    rows, viol = [], []
    for c0, c1, title in chs:
        L = c1 - c0
        fr = [(max(s, c0), min(e, c1)) for s, e in freeze if overlap(s, e, c0, c1) > 0]
        share = sum(overlap(s, e, c0, c1) for s, e in freeze if e - s >= a.min_run - 1e-6) / L if L else 0
        longest = max((e - s for s, e in fr), default=0.0)
        sr = [(max(s, c0), min(e, c1)) for s, e in still if overlap(s, e, c0, c1) > 0]
        nc_long = sorted((e - s for s, e in sr), reverse=True)
        nc_over = [x for x in nc_long if x > 3.0 + 1e-6]
        nbig = sum(1 for t in ev if c0 <= t < c1)
        gmax = max((overlap(s, e, c0, c1) for s, e in gaps), default=0.0)                 # inside this chapter
        mine = [(s, e) for s, e in gaps if owner(s, e) == (c0, c1)]                     # each gap judged once
        g_over = sorted((e - s for s, e in mine if e - s > 12 + 1e-6), reverse=True)
        row = dict(title=title, start=round(c0, 2), end=round(c1, 2), dur=round(L, 1), near_still_s=round(share * L, 1),
                   near_still_pct=round(100 * share), longest_near_still=round(longest, 1),
                   longest_no_change=round(nc_long[0] if nc_long else 0, 1), no_change_over3=len(nc_over),
                   big_changes=nbig, longest_big_gap=round(gmax, 1), big_gaps_over12=len(g_over))
        if freeze_full is not None:
            row["near_still_full_pct"] = round(100 * sum(overlap(s, e, c0, c1) for s, e in freeze_full if e - s >= a.min_run - 1e-6) / L) if L else 0
        rows.append(row)
        # gates per chapter (one relaxed exception allowed each)
        if len(nc_over) > 1 or (nc_over and nc_over[0] > 4.0 + 1e-6):
            viol.append(f"{title}: 无可见变化 >3 s 共 {len(nc_over)} 段，最长 {nc_over[0]:.1f} s（每章最多 1 段且 ≤4 s）")
        if len(g_over) > 1 or (g_over and g_over[0] > 15 + 1e-6):
            viol.append(f"{title}: 大变化间隔 >12 s 共 {len(g_over)} 处，最长 {g_over[0]:.1f} s（每章最多 1 处且 ≤15 s）")
        if longest > 8 + 1e-6:
            viol.append(f"{title}: 近静止连续 {longest:.1f} s（>8 s）")
        if is_method(title) and share >= 0.30:
            viol.append(f"{title}: 方法章节近静止 {100 * share:.0f}%（目标 <30%）")
    if frame0_empty:
        viol.insert(0, "第 0 帧是空背景（开场大字和论文应该已经在画面上）")
    for s, e in blacks:
        viol.append(f"黑帧 {s:.2f}–{e:.2f} s（{e - s:.2f} s）")
    for s, e in empties:
        viol.append(f"内容区几乎全空 {s:.2f}–{e:.2f} s（{e - s:.2f} s，抽这一帧看）")

    tot_near = sum(e - s for s, e in freeze if e - s >= a.min_run - 1e-6)
    tot_full = sum(e - s for s, e in freeze_full if e - s >= a.min_run - 1e-6) if freeze_full is not None else None
    meth = [r for r in rows if is_method(r["title"])]
    meth_dur = sum(r["dur"] for r in meth)
    meth_near = sum(r["near_still_s"] for r in meth)
    nc_all = sorted(((e - s, s) for s, e in still), reverse=True)
    big_gaps = sorted(((e - s, s) for s, e in gaps), reverse=True)
    summ = dict(video=str(v.relative_to(ROOT) if v.is_relative_to(ROOT) else v), duration=round(dur, 2),
                near_still_s=round(tot_near, 1), near_still_pct=round(100 * tot_near / dur, 1),
                near_still_full_pct=round(100 * tot_full / dur, 1) if tot_full is not None else None,
                method_near_still_pct=round(100 * meth_near / meth_dur, 1) if meth_dur else None,
                near_still_runs_ge4=sum(1 for s, e in freeze if e - s >= 4), longest_near_still=round(max((e - s for s, e in freeze), default=0), 1),
                no_change_runs_over3=sum(1 for x, _ in nc_all if x > 3), no_change_runs_ge4=sum(1 for x, _ in nc_all if x >= 4),
                longest_no_change=round(nc_all[0][0], 1) if nc_all else 0, big_changes=len(ev),
                median_big_gap=round(sorted(e - s for s, e in gaps)[len(gaps) // 2], 1) if gaps else None,
                big_gaps_over12=sum(1 for g, _ in big_gaps if g > 12), frame0_empty=frame0_empty,
                black=[[round(s, 2), round(e, 2)] for s, e in blacks], empty_runs=[[round(s, 2), round(e, 2)] for s, e in empties])

    # report
    out = []
    P = out.append
    P(f"# qc_video · {summ['video']}")
    P("")
    P(f"时长 {int(dur // 60)}:{dur % 60:04.1f}｜近静止（内容区，≥{a.min_run:g} s 的段）{summ['near_still_s']} s = {summ['near_still_pct']}%"
      + (f"（整帧 {summ['near_still_full_pct']}%）" if tot_full is not None else "")
      + (f"｜方法章节 {summ['method_near_still_pct']}%" if meth_dur else "")
      + f"｜最长近静止 {summ['longest_near_still']} s｜无可见变化 >3 s 共 {summ['no_change_runs_over3']} 段，最长 {summ['longest_no_change']} s"
      + f"｜大变化 {len(ev)} 次，间隔中位 {summ['median_big_gap']} s，>12 s 共 {summ['big_gaps_over12']} 处｜第 0 帧{'空' if summ['frame0_empty'] else '有内容'}")
    P("")
    full_col = " 近静止(整帧) |" if tot_full is not None else ""
    P(f"| 章节 | 时间 (s) | 时长 | 近静止 | 占比 |{full_col} 最长近静止 | 最长无变化 | 无变化>3s | 大变化 | 最长无大变化 |")
    P("|---|---|---|---|---|" + ("---|" if tot_full is not None else "") + "---|---|---|---|---|")
    for r in rows:
        P(f"| {r['title']} | {r['start']:.1f}–{r['end']:.1f} | {r['dur']} | {r['near_still_s']} s | {r['near_still_pct']}% |"
          + (f" {r['near_still_full_pct']}% |" if tot_full is not None else "")
          + f" {r['longest_near_still']} s | {r['longest_no_change']} s | {r['no_change_over3']} | {r['big_changes']} | {r['longest_big_gap']} s |")
    P("")
    P("最长近静止段（内容区）：" + "，".join(f"{s:.1f}–{e:.1f}（{e - s:.1f} s）" for s, e in sorted(freeze, key=lambda r: r[0] - r[1])[:8]))
    P("")
    P("最长无可见变化段：" + "，".join(f"{s:.1f}+{x:.1f} s" for x, s in nc_all[:8]))
    P("")
    P("最长无大变化间隔：" + "，".join(f"{s:.1f}+{g:.1f} s" for g, s in big_gaps[:8]))
    P("")
    P("闸门（技能 references/04、05）：" + ("全部通过" if not viol else f"{len(viol)} 项不达标"))
    for x in viol:
        P(f"- {x}")
    text = "\n".join(out)
    print(text)
    if a.md:
        a.md.parent.mkdir(parents=True, exist_ok=True); a.md.write_text(text + "\n", encoding="utf-8")
    if a.json:
        a.json.parent.mkdir(parents=True, exist_ok=True)
        a.json.write_text(json.dumps(dict(summary=summ, chapters=rows, gates=viol,
                                          near_still_runs=[[round(s, 2), round(e, 2)] for s, e in freeze],
                                          big_changes=[round(t, 2) for t in ev]), ensure_ascii=False, indent=1))
    shutil.rmtree(tmp, ignore_errors=True)
    sys.exit(1 if viol else 0)


if __name__ == "__main__":
    main()
