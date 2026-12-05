"""Narration for one paper video with the user-approved 「书卷清欢」 voice (local-tts/scholarly-female, Qwen3-TTS Base).

Usage (project root, heavy job -> always through the shared queue):
  scripts/heavy.sh .tools/tts/bin/python paper-studio/tools/tts_lines.py paper-studio/papers/<id> [--script script.json] [--out vo]
Then word timing (also heavy):
  scripts/heavy.sh .tools/asr/bin/python scripts/gametheory/vo_align.py paper-studio/papers/<id>/vo

Tempo and lead (silence before the first line) come from --tempo / --lead, else from the script's top-level "tempo" /
"lead" (v3 scripts carry "tempo": 1.2, "lead": 0.15), else 1.0 / 1.2 (v1 values).
Reads <dir>/script.json (lines: id, scene, text = subtitle, say = spoken, ev = source, gap = pause after).
Writes <dir>/vo/raw/<id>-<hash>.wav (cache: only changed lines are regenerated), vo/clips/<id>.wav (tempo applied,
edges trimmed), vo/timeline.json (vo_align.py format: text = spoken text, disp = subtitle) and vo/vo.wav (program track).
"""
import argparse, hashlib, json, os, subprocess, sys
from pathlib import Path

os.environ.setdefault("HF_HUB_OFFLINE", "1")
os.environ.setdefault("HF_HUB_DISABLE_TELEMETRY", "1")
import numpy as np
import soundfile as sf

ROOT = Path(__file__).resolve().parents[2]
VOICE = ROOT / "local-tts/scholarly-female/saved-voice"
FF = ROOT / "node_modules/@ffmpeg-installer/darwin-arm64/ffmpeg"

ap = argparse.ArgumentParser()
ap.add_argument("dir", type=Path)
ap.add_argument("--tempo", type=float, default=None, help="default: script.json \"tempo\", else 1.0")
ap.add_argument("--lead", type=float, default=None, help="silence before the first line (s); default: script.json \"lead\", else 1.2")
ap.add_argument("--script", default="script.json")
ap.add_argument("--out", default="vo", help="output folder name inside the paper dir")
ap.add_argument("--trim", default="onset", choices=["onset", "legacy"],
                help="onset (default) drops a leading breath blip; legacy = v2.1 behaviour")
a = ap.parse_args()
d = a.dir.resolve()
script = json.loads((d / a.script).read_text())
if a.tempo is None: a.tempo = float(script.get("tempo", 1.0))
if a.lead is None: a.lead = float(script.get("lead", 1.2))
print(f"tempo {a.tempo} | lead {a.lead} | trim {a.trim}", flush=True)
cfg = json.loads((VOICE / "voice.json").read_text())
ref = VOICE / cfg["reference_audio"]
ref_sha = hashlib.sha256(ref.read_bytes()).hexdigest()
assert ref_sha == cfg["reference_sha256"], "saved reference changed"
gen = dict(cfg["generation"]); seed = gen.pop("seed")
VO = d / a.out
raw, clips = VO / "raw", VO / "clips"
raw.mkdir(parents=True, exist_ok=True); clips.mkdir(parents=True, exist_ok=True)


def key(L):
    h = hashlib.sha1(json.dumps([L["say"], ref_sha, cfg["generation"], cfg["synthesis_model"]["model_id"]],
                                ensure_ascii=False).encode()).hexdigest()[:10]
    return raw / f"{L['id']}-{h}.wav"


todo = [L for L in script["lines"] if not key(L).exists()]
if todo:
    import mlx.core as mx
    from mlx_audio.tts.utils import load_model
    print("LOADING model; lines to generate:", len(todo), flush=True)
    model = load_model(cfg["synthesis_model"]["local_path"])
    for i, L in enumerate(todo):
        mx.random.seed(seed)
        parts = []
        for r in model.generate(text=L["say"], ref_audio=str(ref), ref_text=cfg["reference_text"], **gen, verbose=False):
            mx.eval(r.audio); parts.append(np.asarray(r.audio, dtype=np.float32).reshape(-1))
        audio = np.concatenate(parts)
        assert audio.size and np.isfinite(audio).all() and np.abs(audio).max() > 1e-4, L["id"]
        sf.write(key(L), audio, model.sample_rate, subtype="FLOAT")
        print(f"  {i + 1}/{len(todo)} {L['id']} {len(audio) / model.sample_rate:.2f}s", flush=True)


def trim(x, sr, thr_db=-42, keep=0.06):
    """cut silence at both ends (keep a short tail so consonants are not clipped).
    Default mode also drops a breath / click blip that is cut off from the speech by >= 0.15 s of silence
    (2026-10-31: 27 of 50 DuoDiscover v2 clips started 0.25-0.76 s late because of such a blip).
    --trim legacy restores the v2.1 behaviour."""
    win = int(sr * 0.01)
    env = np.sqrt(np.convolve(x * x, np.ones(win) / win, mode="same"))
    on = np.where(env > 10 ** (thr_db / 20) * max(np.abs(x).max(), 1e-6))[0]
    if not on.size:
        return x
    s, e = on[0], on[-1]
    if a.trim != "legacy":
        loud = env > 10 ** (-30 / 20) * env.max()
        n = int(sr * 0.08)                                    # sustained voice = 80 ms above -30 dB
        run = np.convolve(loud.astype(np.int32), np.ones(n, dtype=np.int32), mode="valid")
        sus = np.where(run >= int(n * 0.9))[0]
        if sus.size:
            gap = int(sr * 0.15)
            quiet = env < 10 ** (thr_db / 20) * max(np.abs(x).max(), 1e-6)
            def has_gap(a0, a1):                              # a silent run of >= 0.15 s inside [a0, a1)
                q = quiet[a0:a1].astype(np.int32)
                return q.size >= gap and np.convolve(q, np.ones(gap, dtype=np.int32), mode="valid").max() >= gap
            s1, e1 = sus[0], sus[-1] + n
            if has_gap(s, s1):
                s = s1 - np.argmax(quiet[:s1][::-1]) if quiet[:s1].any() else s1   # back to the last silent sample
            if has_gap(e1, e + 1):
                e = e1 + (np.argmax(quiet[e1:]) if quiet[e1:].any() else 0)
    s, e = max(0, s - int(sr * keep)), min(len(x), e + int(sr * keep * 2))
    return x[s:e]


lines, t, sr0, prog = [], a.lead, None, []
for L in script["lines"]:
    x, sr = sf.read(key(L), dtype="float32")
    sr0 = sr0 or sr
    x = trim(x, sr)
    tmp = clips / f"{L['id']}.trim.wav"
    sf.write(tmp, x, sr, subtype="PCM_16")
    out = clips / f"{L['id']}.wav"
    flt = ["-af", f"atempo={a.tempo}"] if abs(a.tempo - 1) > 1e-3 else []
    subprocess.run([str(FF), "-y", "-v", "error", "-i", str(tmp), *flt, "-ar", "48000", "-ac", "1", str(out)], check=True)
    tmp.unlink()
    y, sr2 = sf.read(out, dtype="float32")
    dur = len(y) / sr2
    lines.append(dict(id=L["id"], scene=L["scene"], clip=str(out.relative_to(ROOT)), text=L["say"], disp=L["text"],
                      ev=L.get("ev"), start=round(t, 3), end=round(t + dur, 3)))
    prog.append((t, y))
    t += dur + L.get("gap", 0.3)
total = round(t, 3)
mix = np.zeros(int(total * 48000) + 48000, np.float32)
for st, y in prog:
    i = int(round(st * 48000)); mix[i:i + len(y)] += y
mix = mix[: int(total * 48000)]
mix *= min(1.0, 0.89 / max(np.abs(mix).max(), 1e-6))
sf.write(VO / "vo.wav", mix, 48000, subtype="PCM_16")
(VO / "timeline.json").write_text(json.dumps(dict(tempo=a.tempo, lead=a.lead, duration=total, lines=lines),
                                               ensure_ascii=False, indent=1))
speech = sum(L["end"] - L["start"] for L in lines)
chars = sum(len([c for c in L["disp"] if c.strip() and c not in "，。；：、！？“”（）,.;:!?()"]) for L in lines)
print(f"timeline {total:.1f}s | speech {speech:.1f}s | {chars} chars | {chars / speech:.2f} chars/s | tempo {a.tempo}")
