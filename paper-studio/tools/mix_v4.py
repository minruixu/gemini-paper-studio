"""paper-studio v4 sound layer (2026-11-28) — the lecture mix behind `finish.py --mix v4`. Spec: paper-studio/声音卡-v4.md.

What it does before the shared gtv2 mixer runs (scripts/gtv2/audio/mix.py is used as is, never edited):
  music  one bed per role (lecture / mechanism / result, chosen by chapter title), equal-power crossfades at the chapter
         where the role changes (centred in the narration pause there), looped between loop points if a section is long;
         a static speech-pocket EQ (-4 dB bell around 2 kHz, config speech_pocket) on every bed.
         Level is written into the bed itself: base_db under the voice while it speaks, +pause_lift_db in pauses
         >= pause_min_s, +chapter_lift_db in the pause at a chapter boundary, +tail_lift_db after the last word, then a
         fade to silence at the end. The envelope is offline and looks ahead, so the music is already down
         before_speech_s before every word (no "music hangs over the first syllable"). The mixer gets the finished bed
         with duck_db 0 and a db that makes its own levelling a no-op; min_voice_gap_lu only as a last-resort net (3 LU: its
         400 ms block rule pulls the bed down at every word tail and pumps it — measured 2026-11-28).
  sfx    picture events from sfx.json filtered to a lecture density: ticks / pops dropped, chapter transitions first,
         then states (right / wrong), then accents; min gap, same-name gap, sliding per-minute cap; none in the
         first open_quiet_s (the hook line is heard alone with the bed) or the last end_quiet_s; while the voice speaks only
         low / air sounds (in_speech_ok: whooshes, paper) — shimmer / lock / chime land in pauses only.
Config: paper-studio/tools/mix-v4.json (or --mix-config). A film can override the music plan with <paper dir>/music-v4.json:
  {"plan": [{"t": 0, "role": "lecture"}, {"t": 110.0, "role": "mechanism"}, ...], "tracks": {...same shape as config...}}
"""
import json, sys
from pathlib import Path
import numpy as np
import soundfile as sf

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts/gtv2/audio"))
from audiolib import SR, load, db, undb, integrated_lufs  # noqa: E402  (read-only use of the shared library)

VOICE_REF = -16.0           # mix.py levels the voice to this; everything here is relative to it
CFG_DEFAULT = Path(__file__).with_name("mix-v4.json")


def load_cfg(path=None):
    return json.loads(Path(path or CFG_DEFAULT).read_text(encoding="utf-8"))


# ---------------------------------------------------------------- voice activity
def voice_levelled(vo_path, N):
    y = load(str(vo_path), 1)[:, 0][:N]
    v = np.zeros(N); v[:len(y)] = y
    return v * undb(VOICE_REF - integrated_lufs(np.stack([v, v], 1)))


def speech_regions(v, c):
    h = SR // 100                                                   # 10 ms frames
    fr = np.sqrt(np.mean(v[: len(v) // h * h].reshape(-1, h) ** 2, axis=1))
    fr = np.convolve(fr, np.ones(5) / 5, mode="same")               # 50 ms smoothing, like mix.py
    act = db(fr) > c["vad_db"]
    regs, i, n = [], 0, len(act)
    while i < n:
        if act[i]:
            j = i
            while j < n and act[j]: j += 1
            regs.append([i / 100, j / 100]); i = j
        else: i += 1
    out = []
    for r in regs:
        if out and r[0] - out[-1][1] < c["merge_gap_s"]: out[-1][1] = r[1]
        else: out.append(r)
    return [r for r in out if r[1] - r[0] >= 0.08]


# ---------------------------------------------------------------- music plan
def role_of(title, roles):
    key = title.split("·")[0].strip().split()[0] if title else ""
    return roles.get(key, roles.get("*", "lecture"))


def music_plan(meta, cfg, film_dir):
    over = film_dir / "music-v4.json"
    tracks = dict(cfg["music"]["tracks"])
    if over.exists():
        o = json.loads(over.read_text(encoding="utf-8"))
        tracks.update(o.get("tracks", {}))
        if o.get("plan"): return [(float(p["t"]), p["role"]) for p in o["plan"]], tracks, "music-v4.json"
    chs = meta.get("chapters") or [{"t": 0, "title": ""}]
    plan = []
    for ch in chs:
        r = role_of(ch.get("title", ""), cfg["music"]["roles"])
        if not plan or plan[-1][1] != r: plan.append((float(ch["t"]), r))
    plan[0] = (0.0, plan[0][1])
    return plan, tracks, "chapters"


def read_track(t, L, loop_xf_s):
    full = load(str(ROOT / t["file"]), 2)
    a = int(t.get("src_start", 0) * SR)
    li = int(t.get("loop_in", 0) * SR); lo = int(t["loop_out"] * SR) if t.get("loop_out") else len(full)
    out = full[a:lo]
    loops = 0
    while len(out) < L:
        k = min(int(loop_xf_s * SR), len(out) // 2, (lo - li) // 2)
        w = np.linspace(0, np.pi / 2, k)[:, None]
        nxt = full[li:lo]
        out = np.vstack([out[:-k], out[-k:] * np.cos(w) + nxt[:k] * np.sin(w), nxt[k:]]); loops += 1
    return out[:L], loops


def speech_pocket(y, p):
    """static peaking cut in the bed where speech lives (RBJ biquad) — the bed keeps its body, the voice keeps its band"""
    if not p or not p.get("gain_db"): return y
    from scipy import signal
    A = 10 ** (p["gain_db"] / 40); w0 = 2 * np.pi * p["f"] / SR; al = np.sin(w0) / (2 * p["q"])
    b = [1 + al * A, -2 * np.cos(w0), 1 - al * A]; a = [1 + al / A, -2 * np.cos(w0), 1 - al / A]
    return signal.lfilter(b, a, y, axis=0)


def boundary_time(t, regs, xf):
    """centre of the narration pause nearest to a chapter time (so the crossfade sits in the gap when there is one)"""
    mids = [(b0 + a1) / 2 for (_, b0), (a1, _) in zip(regs, regs[1:]) if a1 - b0 >= 0.15]
    near = [m for m in mids if abs(m - t) < 1.5]
    return min(near, key=lambda m: abs(m - t)) if near else t


def build_bed(meta, vo_path, film_dir, cfg, out_wav, base_db=None):
    c = cfg["music"]; dur = float(meta["duration"]); N = int(round(dur * SR))
    v = voice_levelled(vo_path, N)
    regs = speech_regions(v, c)
    plan, tracks, plan_src = music_plan(meta, cfg, film_dir)
    base = c["base_db"] if base_db is None else base_db
    # sections with crossfade boundaries
    cuts = [0.0] + [boundary_time(t, regs, c["xf_s"]) for t, _ in plan[1:]] + [dur]
    bed = np.zeros((N, 2)); xf = c["xf_s"]; info = []
    for i, (t, role) in enumerate(plan):
        tr = tracks[role]
        s = cuts[i] - (xf / 2 if i else 0); e = cuts[i + 1] + (xf / 2 if i + 1 < len(plan) else 0)
        a, b = max(0, int(s * SR)), min(N, int(e * SR)); L = b - a
        y, loops = read_track(tr, L, c["loop_xf_s"])
        y = speech_pocket(y, c.get("speech_pocket"))
        y = y * undb(VOICE_REF + base + c["role_trim_db"].get(role, 0) - integrated_lufs(y))
        fi = int((xf if i else c["fade_in_s"]) * SR); fo = int(xf * SR) if i + 1 < len(plan) else 0
        if fi: y[:fi] *= np.sin(np.linspace(0, np.pi / 2, fi))[:, None]
        if fo: y[-fo:] *= np.cos(np.linspace(0, np.pi / 2, fo))[:, None]
        bed[a:b] += y
        info.append(dict(role=role, file=tr["file"], start=round(cuts[i], 2), end=round(cuts[i + 1], 2), loops=loops,
                         src_start=tr.get("src_start", 0)))
    # level envelope (dB, 1 kHz control) — lifts only inside pauses, ramps finish before the next word
    nc = int(dur * 1000) + 1; tc = np.arange(nc) / 1000; lift = np.zeros(nc); lifts = []
    chap_t = [float(ch["t"]) for ch in meta.get("chapters") or []][1:]
    def trap(p0, p1, amount, kind):
        a0 = p0 + c["after_speech_s"]; a1 = p1 - c["before_speech_s"]
        if a1 - a0 < 0.3 or amount <= 0: return
        up = min(c["ramp_up_s"], (a1 - a0) / 2); dn = min(c["ramp_down_s"], (a1 - a0) / 2)
        g = np.zeros(nc)
        m = (tc >= a0) & (tc < a0 + up); g[m] = 0.5 - 0.5 * np.cos(np.pi * (tc[m] - a0) / up)
        g[(tc >= a0 + up) & (tc <= a1 - dn)] = 1
        m = (tc > a1 - dn) & (tc <= a1); g[m] = 0.5 + 0.5 * np.cos(np.pi * (tc[m] - (a1 - dn)) / dn)
        np.maximum(lift, g * amount, out=lift); lifts.append(dict(kind=kind, t0=round(p0, 2), t1=round(p1, 2), db=amount))
    for (a0, b0), (a1, b1) in zip(regs, regs[1:]):
        p = a1 - b0
        if any(b0 - 0.5 <= t <= a1 + 0.5 for t in chap_t) and p >= c["chapter_min_pause_s"]:
            trap(b0, a1, c["chapter_lift_db"], "chapter")
        elif p >= c["pause_min_s"]:
            trap(b0, a1, c["pause_lift_db"], "pause")
    last = regs[-1][1] if regs else 0.0
    if dur - last > 0.5:
        trap(last, dur + 10, c["tail_lift_db"], "tail")
    g = undb(lift)
    fo_s = min(c["tail_fade_s"], dur); m = tc > dur - fo_s
    g[m] *= np.cos(np.pi / 2 * (tc[m] - (dur - fo_s)) / fo_s)
    gi = np.interp(np.arange(N) / SR, tc, g)
    bed *= gi[:, None]
    sf.write(str(out_wav), bed.astype(np.float32), SR, subtype="FLOAT")
    lm = integrated_lufs(bed.astype(np.float32).astype(np.float64))
    speech_s = sum(b - a for a, b in regs)
    pauses = np.array([a1 - b0 for (a0, b0), (a1, b1) in zip(regs, regs[1:])]) if len(regs) > 1 else np.zeros(1)
    rep = dict(plan_source=plan_src, sections=info, base_db=base, lifts=lifts, bed_lufs=round(lm, 2),
               speech_share=round(speech_s / dur, 3), pauses=dict(count=int(len(pauses)), ge_0_6=int((pauses >= 0.6).sum()),
               ge_1_2=int((pauses >= 1.2).sum()), max=round(float(pauses.max()), 2)), first_word_s=round(regs[0][0], 2) if regs else None,
               last_word_s=round(last, 2))
    return lm, regs, rep


# ---------------------------------------------------------------- sound events
def plan_sfx(events, meta, regs, cfg):
    c = cfg["sfx"]; dur = float(meta["duration"])
    chap_t = [float(ch["t"]) for ch in meta.get("chapters") or []][1:]
    def inside(t): return any(a - 0.05 <= t <= b + 0.05 for a, b in regs)
    cand = []
    for e in events:
        n = e.get("name") or ""
        t = float(e["t"])
        if n in c["drop"] or t < c["open_quiet_s"] or t > dur - c["end_quiet_s"]: continue
        if n in c["transition_names"] and any(abs(t - ct) <= c["transition_window_s"] for ct in chap_t): cls, pr = "transition", 5
        else: cls, pr = c["class"].get(n, "other"), c["prio"].get(n, 1)
        if pr <= 0: continue
        ins = inside(t)
        if ins and n not in c["in_speech_ok"]: continue     # speech-band accents only in pauses (voice first)
        cand.append(dict(e, _cls=cls, _pr=pr, _in=ins))
    kept = []
    for e in sorted(cand, key=lambda e: (-e["_pr"], e["_in"], e["t"])):
        t = e["t"]
        if any(abs(k["t"] - t) < c["min_gap_s"] for k in kept): continue
        if any(k.get("name") == e.get("name") and abs(k["t"] - t) < c["same_name_gap_s"] for k in kept): continue
        if sum(1 for k in kept if abs(k["t"] - t) < 30) >= c["max_per_min"]: continue
        kept.append(e)
    out = []
    for e in sorted(kept, key=lambda e: e["t"]):
        o = {k: v for k, v in e.items() if not k.startswith("_")}
        o["db_offset"] = float(o.get("db_offset", 0)) + (c["speech_db"] if e["_in"] else c["pause_db"]) + c["trim_db"].get(o.get("name", ""), 0)
        out.append(o)
    stats = dict(source=len(events), kept=len(out), per_min=round(len(out) / max(dur, 1) * 60, 1),
                 inside_speech=sum(1 for e in kept if e["_in"]),
                 by_class={k: sum(1 for e in kept if e["_cls"] == k) for k in sorted({e["_cls"] for e in kept})})
    return out, stats


def prepare(film_dir, meta, vo_path, aud, cfg, music_db=None):
    """-> (mix.py manifest, report dict). Writes aud/bed.wav and aud/v4-plan.json."""
    aud.mkdir(parents=True, exist_ok=True)
    dur = float(meta["duration"])
    rep = {}
    music = []
    if cfg["music"].get("enabled", True):
        lm, regs, rep["music"] = build_bed(meta, vo_path, film_dir, cfg, aud / "bed.wav", base_db=music_db)
        music = [{"file": str((aud / "bed.wav").resolve()), "start": 0.0, "end": round(dur, 3), "db": round(lm - VOICE_REF, 4),
                  "fade_in": 0, "fade_out": 0, "src_start": 0.0, "loop": False}]
    else:
        regs = speech_regions(voice_levelled(vo_path, int(round(dur * SR))), cfg["music"])
    sfx_all = [dict(e) for e in meta["sfx"] if e["t"] < dur - 0.3]
    sfx, rep["sfx"] = plan_sfx(sfx_all, meta, regs, cfg)
    man = {"voice": str(vo_path.resolve()), "duration": round(dur, 3), "fps": 30, "music": music, "sfx": sfx,
           "hero_times": [], "options": cfg["mixer_options"]}
    (aud / "v4-plan.json").write_text(json.dumps(rep, ensure_ascii=False, indent=1), encoding="utf-8")
    return man, rep
