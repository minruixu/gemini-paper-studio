"""Sound measurements for paper-studio mixes (v4 sound lab, 2026-11-28) — "listening" by numbers.

  sound_measure.py track FILE... [--json OUT]
      per music track: integrated LUFS, loudness spread (short-term p90-p10), speech-band share (1-4 kHz energy),
      spectral centroid, onsets per second, and 30 s window loudness (to pick steady stretches)
  sound_measure.py loop FILE... [--json OUT]
      best loop_in / loop_out per track (rhythm phase by onset cross-correlation, chroma cosine, loudness jump)
  sound_measure.py mix AUDIO_DIR [--from 0 --to 60] [--mix FILE] [--label v2] [--json OUT] [--png OUT]
      AUDIO_DIR = finish.py's audio folder (stems/{voice,music,sfx}.wav + mix-report.json). --mix = the delivered file
      (mp4 or wav) for ffmpeg ebur128 / astats on the same window. Reports:
        loudness   integrated / LRA / true peak (ffmpeg ebur128), RMS / crest (astats); short-term curves -> PNG
        music      gap voice-music in speaking 400 ms blocks (median, p10, share < 15 LU), level in pauses, gap through a
                   300 Hz high-pass (what a phone speaker leaves of the bed),
                   music share of programme energy (K-weighted), how much the music moves (short-term p90-p10)
        sfx        events per minute, share landing inside speech, events loud enough to mask (sfx >= voice - 6 LU in a
                   speaking block), first-2-s events
        speech     SII-style index: octave-band SNR voice vs (music + sfx), clipped to +-15 dB, ANSI S3.5 octave
                   importance weights; mean and p5 over speaking blocks (1.0 = background never competes)
        opening    first voice onset, voice level 0-2 s vs integrated, music level in the first 0.5 s
  Run with .tools/sound/bin/python (numpy, scipy, soundfile). Light job (no heavy.sh needed for one film).
"""
import argparse, json, re, subprocess, sys
from pathlib import Path
import numpy as np
import soundfile as sf
from scipy import signal

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts/gtv2/audio"))
from audiolib import SR, load, db, k_weight, block_loudness, integrated_lufs, true_peak_db  # read-only use

FF = str(ROOT / "node_modules/@ffmpeg-installer/darwin-arm64/ffmpeg")
HP300 = signal.butter(4, 300, "high", fs=SR, output="sos")
OCT = [(250, 0.0617), (500, 0.1671), (1000, 0.2373), (2000, 0.2648), (4000, 0.2142), (8000, 0.0549)]


def lufs_blocks(x, win=0.4, hop=0.1):
    t, L = block_loudness(x, win, hop)
    return np.asarray(t), np.asarray(L)


def band_energy_blocks(mono, f0, win=0.4, hop=0.1):
    lo, hi = f0 / np.sqrt(2), min(f0 * np.sqrt(2), SR / 2 - 100)
    sos = signal.butter(4, [lo, hi], btype="band", fs=SR, output="sos")
    y = signal.sosfilt(sos, mono) ** 2
    w, h = int(win * SR), int(hop * SR)
    c = np.concatenate([[0], np.cumsum(y)])
    starts = np.arange(0, max(1, len(mono) - w + 1), h)
    return (c[starts + w] - c[starts]) / w


def ffmpeg_window(path, a, b):
    """ebur128 + astats on [a, b) of a media file -> dict"""
    cmd = [FF, "-hide_banner", "-nostats", "-ss", str(a), "-t", str(b - a), "-i", str(path), "-vn",
           "-af", "ebur128=peak=true,astats=measure_perchannel=none", "-f", "null", "-"]
    err = subprocess.run(cmd, capture_output=True, text=True).stderr
    out = {}
    summ = err[err.rfind("Summary:"):] if "Summary:" in err else ""
    for key, pat in (("I_lufs", r"I:\s+(-?[\d.]+) LUFS"), ("LRA_lu", r"LRA:\s+([\d.]+) LU"), ("TP_dbtp", r"Peak:\s+(-?[\d.]+) dBFS")):
        m = re.search(pat, summ)
        if m: out[key] = float(m.group(1))
    for key, pat in (("rms_db", r"RMS level dB:\s+(-?[\d.]+)"), ("peak_db", r"Peak level dB:\s+(-?[\d.]+)"),
                     ("crest", r"Crest factor:\s+([\d.]+)")):
        m = re.findall(pat, err)
        if m: out[key] = float(m[-1])
    return out


def short_term(x, win=3.0, hop=0.5):
    t, L = lufs_blocks(x, win, hop)
    return t + win / 2, L


def cmd_track(files, out):
    rows = []
    for f in files:
        y = load(f, 2)
        mono = y.mean(axis=1)
        L = integrated_lufs(y)
        _, st = short_term(y)
        st = st[st > -60]
        spec_f, spec_p = signal.welch(mono, SR, nperseg=8192)
        tot = spec_p.sum() + 1e-20
        speech = spec_p[(spec_f >= 1000) & (spec_f <= 4000)].sum() / tot
        cen = float((spec_f * spec_p).sum() / tot)
        env = np.abs(signal.hilbert(signal.sosfilt(signal.butter(2, 150, "high", fs=SR, output="sos"), mono[: SR * 120])))
        env = np.maximum(signal.resample_poly(env, 1, 480), 0)        # 100 Hz envelope
        d = np.maximum(np.diff(np.log(env + 1e-6)), 0)
        pk, _ = signal.find_peaks(d, height=np.percentile(d, 98), distance=12)
        win = [round(integrated_lufs(y[i:i + 30 * SR]), 1) for i in range(0, len(y) - 10 * SR, 30 * SR)]
        rows.append(dict(file=str(Path(f).relative_to(ROOT)) if str(f).startswith(str(ROOT)) else str(f),
                         dur_s=round(len(y) / SR, 1), lufs=round(L, 1), spread_lu=round(float(np.percentile(st, 90) - np.percentile(st, 10)), 1),
                         speech_band=round(float(speech), 3), centroid_hz=int(cen), onsets_per_s=round(len(pk) / (min(len(mono), SR * 120) / SR), 2),
                         lufs_30s=win))
        print(json.dumps(rows[-1], ensure_ascii=False))
    if out: Path(out).write_text(json.dumps(rows, ensure_ascii=False, indent=1))


def cmd_mix(a):
    d = Path(a.dir).resolve()
    rep = json.loads((d / "mix-report.json").read_text())
    i0, i1 = int(a.t0 * SR), int(a.t1 * SR)
    st = {k: sf.read(d / "stems" / f"{k}.wav", start=i0, stop=i1, dtype="float32", always_2d=True)[0] for k in ("voice", "music", "sfx")}
    n = min(len(v) for v in st.values()); st = {k: v[:n] for k, v in st.items()}
    prog = st["voice"] + st["music"] + st["sfx"]
    R = dict(label=a.label, window=[a.t0, round(a.t0 + n / SR, 3)], audio_dir=str(d.relative_to(ROOT)))
    if a.mix:
        R["ffmpeg"] = ffmpeg_window(a.mix, a.t0, a.t0 + n / SR)
    R["stems_lufs"] = {k: round(integrated_lufs(v), 2) if np.any(v) else None for k, v in st.items()}
    R["programme_lufs"] = round(integrated_lufs(prog), 2)
    Lvi = R["stems_lufs"]["voice"]
    t, Lv = lufs_blocks(st["voice"]); _, Lm = lufs_blocks(st["music"]); _, Lx = lufs_blocks(st["sfx"])
    speak = Lv > Lvi - 20
    gap = (Lv - Lm)[speak]
    R["music"] = dict(
        gap_under_speech_lu=dict(median=round(float(np.median(gap)), 1), p10=round(float(np.percentile(gap, 10)), 1),
                                 share_below_15lu=round(float(np.mean(gap < 15)), 3), share_below_10lu=round(float(np.mean(gap < 10)), 3)),
        level_in_pauses_vs_voice_lu=round(float(np.median(Lm[~speak] - Lvi)), 1) if np.any(~speak) else None,
        level_under_speech_vs_voice_lu=round(float(np.median(Lm[speak] - Lvi)), 1),
        phone_band_gap_lu=round(integrated_lufs(signal.sosfilt(HP300, st["voice"], axis=0)) - integrated_lufs(signal.sosfilt(HP300, st["music"], axis=0)), 1)
        if np.any(st["music"]) else None,                          # phone speakers drop < ~300 Hz: is the bed still there?
        movement_lu=round(float(np.percentile(short_term(st["music"])[1], 90) - np.percentile(short_term(st["music"])[1], 10)), 1),
    )
    kw = {k: float(np.sum(k_weight(v) ** 2)) for k, v in st.items()}
    tot = sum(kw.values()) + 1e-20
    R["energy_share"] = {k: round(v / tot, 4) for k, v in kw.items()}
    # SFX events from the report
    ev = [e for e in rep.get("events", []) if a.t0 <= e["t"] < a.t0 + n / SR]
    def speaking_at(tt):
        k = np.searchsorted(t, tt - a.t0 - 0.2)
        return bool(speak[min(max(k, 0), len(speak) - 1)])
    mask = []
    for e in ev:
        k = min(max(np.searchsorted(t, e["t"] - a.t0 - 0.2), 0), len(t) - 1)
        if speak[k] and Lx[k] >= Lv[k] - 6: mask.append(dict(t=e["t"], name=e.get("name"), sfx_minus_voice_lu=round(float(Lx[k] - Lv[k]), 1)))
    R["sfx"] = dict(count=len(ev), per_min=round(len(ev) / (n / SR) * 60, 1),
                    inside_speech_share=round(float(np.mean([speaking_at(e["t"]) for e in ev])), 3) if ev else 0.0,
                    masking_events=mask, first_2s=[dict(t=e["t"], name=e.get("name")) for e in ev if e["t"] < a.t0 + 2],
                    names={nm: sum(1 for e in ev if e.get("name") == nm) for nm in sorted({e.get("name") for e in ev})})
    # SII-style index on speaking blocks
    vm, nm_ = st["voice"].mean(axis=1), (st["music"] + st["sfx"]).mean(axis=1)
    sii = np.zeros(len(speak))
    for f0, w in OCT:
        snr = 10 * np.log10((band_energy_blocks(vm, f0) + 1e-14) / (band_energy_blocks(nm_, f0) + 1e-14))[: len(speak)]
        sii[: len(snr)] += w * (np.clip(snr, -15, 15) + 15) / 30
    sii = sii[speak]
    R["speech_index"] = dict(mean=round(float(sii.mean()), 3), p5=round(float(np.percentile(sii, 5)), 3), blocks=int(len(sii)))
    # opening (only meaningful when the window starts at 0)
    if a.t0 == 0:
        v = np.abs(st["voice"].mean(axis=1))
        fr = np.sqrt(np.mean(v[: (len(v) // 480) * 480].reshape(-1, 480) ** 2, axis=1))
        on = int(np.argmax(db(fr) > Lvi - 25)) * 0.01
        R["opening"] = dict(voice_onset_s=round(on, 2),
                            voice_0_2s_vs_integrated_lu=round(integrated_lufs(st["voice"][: 2 * SR]) - Lvi, 1),
                            music_0_05s_vs_voice_lu=round(integrated_lufs(np.vstack([st["music"][: SR // 2]] * 4)) - Lvi, 1),
                            sfx_in_first_2s=len(R["sfx"]["first_2s"]))
    if a.png:
        import matplotlib; matplotlib.use("Agg"); import matplotlib.pyplot as plt
        fig, ax = plt.subplots(2, 1, figsize=(13, 6), sharex=True)
        for k, c in (("voice", "#1f77b4"), ("music", "#d62728"), ("sfx", "#2ca02c")):
            tt, L = short_term(st[k], 1.0, 0.25) if k != "music" else short_term(st[k], 1.0, 0.25)
            ax[0].plot(tt + a.t0, np.maximum(L, -60), c, lw=1.2, label=k)
        tt, L = short_term(prog)
        ax[0].plot(tt + a.t0, L, "k", lw=1.6, label="programme (3 s)")
        ax[0].set_ylim(-60, -5); ax[0].legend(loc="lower right", ncol=4); ax[0].set_ylabel("LUFS (1 s / 3 s)")
        ax[0].set_title(a.label or f"{a.t0:.0f}-{a.t0 + n / SR:.0f} s")
        ax[1].plot(t[speak] + a.t0 + 0.2, (Lv - Lm)[speak], ".", ms=2, c="#d62728", label="voice - music (speaking 400 ms blocks)")
        for e in ev: ax[1].axvline(e["t"], c="#2ca02c", lw=0.6, alpha=0.6)
        ax[1].axhline(15, c="grey", ls="--", lw=0.8); ax[1].set_ylim(0, 45); ax[1].set_ylabel("LU"); ax[1].legend(loc="upper right")
        ax[1].set_xlabel("s  (green lines = sound events)")
        fig.tight_layout(); fig.savefig(a.png, dpi=110)
    s = json.dumps(R, ensure_ascii=False, indent=1)
    print(s)
    if a.json: Path(a.json).write_text(s, encoding="utf-8")


def _chroma(mono, a, b):
    seg = mono[int(a * SR):int(b * SR)]
    f, _, Z = signal.stft(seg, SR, nperseg=8192, noverlap=4096)
    P = (np.abs(Z) ** 2).mean(axis=1); ok = (f > 55) & (f < 2000)
    pc = np.round(12 * np.log2(f[ok] / 440.0)).astype(int) % 12
    c = np.bincount(pc, weights=P[ok], minlength=12)
    return c / (np.linalg.norm(c) + 1e-20)


def cmd_loop(files, win, out):
    """best loop pair per track: loop_out searched in the last steady third, loop_in in the first steady stretch; the
    100 Hz onset envelope of the 4 s before loop_out is cross-correlated against the loop_in range (rhythm phase), then
    scored by chroma cosine (harmony) and short-term loudness match across the splice."""
    rows = []
    for f in files:
        y = load(f, 2); mono = y.mean(axis=1); dur = len(y) / SR
        _, st = lufs_blocks(y, 2.0, 1.0); ref = np.median(st[len(st) // 3:])
        roll = np.array([np.median(st[i:i + 10]) for i in range(len(st))])
        steady = np.where(np.abs(roll - ref) <= 2)[0]                    # 10 s rolling median within 2 LU of the body
        s0, s1 = float(steady[0]) + 2, float(np.where(st > ref - 4)[0][-1]) - 2   # steady region (s)
        env = np.abs(signal.hilbert(signal.sosfilt(signal.butter(2, 150, "high", fs=SR, output="sos"), mono)))
        env = np.maximum(signal.resample_poly(env, 1, 480), 0); d = np.maximum(np.diff(np.log(env + 1e-4)), 0)
        best = None
        for lo in np.arange(s1 - 20, s1, 1.0):
            w = d[int((lo - win) * 100):int(lo * 100)]; w = (w - w.mean()) / (w.std() + 1e-9)
            seg = d[int(s0 * 100):int((s0 + 24) * 100)]
            cc = np.correlate((seg - seg.mean()) / (seg.std() + 1e-9), w, mode="valid") / len(w)
            k = int(np.argmax(cc)); li = s0 + k / 100 + win          # the audio after the matched window continues at li
            ch = float(_chroma(mono, lo - win, lo) @ _chroma(mono, li - win, li))
            dl = abs(integrated_lufs(y[int((lo - 3) * SR):int(lo * SR)]) - integrated_lufs(y[int(li * SR):int((li + 3) * SR)]))
            score = cc[k] + ch - 0.2 * dl
            if best is None or score > best["score"]:
                best = dict(loop_in=round(li, 2), loop_out=round(float(lo), 2), rhythm_corr=round(float(cc[k]), 3),
                            chroma_cos=round(ch, 3), loudness_jump_lu=round(dl, 1), score=round(float(score), 3))
        r = dict(file=f, dur_s=round(dur, 1), steady=[round(s0, 1), round(s1, 1)], **best,
                 verdict="loopable" if best["chroma_cos"] > 0.9 and best["loudness_jump_lu"] < 2 else "check by ear / crossfade longer")
        rows.append(r); print(json.dumps(r, ensure_ascii=False))
    if out: Path(out).write_text(json.dumps(rows, ensure_ascii=False, indent=1))


def main():
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest="cmd", required=True)
    p = sub.add_parser("track"); p.add_argument("files", nargs="+"); p.add_argument("--json")
    p = sub.add_parser("loop"); p.add_argument("files", nargs="+"); p.add_argument("--win", type=float, default=4.0); p.add_argument("--json")
    p = sub.add_parser("mix"); p.add_argument("dir"); p.add_argument("--from", dest="t0", type=float, default=0.0)
    p.add_argument("--to", dest="t1", type=float, default=1e9); p.add_argument("--mix"); p.add_argument("--label", default="")
    p.add_argument("--json"); p.add_argument("--png")
    a = ap.parse_args()
    if a.cmd == "track": cmd_track(a.files, a.json)
    elif a.cmd == "loop": cmd_loop(a.files, a.win, a.json)
    else:
        if a.t1 > 1e8:
            a.t1 = sf.info(Path(a.dir) / "stems/voice.wav").duration
        cmd_mix(a)


if __name__ == "__main__":
    main()
