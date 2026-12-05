#!/usr/bin/env python3
"""找（--fix 时清掉）TTS 句首低频咔嗒。配音目录、raw 原始片段、单个 wav、成片 mp4 都能扫。

用法（项目根目录；要 numpy + soundfile，用 .tools/sound/bin/python）：
  .tools/sound/bin/python -I paper-studio/tools/click_scan.py paper-studio/papers/<id>            # vo/clips/<ID>.wav，按 timeline
  .tools/sound/bin/python -I paper-studio/tools/click_scan.py paper-studio/papers/<id> --raw      # vo/raw/*.wav（TTS 原始输出）
  .tools/sound/bin/python -I paper-studio/tools/click_scan.py a.wav b.wav ...                     # 任意 wav（如 *.before-click-cut.wav）
  .tools/sound/bin/python -I paper-studio/tools/click_scan.py paper-studio/exports/<id>/<名>-论文讲解-v1.mp4 [--timeline T]
  选项：--vo vo  --skip H01,H02  --fix（只用于论文 / vo 目录）  --max-ms 120  --thr -18  --json OUT
退出码：0 = 没有咔嗒（或 --fix 后已清干净），1 = 有咔嗒，2 = 读不到输入。

判定（2026-11-01 7a 的 scratchpad 版，批后按 requests.md 修）：片段第一处有声音（> 峰值 −45 dB）起 0.15 s 内，
第一个 10 ms 窗 > −18 dBFS 且过零 < 1500 次/s 的窗算咔嗒起点；从它起 ≤ 120 ms（12 窗，原来 6 窗，漏了 cake H03 的
90 ms 双峰爆音）内，只要出现连续 ≥ 80 ms 比这一段峰值低 ≥ 20 dB，就是一下咔嗒，咔嗒止于静音开始处。
--fix：片段从头到咔嗒止点 + 20 ms 清零，两端 5 ms 淡入淡出；clips/<ID>.wav 和 vo.wav 同一段同步改，时间轴不变；
原件留成 *.before-click-cut.*（只在第一次改时备份）。原地改、可重跑：清过的片段再扫不会再命中。
成片模式：按 timeline 每句起点扫混音（含配乐 / 音效），门限按成片与 vo.wav 的电平差平移；只当复查，以 vo 模式为准。

可 import 的函数（tts_v4.py 用；x 为 float32 单声道 ndarray，时间单位秒）：
  frames(x, sr, win=0.01) -> (db, zc)                 每 10 ms 窗的 dBFS 和过零率（次/s）
  first_sound(db, rel=-45.0, floor=-70.0) -> int      第一个有声音的窗号
  scan(x, sr, *, head=0.15, thr_db=-18.0, zc_max=1500.0, max_ms=120.0, drop_db=20.0, quiet_ms=80.0, sustain_ms=60.0,
       start=None, stretch=1.0) -> dict | None
      {'t0', 't1', 'dur', 'peak_db'}：片段开头的一下咔嗒（x 内时间），干净时 None。
      stretch：x 相对成品 clip 的时间倍数——atempo 之前的 TTS 原始输出传 1.2（时长门限随之放大）
  fix(x, sr, hit, *, pad=0.02, fade=0.005) -> ndarray  返回副本：[0, hit['t1'] + pad] 清零，两端 5 ms 淡
  gate(n, sr, s, e, fade=0.005) -> ndarray            [s, e] 为 0、两侧 fade 秒线性过渡的增益曲线
  load(path, t0=None, t1=None, sr=None) -> (x, sr)     wav 用 soundfile，mp4 / m4a 用 ffmpeg（nice 10）解码成单声道
例：from click_scan import scan, fix
    h = scan(x, sr)
    if h: x = fix(x, sr, h)
"""
import argparse, json, os, shutil, subprocess, sys
from pathlib import Path

sys.dont_write_bytecode = True
try:
    import numpy as np  # noqa: E402
    import soundfile as sf  # noqa: E402
except ImportError:                                  # system python3: re-run under the sound venv (CLI only)
    _SOUND = Path(__file__).resolve().parents[2] / ".tools/sound/bin/python"
    if __name__ == "__main__" and _SOUND.exists() and not os.environ.get("PS_SOUND_REEXEC"):
        os.environ["PS_SOUND_REEXEC"] = "1"
        os.execv(str(_SOUND), [str(_SOUND), "-I", str(Path(__file__).resolve()), *sys.argv[1:]])
    raise

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
FF = ROOT / "node_modules/@ffmpeg-installer/darwin-arm64/ffmpeg"
FF = str(FF) if FF.exists() else (shutil.which("ffmpeg") or "ffmpeg")
WIN = 0.01
FILM_EXT = {".mp4", ".mov", ".m4a", ".aac", ".mkv"}


# ---------------------------------------------------------------- core (importable)
def frames(x, sr, win=WIN):
    """10 ms windows -> (dBFS RMS, zero crossings per second)"""
    x = np.asarray(x, np.float32)
    if x.ndim > 1:
        x = x.mean(1)
    w = max(1, int(round(win * sr)))
    n = len(x) // w
    if n == 0:
        return np.zeros(0), np.zeros(0)
    a = x[:n * w].reshape(n, w).astype(np.float64)
    db = 20 * np.log10(np.sqrt((a * a).mean(1)) + 1e-9)
    s = np.sign(a)
    zc = (s[:, 1:] != s[:, :-1]).sum(1) / win
    return db, zc


def first_sound(db, rel=-45.0, floor=-70.0):
    """first window louder than (loudest window + rel) and than floor dBFS; 0 if none"""
    if not len(db):
        return 0
    on = np.where(db > max(db.max() + rel, floor))[0]
    return int(on[0]) if on.size else 0


def scan(x, sr, *, head=0.15, thr_db=-18.0, zc_max=1500.0, max_ms=120.0, drop_db=20.0, quiet_ms=80.0, sustain_ms=60.0,
         start=None, stretch=1.0):
    """one low-frequency click at the start of a clip -> {'t0','t1','dur','peak_db'} (seconds inside x), else None.
    start: window index where the clip's sound begins (default: first_sound); the click must begin within head s of it.
    A burst whose loudest part lasts > sustain_ms (windows within 6 dB of its peak in a row) is a spoken syllable
    (「三，」「二，」「F，」「Offline」的 O), never a click.
    stretch: time scale of x against the finished clip — raw TTS output before atempo 1.2 is 1.2x longer, pass 1.2."""
    db, zc = frames(x, sr)
    n = len(db)
    s0 = first_sound(db) if start is None else int(start)
    q = max(1, int(round(quiet_ms * stretch / 1000 / WIN)))
    mw = max(1, int(round(max_ms * stretch / 1000 / WIN)))
    sw = max(1, int(round(sustain_ms * stretch / 1000 / WIN)))
    i = next((j for j in range(s0, min(n, s0 + int(round(head * stretch / WIN)))) if db[j] > thr_db - 6), None)   # burst onset
    if i is None:
        return None
    for k in range(i + 1, min(n - q, i + mw) + 1):
        pk = db[i:k].max()
        if (db[k:k + q] < pk - drop_db).all():
            seg = db[i:k]
            near = seg > pk - 6
            run = best = 0
            for v in near:
                run = run + 1 if v else 0
                best = max(best, run)
            if pk <= thr_db or best > sw:    # too quiet, or sustained = a voiced syllable
                return None
            if zc[i:k][near].min() >= zc_max:  # no low-frequency window near the peak = hiss / consonant
                return None
            return dict(t0=round(i * WIN, 3), t1=round(k * WIN, 3), dur=round((k - i) * WIN, 3), peak_db=round(float(pk), 1))
    return None


def gate(n, sr, s, e, fade=0.005):
    """gain curve of length n: 0 on [s, e] seconds, linear fades of `fade` s on both sides"""
    g = np.ones(n, np.float32)
    i0, i1, f = max(0, int(s * sr)), min(n, int(e * sr)), max(1, int(fade * sr))
    a0 = max(0, i0 - f)
    if i0 > a0:
        g[a0:i0] = np.linspace(1, 0, i0 - a0, endpoint=False)
    g[i0:i1] = 0
    b1 = min(n, i1 + f)
    if b1 > i1:
        g[i1:b1] = np.linspace(0, 1, b1 - i1, endpoint=False)
    return g


def fix(x, sr, hit, *, pad=0.02, fade=0.005):
    """copy of x with the clip start up to the click end + pad silenced (5 ms fades); timing unchanged"""
    x = np.asarray(x, np.float32)
    return x * gate(len(x), sr, 0.0, hit["t1"] + pad, fade)


def load(path, t0=None, t1=None, sr=None):
    """mono float32 audio: wav / flac via soundfile, anything else via ffmpeg (nice 10, 2 threads, 48 kHz)"""
    p = Path(path)
    if p.suffix.lower() in (".wav", ".flac", ".aif", ".aiff") and sr is None:
        info = sf.info(str(p))
        a = int((t0 or 0) * info.samplerate)
        b = int(t1 * info.samplerate) if t1 is not None else -1
        x, r = sf.read(str(p), start=a, stop=None if b < 0 else b, dtype="float32", always_2d=True)
        return x.mean(1), r
    r = sr or 48000
    cmd = ["nice", "-n", "10", FF, "-v", "error", "-threads", "2"]
    if t0:
        cmd += ["-ss", f"{t0:.3f}"]
    cmd += ["-i", str(p)]
    if t1 is not None:
        cmd += ["-t", f"{t1 - (t0 or 0):.3f}"]
    cmd += ["-vn", "-ac", "1", "-ar", str(r), "-f", "f32le", "-"]
    pr = subprocess.run(cmd, capture_output=True)
    if pr.returncode or not pr.stdout:
        raise RuntimeError(f"{path}: 没有音轨或解码失败 {pr.stderr.decode(errors='ignore')[-200:].strip()}")
    return np.frombuffer(pr.stdout, np.float32).copy(), r


# ---------------------------------------------------------------- CLI helpers
def vo_of(target, vo="vo"):
    """paper dir or vo dir -> vo dir (has timeline.json), else None"""
    t = Path(target)
    if (t / "timeline.json").exists():
        return t
    if (t / vo / "timeline.json").exists():
        return t / vo
    return None


def guess_timeline(film, vo="vo"):
    """paper-studio/exports/<id>/x.mp4 -> paper-studio/papers/<id>/<vo>/timeline.json"""
    p = Path(film).resolve()
    for d in [p.parent, *p.parents]:
        if d.name == "exports" and len(p.relative_to(d).parts) >= 2:
            c = d.parent / "papers" / p.relative_to(d).parts[0] / vo / "timeline.json"
            return c if c.exists() else None
    return None


def rel(p):
    p = Path(p).resolve()
    return str(p.relative_to(ROOT)) if p.is_relative_to(ROOT) else str(p)


def backup(f, tag):
    b, e = os.path.splitext(str(f))
    dst = b + tag + e
    if not os.path.exists(dst):
        shutil.copy2(f, dst)
    return dst


def scan_vo(V, skip, kw):
    tl = json.loads((V / "timeline.json").read_text())
    rows = []
    for L in tl["lines"]:
        if L["id"] in skip:
            continue
        f = V / "clips" / f"{L['id']}.wav"
        if not f.exists():
            rows.append(dict(id=L["id"], file=rel(f), error="missing clip")); continue
        x, sr = load(f)
        h = scan(x, sr, **kw)
        rows.append(dict(id=L["id"], file=rel(f), start=L["start"], hit=h))
    return tl, rows


def fix_vo(V, tl, rows, kw):
    """silence each hit in its clip and in vo.wav (same span, 5 ms fades); originals kept once"""
    hits = [r for r in rows if r.get("hit")]
    if not hits:
        return []
    vo = V / "vo.wav"
    backup(vo, ".before-click-cut")
    v, sr2 = sf.read(str(vo), dtype="float32")
    done = []
    for r in hits:
        f = V / "clips" / f"{r['id']}.wav"
        backup(f, ".before-click-cut")
        x, sr = sf.read(str(f), dtype="float32")
        y = fix(x, sr, r["hit"])
        sf.write(str(f), y, sr, subtype="PCM_16")
        e = r["start"] + r["hit"]["t1"] + 0.02
        v = v * gate(len(v), sr2, r["start"], e)
        again = scan(y, sr, **kw)
        done.append((r["id"], r["start"] + r["hit"]["t0"], again))
    sf.write(str(vo), v, sr2, subtype="PCM_16")
    return done


def scan_film(film, tl_path, skip, kw, vo_wav=None):
    """per timeline line, scan the mixed film audio from the line start (music / sfx included)"""
    tl = json.loads(Path(tl_path).read_text())
    x, sr = load(film)
    shift = 0.0
    if vo_wav and Path(vo_wav).exists():                # level offset film vs vo.wav: median of per-line peak differences
        v, sv = load(vo_wav)
        d = []
        for L in tl["lines"]:
            a, b = L["start"], L["end"]
            pf = np.abs(x[int(a * sr):int(b * sr)]).max(initial=0)
            pv = np.abs(v[int(a * sv):int(b * sv)]).max(initial=0)
            if pf > 0 and pv > 0:
                d.append(20 * np.log10(pf / pv))
        shift = float(np.median(d)) if d else 0.0
    k2 = dict(kw); k2["thr_db"] = kw.get("thr_db", -18.0) + shift
    rows = []
    for L in tl["lines"]:
        if L["id"] in skip:
            continue
        a = max(0.0, L["start"] - 0.05)
        seg = x[int(a * sr):int((L["start"] + 0.8) * sr)]
        h = scan(seg, sr, start=int(round((L["start"] - a) / WIN)), **k2)
        if h:
            h = dict(h, t0=round(max(0.0, h["t0"] - (L["start"] - a)), 3), t1=round(h["t1"] - (L["start"] - a), 3))
        rows.append(dict(id=L["id"], file=rel(film), start=L["start"], hit=h))
    return rows, shift


def main():
    ap = argparse.ArgumentParser(description="TTS 句首低频咔嗒扫描 / 清除（说明见文件头）",
                                 formatter_class=argparse.RawDescriptionHelpFormatter, epilog=__doc__.split("\n\n")[1])
    ap.add_argument("target", nargs="+", help="论文目录 / vo 目录 / wav 文件（可多个）/ 成片 mp4")
    ap.add_argument("--vo", default="vo", help="论文目录里的配音目录名（默认 vo）")
    ap.add_argument("--raw", action="store_true", help="扫 <vo>/raw/*.wav（TTS 原始输出）而不是 clips")
    ap.add_argument("--timeline", default=None, help="成片模式用的 timeline.json（默认按 exports/<id>/ 找 papers/<id>/<vo>/）")
    ap.add_argument("--skip", default="", help="跳过的句子 id，逗号分隔")
    ap.add_argument("--fix", action="store_true", help="清掉找到的咔嗒（只用于论文 / vo 目录；clip + vo.wav 同步，时间轴不变）")
    ap.add_argument("--max-ms", type=float, default=120.0, help="咔嗒最长（默认 120 ms = 12 窗）")
    ap.add_argument("--thr", type=float, default=-18.0, help="咔嗒窗电平门限 dBFS（默认 −18）")
    ap.add_argument("--json", type=Path, default=None, help="把结果写成 JSON")
    a = ap.parse_args()
    skip = {s for s in a.skip.split(",") if s}
    kw = dict(max_ms=a.max_ms, thr_db=a.thr)
    rows, out, mode, note = [], [], None, ""
    t0 = Path(a.target[0])
    V = vo_of(t0, a.vo) if len(a.target) == 1 and t0.is_dir() else None
    if V and not a.raw:
        mode = "vo"
        tl, rows = scan_vo(V, skip, kw)
    elif len(a.target) == 1 and t0.is_dir() and not a.raw and not V and (t0 / "script.json").exists():
        print(f"{rel(t0)} 还没配音（没有 {a.vo}/timeline.json）"); sys.exit(2)
    elif len(a.target) == 1 and t0.is_dir():
        mode = "raw"
        d = (V / "raw") if V else t0
        files = sorted(d.glob("*.wav"))
        tlj = (V / "timeline.json") if V else None
        st = json.loads(tlj.read_text()).get("tempo", 1.2) if tlj and tlj.exists() else 1.2   # raw is before atempo
        if not files:
            print(f"{rel(d)} 里没有 wav"); sys.exit(2)
        for f in files:
            if f.stem.split("-")[0] in skip:
                continue
            x, sr = load(f)
            rows.append(dict(id=f.stem, file=rel(f), start=None, hit=scan(x, sr, stretch=st, **kw)))
    elif len(a.target) == 1 and t0.suffix.lower() in FILM_EXT:
        mode = "film"
        tlp = Path(a.timeline) if a.timeline else guess_timeline(t0, a.vo)
        if not tlp or not tlp.exists():
            print("成片模式要 timeline.json：加 --timeline paper-studio/papers/<id>/vo/timeline.json"); sys.exit(2)
        rows, shift = scan_film(t0, tlp, skip, kw, tlp.parent / "vo.wav")
        note = f"（成片电平比 vo.wav {shift:+.1f} dB，门限随之平移；含配乐音效，只当复查）"
    else:
        mode = "wav"
        for f in map(Path, a.target):
            if not f.exists():
                print(f"找不到 {f}"); sys.exit(2)
            x, sr = load(f)
            rows.append(dict(id=f.name, file=rel(f), start=None, hit=scan(x, sr, **kw)))

    hits = [r for r in rows if r.get("hit")]
    name = rel(V.parent if V and mode == "vo" else (V / "raw" if mode == "raw" and V else a.target[0])) if mode != "wav" else f"{len(rows)} 个 wav"
    print(f"click_scan [{mode}] {name}: 扫 {len(rows)} 段，{len(hits)} 处句首咔嗒{note}")
    for r in rows:
        if r.get("error"):
            print(f"  {r['id']:10s} {r['error']}")
        h = r.get("hit")
        if h:
            where = f"节目 {r['start'] + h['t0']:7.2f}–{r['start'] + h['t1']:7.2f} s  " if r.get("start") is not None else ""
            print(f"  {r['id']:10s} {where}片段内 {h['t0']:.2f}–{h['t1']:.2f} s（{h['dur'] * 1000:.0f} ms）峰值 {h['peak_db']} dBFS")
    code = 1 if hits else 0
    if a.fix:
        if mode != "vo":
            print("--fix 只用于论文 / vo 目录（raw、单个 wav、成片只扫不改）"); sys.exit(2)
        done = fix_vo(V, tl, rows, kw)
        if done:
            left = [i for i, _, g in done if g]
            print(f"已清 {len(done)} 处（两端 5 ms 淡入淡出，clip + vo.wav 同步，时间轴不变，原件 *.before-click-cut.*）：" +
                  "、".join(f"{i}@{t:.2f}s" for i, t, _ in done) + (f"；仍命中 {left}" if left else ""))
            code = 1 if left else 0
    if a.json:
        a.json.write_text(json.dumps(dict(mode=mode, target=a.target, rows=rows), ensure_ascii=False, indent=1))
    print("PASS" if code == 0 else "FAIL", "句首咔嗒" + ("" if code == 0 else f"（{len(hits)} 处；论文目录可 --fix）"))
    sys.exit(code)


if __name__ == "__main__":
    try:
        main()
    except (RuntimeError, FileNotFoundError, json.JSONDecodeError) as e:
        print(f"click_scan: {e}"); sys.exit(2)
