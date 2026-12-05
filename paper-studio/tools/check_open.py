"""Check the opening of a paper video: the hook line (first line, scene "hook") must start by 0.2 s on the timeline,
its first word must really be heard by 0.3 s, it must be said by 2.2 s, obey the length rules, and frame 0 must already
show something (the big type + paper), never an empty background.
Light: reads JSON + one short WAV clip; with --frame / --video it decodes 1–6 frames and 4 s of audio with ffmpeg.
The first-word measure needs numpy + soundfile: under a python without them the script re-runs itself with
.tools/sound/bin/python (so `python3 check_open.py ...` keeps working).

Usage (project root; system python3 or .tools/sound/bin/python):
  python3 paper-studio/tools/check_open.py paper-studio/papers/<id>                       # after voicing (vo/align.json)
  python3 paper-studio/tools/check_open.py paper-studio/papers/<id> --frame paper-studio/previews/<id>/s_0.00s.png
  python3 paper-studio/tools/check_open.py paper-studio/papers/<id> --video paper-studio/exports/<id>/<名>-论文讲解-v1.mp4 --sheet paper-studio/exports/<id>/<名>-论文讲解-v1-open.png
  DuoDiscover (old file names): ... duodiscover-2610.17184 --vo vo3 --script script-v3.json
Options: --vo DIR (default vo) --script FILE (default script.json, else the voiced text) --max-start 0.2 --max-end 2.2
         --max-onset 0.3 (first word, FAIL above; 2026-11-01 7a: breaths / clicks before the first word fooled the old check)
         --tol 0.15 (said by 2.2–2.35 s = WARN, later = FAIL; lead 2026-10-31: DuoDiscover H01 is said by 2.15 s) --lead 0.15 (estimate only)

What "first word" means: onset_fix.onset() on the hook clip — the first vowel (−20 dB of the loudest 10 ms window for
30 ms, < 4000 zero crossings/s) plus the attached consonant, skipping clicks (click_scan.scan), breaths (high zero-
crossing rate) and short blips; programme time = timeline start + that. Fix a FAIL with
`.tools/sound/bin/python -I paper-studio/tools/onset_fix.py <dir> --fix` (timeline unchanged).
What "said by" means: the clip's last 10 ms window above -35 dB of its peak, in programme time. timeline.json's `end`
is the clip end and carries ~0.1 s of kept tail (tts_lines keeps 0.12 s), so it reads later; the align.json last-char
time comes from ASR and smears. Both are printed for reference. Exit code 1 if any check FAILs.
"""
import argparse, array, json, math, os, shutil, subprocess, sys, wave
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(HERE))
sys.dont_write_bytecode = True                     # no __pycache__ next to the tools
from lint_script import hook_rules, paper_text   # noqa: E402  (same folder)
try:
    import onset_fix                               # numpy + soundfile
except ImportError:                                # system python3: re-run under the sound venv
    SOUND = ROOT / ".tools/sound/bin/python"
    if SOUND.exists() and not os.environ.get("CHECK_OPEN_REEXEC"):
        os.environ["CHECK_OPEN_REEXEC"] = "1"
        os.execv(str(SOUND), [str(SOUND), "-I", str(Path(__file__).resolve()), *sys.argv[1:]])
    onset_fix = None

FF = ROOT / "node_modules/@ffmpeg-installer/darwin-arm64/ffmpeg"
FF = str(FF) if FF.exists() else (shutil.which("ffmpeg") or "ffmpeg")


def envelope(path):
    """10 ms RMS envelope of a mono clip -> (list, seconds per window); wave first, ffmpeg as fallback"""
    try:
        with wave.open(str(path)) as w:
            assert w.getsampwidth() == 2
            sr, ch = w.getframerate(), w.getnchannels()
            a = array.array("h", w.readframes(w.getnframes()))
            if ch > 1:
                a = array.array("h", a[::ch])
    except Exception:                                    # noqa: BLE001
        raw = subprocess.run([FF, "-v", "error", "-i", str(path), "-ac", "1", "-ar", "16000", "-f", "s16le", "-"],
                             capture_output=True, check=True).stdout
        sr, a = 16000, array.array("h", raw)
    win = max(1, int(sr * 0.01))
    env = [math.sqrt(sum(x * x for x in a[i:i + win]) / win) for i in range(0, len(a) - win + 1, win)]
    return env, win / sr


def voice_span(path, db=-35.0):
    env, dt = envelope(path)
    pk = max(env) if env else 0
    if pk <= 0:
        return None
    th = pk * 10 ** (db / 20)
    on = [i for i, r in enumerate(env) if r >= th]
    return on[0] * dt, (on[-1] + 1) * dt


def gray(src, w=480, h=270, t=None):
    """one frame as 8-bit gray bytes (w x h): a PNG, or the frame of a video at time t"""
    pre = ["-ss", str(t)] if t is not None else []
    return subprocess.run(["nice", "-n", "10", FF, "-v", "error", "-threads", "2", *pre, "-i", str(src), "-frames:v", "1",
                           "-vf", f"scale={w}:{h}:flags=area,format=gray", "-f", "rawvideo", "-"],
                          capture_output=True, check=True).stdout


def frame_stats(b, w=480, h=270):
    """content band y 120–950 of 1080 (no top bar, no subtitles): share of bright pixels and of filled 48-px tiles
    (gtv2 density rule: tile std >= 0.035 or mean >= 0.20)"""
    y0, y1 = round(120 * h / 1080), round(950 * h / 1080)
    n = (y1 - y0) * w
    band = b[y0 * w:y1 * w]
    bright = sum(1 for v in band if v >= 191) / max(1, n)
    T = max(4, round(48 * w / 1920)); filled = tot = 0
    for ty in range(y0, y1 - T + 1, T):
        for tx in range(0, w - T + 1, T):
            vals = [b[(ty + j) * w + tx + i] / 255 for j in range(T) for i in range(T)]
            m = sum(vals) / len(vals)
            s = math.sqrt(sum((v - m) ** 2 for v in vals) / len(vals))
            tot += 1; filled += (s >= 0.035 or m >= 0.20)
    return bright, filled / max(1, tot)


def sheet(video, out, ts=(0, 0.5, 1.0, 1.5, 2.0, 2.5)):
    ins = []
    for t in ts:
        ins += ["-ss", str(t), "-i", str(video)]
    fc = ";".join(f"[{k}:v]scale=640:360,trim=end_frame=1[v{k}]" for k in range(len(ts)))
    lay = "|".join(f"{(k % 3) * 640}_{(k // 3) * 360}" for k in range(len(ts)))
    fc += ";" + "".join(f"[v{k}]" for k in range(len(ts))) + f"xstack=inputs={len(ts)}:layout={lay}[o]"
    subprocess.run(["nice", "-n", "10", FF, "-v", "error", "-threads", "2", "-y", *ins, "-filter_complex", fc, "-map", "[o]",
                    "-frames:v", "1", str(out)], check=True)


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("dir", type=Path)
    ap.add_argument("--vo", default="vo")
    ap.add_argument("--script", default=None)
    ap.add_argument("--frame", type=Path, default=None)
    ap.add_argument("--video", type=Path, default=None)
    ap.add_argument("--sheet", type=Path, default=None)
    ap.add_argument("--max-start", type=float, default=0.2)
    ap.add_argument("--max-end", type=float, default=None, help="default 2.2 s; v4 lecture scripts (style lecture-v4) 2.6 s")
    ap.add_argument("--max-onset", type=float, default=0.3)
    ap.add_argument("--tol", type=float, default=0.15)
    ap.add_argument("--lead", type=float, default=0.15)
    a = ap.parse_args()
    d = a.dir.resolve()
    rows = []                                            # (check, value, limit, PASS / WARN / FAIL)
    add = lambda *r: rows.append(r)

    vo = d / a.vo
    tl = None
    for f in ("align.json", "timeline.json"):
        if (vo / f).exists():
            tl, src = json.loads((vo / f).read_text()), f; break
    sp = Path(a.script) if a.script else d / "script.json"
    sp = sp if sp.is_absolute() else (d / sp if not sp.exists() else sp)
    script = json.loads(sp.read_text()) if sp.exists() else None
    if a.max_end is None:   # lead 2026-11-28: v4 speaks at natural lecture pace (no 1.2x), frame 0 already shows the line
        a.max_end = 2.6 if (script and script.get("style") == "lecture-v4") else 2.2

    L0 = None
    if tl:
        first = tl["lines"][0]
        if first.get("scene") != "hook":
            add("第一句是开场句", f"{first['id']} scene={first.get('scene')}", "scene = hook", "FAIL")
        L0 = next((L for L in tl["lines"] if L.get("scene") == "hook"), None)
    if L0:
        add("开口（timeline start）", f"{L0['start']:.2f} s", f"≤ {a.max_start}", "PASS" if L0["start"] <= a.max_start + 1e-9 else "FAIL")
        clip = ROOT / L0["clip"] if L0.get("clip") else None
        span = voice_span(clip) if clip and clip.exists() else None
        last = L0["chars"][-1]["t1"] if L0.get("chars") else None
        ref = f"timeline end {L0['end']:.2f}" + (f" · ASR 末字 {last:.2f}" if last is not None else "")
        if clip and clip.exists() and onset_fix:
            x, sr = onset_fix.load(clip)
            o = onset_fix.onset(x, sr)
            on = L0["start"] + o["t"]
            add("开口（首字实测）", f"{on:.2f} s" + onset_fix.describe(o), f"≤ {a.max_onset}（不过就 onset_fix.py --fix）",
                "PASS" if on <= a.max_onset + 1e-9 else "FAIL")
        elif clip and clip.exists():
            add("开口（首字实测）", "没有 numpy / soundfile，测不了", f"≤ {a.max_onset}", "WARN")
        if span:
            off = L0["start"] + span[1]
            end, how = off, "实测人声结束"
        else:
            end, how = L0["end"], "timeline end（没读到音频，含约 0.1 s 尾巴）"
        res = "PASS" if end <= a.max_end + 1e-9 else ("WARN" if end <= a.max_end + a.tol + 1e-9 else "FAIL")
        add(f"说完（{how}）", f"{end:.2f} s", f"≤ {a.max_end}（≤ {a.max_end + a.tol:.2f} 记 WARN）", res)
        add("参考时刻", ref, "", "INFO")
        nxt = tl["lines"][tl["lines"].index(L0) + 1] if tl["lines"].index(L0) + 1 < len(tl["lines"]) else None
        if nxt:
            add("下一句开始", f"{nxt['id']} {nxt['start']:.2f} s", "", "INFO")
    elif tl is None:
        add("配音", f"{vo.relative_to(ROOT) if vo.is_relative_to(ROOT) else vo} 里没有 align.json / timeline.json", "先配音", "FAIL")
    else:
        add("开场句", "timeline 里没有 scene = hook 的句子", "第一句 scene = hook", "FAIL")

    # text rules (script first; else the voiced text)
    S0 = None
    if script and script.get("lines"):
        S0 = next((L for L in script["lines"] if L.get("scene") == "hook"), None)
    if S0 or L0:
        text = (S0 or {}).get("text") or (L0 or {}).get("disp", "")
        say = (S0 or {}).get("say") or (L0 or {}).get("text", "")
        ev = (S0 or {}).get("ev") if S0 else (L0 or {}).get("ev")
        pn, psrc = paper_text(d, None)
        msgs, info = hook_rules(text, say, ev, a.lead, pn)
        add("开场句", text, "", "INFO")
        add("长度", f"约 {info['chars']:g} 字、{info['commas']} 个逗号", f"≤ {info['limit']}", "PASS" if not any("字（" in m or "逗号" in m for _, m in msgs) else "FAIL")
        for lv, m in msgs:
            if "字（" in m or "个逗号" in m:
                continue
            add("措辞 / 出处", m, "", "FAIL" if lv == "ERROR" else "WARN")
        if not msgs:
            add("措辞 / 出处", f"原句已在 {psrc or '（无论文文本）'} 里找到" if pn is not None else "没有论文文本，原句未核对", "", "PASS" if pn is not None else "WARN")
        if S0 and L0 and S0.get("say") != L0.get("text"):
            add("配音是不是最新稿", "稿子的 say 和已配音的不一样", "重配这一句", "FAIL")

    # frame 0
    if a.frame or a.video:
        b = gray(a.frame) if a.frame else gray(a.video, t=0)
        bright, tiles = frame_stats(b)
        ok = tiles >= 0.15 or bright >= 0.01
        add("第 0 帧非空", f"亮像素 {100 * bright:.1f}% · 有内容的格 {tiles:.2f}", "格 ≥ 0.15 或亮像素 ≥ 1%", "PASS" if ok else "FAIL")
        if a.video and onset_fix:
            try:
                x, sr = onset_fix.load(a.video, 0, 4.0)
                st = L0["start"] if L0 else 0.15
                o = onset_fix.onset(x, sr, sil_db=-20.0, back_db=-20.0, start=max(0, int(round((st - 0.05) / 0.01))))
                add("成片开口（混音复查）", f"{o['t']:.2f} s" + onset_fix.describe(o), f"≤ {a.max_onset}（含配乐，擦音会算晚 ~0.05 s）",
                    "PASS" if o["t"] <= a.max_onset + 1e-9 else "WARN")
            except RuntimeError as e:
                add("成片开口（混音复查）", str(e)[:80], "", "WARN")
        if a.video and a.sheet:
            a.sheet.parent.mkdir(parents=True, exist_ok=True)
            sheet(a.video, a.sheet)
            add("开场六帧", str(a.sheet), "0 / 0.5 / 1 / 1.5 / 2 / 2.5 s，Read 看一眼", "INFO")

    w = max(len(r[0]) for r in rows) if rows else 0
    for c, v, lim, r in rows:
        print(f"{r:4s}  {c:{w}s}  {v}" + (f"   [{lim}]" if lim else ""))
    nf = sum(1 for r in rows if r[3] == "FAIL")
    print(f"check_open: {sum(1 for r in rows if r[3] == 'PASS')} PASS, {sum(1 for r in rows if r[3] == 'WARN')} WARN, {nf} FAIL")
    sys.exit(1 if nf else 0)


if __name__ == "__main__":
    main()
