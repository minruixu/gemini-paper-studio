"""Finish one paper video: mix narration + music bed + sound events, QA the loudness, mux with the rendered picture, write SRT.

Usage (project root; mixing is heavy -> through the shared queue):
  scripts/heavy.sh .tools/sound/bin/python paper-studio/tools/finish.py paper-studio/papers/<id> --video paper-studio/exports/<id>/video-v1.mp4 \
      --out paper-studio/exports/<id>/<name>-论文讲解-v1.mp4 [--vo vo] [--meta sfx.json] [--music-fade-in 0.1]
An existing --out is never overwritten without --force. If the loudness / clipping QA fails, no video is written
(exit 3) unless --allow-qa-fail.

Needs <dir>/sfx.json (written by render.mjs --pipe: duration, music, sfx, subs) and <dir>/vo/vo.wav.
Uses the shared gtv2 mixer (scripts/gtv2/audio/mix.py, qa.py): -14 LUFS, true peak <= -1.5 dBTP, music ducked under speech.

--mix v4 (2026-11-28, paper-studio/声音卡-v4.md): lecture mix from tools/mix_v4.py + tools/mix-v4.json (or --mix-config) —
role beds per chapter (lecture / mechanism / result) with an offline look-ahead level envelope, lecture-density sound
events; writes to <dir>/audio-v4/ so the v3 audio folder is never touched. Without --mix (= v3) nothing changes.
"""
import argparse, json, subprocess, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
FF = ROOT / "node_modules/@ffmpeg-installer/darwin-arm64/ffmpeg"
PY = ROOT / ".tools/sound/bin/python"
ap = argparse.ArgumentParser()
ap.add_argument("dir", type=Path)
ap.add_argument("--video", required=True)
ap.add_argument("--out", required=True)
ap.add_argument("--music-db", type=float, default=None, help="music bed level relative to the voice (default from film)")
ap.add_argument("--music-fade-in", type=float, default=None, help="music fade-in seconds (default: film's music.fade_in, else 1.5); v3 openings use ~0.1 so frame 0 has music")
ap.add_argument("--vo", default="vo")
ap.add_argument("--force", action="store_true", help="overwrite an existing --out")
ap.add_argument("--allow-qa-fail", action="store_true", help="write the video even if the audio QA fails")
ap.add_argument("--meta", default="sfx.json")
ap.add_argument("--no-sfx-thin", action="store_true", help="keep every sound event (default: thin them with the v3 spacing rules)")
ap.add_argument("--mix", choices=["v3", "v4"], default="v3", help="v4 = lecture mix (声音卡-v4.md); default v3 = unchanged")
ap.add_argument("--mix-config", default=None, help="v4 only: mix config JSON (default paper-studio/tools/mix-v4.json)")
a = ap.parse_args()
d = a.dir.resolve()
if (ROOT / a.out).resolve().exists() and not a.force:
    sys.exit(f"[finish] {a.out} exists — pass --force to overwrite a delivered film")
meta = json.loads((d / a.meta).read_text())
dur = meta["duration"]
music = meta.get("music") or {}
if a.mix == "v4":
    aud = d / ("audio-v4" if a.vo == "vo" else "audio-v4-" + a.vo)
else:
    aud = d / ("audio" if a.vo == "vo" else "audio-" + a.vo)
aud.mkdir(exist_ok=True)

# Sound events: every section module adds its own, so a v3 film easily reaches ~40 per minute (DuoDiscover v3: 300 in
# 7:18). Thin them by priority: accents and transitions stay, light ticks / pops only where nothing else sounds nearby.
PRIO = {"boom_sub": 5, "hit_deep": 5, "lock_in": 4, "success_soft": 4, "error_buzz_soft": 4, "reveal_shimmer": 3, "riser_short": 3,
        "whoosh_soft": 3, "whoosh_fast": 3, "paper_slide": 3, "page_turn": 3, "pause_bell": 3,
        "ui_pop_soft": 2, "card_flip": 2, "card_slide": 2, "counter_roll": 2, "chip_stack_run": 2,
        "glass_tick": 1, "ui_tick": 1, "chip_place": 1, "piece_place": 1, "wood_knock": 1, "piece_land_acrylic": 1, "piece_land_ceramic": 1}
GAP = {1: 1.2, 2: 0.9, 3: 0.5, 4: 0.4, 5: 0.3}       # min distance to any kept event (s)
SAME = {1: 3.0, 2: 2.2, 3: 2.0, 4: 1.2}              # min distance between kept events of the same tier (s)
def thin(events):
    kept = []
    for e in sorted(events, key=lambda e: (-PRIO.get(e["name"], 2), e["t"])):
        pr = PRIO.get(e["name"], 2)
        if any(abs(k["t"] - e["t"]) < GAP[pr] for k in kept): continue
        if pr in SAME and any(PRIO.get(k["name"], 2) == pr and abs(k["t"] - e["t"]) < SAME[pr] for k in kept): continue
        kept.append(e)
    return sorted(kept, key=lambda e: e["t"])
if a.mix == "v4":   # music beds + sound-event rules from mix_v4 (the --music-db value, if given, sets the bed level under speech)
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    import mix_v4
    man, rep4 = mix_v4.prepare(d, meta, d / a.vo / "vo.wav", aud, mix_v4.load_cfg(a.mix_config), music_db=a.music_db)
    st4, ms4 = rep4["sfx"], rep4.get("music", {})
    print(f"[v4] sfx {st4['source']} -> {st4['kept']} events ({st4['per_min']} per minute, {st4['by_class']}); music "
          f"{[(s['role'], s['start'], s['end']) for s in ms4.get('sections', [])]}; level lifts {len(ms4.get('lifts', []))}"
          f"{' (--no-sfx-thin ignored in v4)' if a.no_sfx_thin else ''}", flush=True)
else:
    sfx_all = [dict(e) for e in meta["sfx"] if e["t"] < dur - 0.3]
    sfx_use = sfx_all if a.no_sfx_thin else thin(sfx_all)
    print(f"sfx {len(sfx_all)} -> {len(sfx_use)} events ({len(sfx_use) / max(dur, 1) * 60:.1f} per minute){'' if a.no_sfx_thin else ' (thinned; --no-sfx-thin keeps all)'}", flush=True)
    man = {
        "voice": str((d / a.vo / "vo.wav").relative_to(ROOT)), "duration": round(dur, 3), "fps": 30,
        "music": ([{"file": music["file"], "start": 0.0, "end": round(dur, 3), "db": a.music_db if a.music_db is not None else music.get("db", -14),
                    "fade_in": a.music_fade_in if a.music_fade_in is not None else music.get("fade_in", 1.5),
                    "fade_out": 2.5, "src_start": music.get("src_start", 0.0)}] if music.get("file") else []),
        "sfx": sfx_use,
        "hero_times": [],
    }
(aud / "manifest.json").write_text(json.dumps(man, ensure_ascii=False, indent=1))
subprocess.run([str(PY), str(ROOT / "scripts/gtv2/audio/mix.py"), str(aud / "manifest.json"), "--out", str(aud)], check=True)
qa = subprocess.run([str(PY), str(ROOT / "scripts/gtv2/audio/qa.py"), str(aud / "mix-report.json"), "--aac"])
print("qa exit", qa.returncode)
if qa.returncode != 0 and not a.allow_qa_fail:
    print("[finish] audio QA failed — no video written (see mix-report / qa.png; --allow-qa-fail to force)", flush=True)
    sys.exit(3)

# subtitles -> SRT (2026-11-01: x_t / R^P written as Unicode sub/superscripts where every character has one)
import re
_SUBMAP = dict(zip("0123456789+-−=()aeoxhklmnpstijruvβγρφχ", "₀₁₂₃₄₅₆₇₈₉₊₋₋₌₍₎ₐₑₒₓₕₖₗₘₙₚₛₜᵢⱼᵣᵤᵥᵦᵧᵨᵩᵪ"))
_SUPMAP = dict(zip("0123456789+-−=()abcdefghijklmnoprstuvwxyzABDEGHIJKLMNOPRTUVWβγδθιφχ",
                   "⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁻⁼⁽⁾ᵃᵇᶜᵈᵉᶠᵍʰⁱʲᵏˡᵐⁿᵒᵖʳˢᵗᵘᵛʷˣʸᶻᴬᴮᴰᴱᴳᴴᴵᴶᴷᴸᴹᴺᴼᴾᴿᵀᵁⱽᵂᵝᵞᵟᶿᶥᵠᵡ"))
_W = "A-Za-z0-9Ͱ-Ͽ"
_SUP = re.compile(r"(?<=[A-Za-z0-9À-ɏͰ-Ͽ̀-ͯ)\]])\^(?:\{([^{}]{1,10})\}|([" + _W + r"]{1,4})(?![" + _W + r"_]))")
_SUB = re.compile(r"([A-Za-zÀ-ɏͰ-Ͽ][̀-ͯ]*)_(?:\{([^{}]{1,8})\}|([" + _W + r"]{1,8})(?![" + _W + r"_]))")
def _uni(t, table):
    out = "".join(table.get(ch, "") for ch in t)
    return out if len(out) == len(t) else None
def srt_scripts(s):
    """subtitle text -> plain-text SRT: x_t / R^P / x_{t+1} become Unicode sub/superscripts when every character has one;
    otherwise the original notation stays (same rules as engine/glassui.js subHtml: SCHED_IDLE, pack_diff untouched)"""
    def sup(m):
        prev = re.search(r"_(?:\{([^{}]{1,8})\}|([A-Za-z0-9\u0370-\u03ff]{1,3}))$", s[:m.start()])
        if prev and _uni(prev.group(1) or prev.group(2), _SUBMAP) is None:
            return m.group(0)               # X_b^t: subscript b has no Unicode form -> keep the pair as written
        u = _uni(m.group(1) or m.group(2), _SUPMAP)
        return u if u is not None else (f"^({m.group(1)})" if m.group(1) else m.group(0))
    def sub(m):
        t = m.group(2) or m.group(3)
        if m.group(3) and len(t) > 3:   # 4–8 chars only after a lone letter (L_eval), never inside identifiers
            i = m.start(1) - 1
            if i >= 0 and re.match(r"[A-Za-z0-9_À-ɏͰ-Ͽ̀-ͯ]", s[i]):
                return m.group(0)
        u = _uni(t, _SUBMAP)
        return m.group(1) + u if u is not None else (f"{m.group(1)}_({m.group(2)})" if m.group(2) else m.group(0))
    return _SUB.sub(sub, _SUP.sub(sup, s))
def ts(x):
    h, r = divmod(x, 3600); m, s = divmod(r, 60)
    return f"{int(h):02d}:{int(m):02d}:{int(s):02d},{int(round((s - int(s)) * 1000)):03d}"
srt = []
for i, c in enumerate(meta.get("subs", []), 1):
    srt += [str(i), f"{ts(c['a'])} --> {ts(c['b'])}", srt_scripts(c["s"]), ""]
out = (ROOT / a.out).resolve()
out.parent.mkdir(parents=True, exist_ok=True)
out.with_suffix(".srt").write_text("\n".join(srt), encoding="utf-8")

# chapters (if the film exported them) -> ffmetadata, so players can jump to Abstract / Method / Results
meta_args = []
chs = meta.get("chapters") or []
if chs:
    lines = [";FFMETADATA1"]
    for i, c in enumerate(chs):
        end = chs[i + 1]["t"] if i + 1 < len(chs) else dur
        lines += ["[CHAPTER]", "TIMEBASE=1/1000", f"START={int(c['t'] * 1000)}", f"END={int(end * 1000)}", f"title={c['title']}"]
    (aud / "chapters.txt").write_text("\n".join(lines) + "\n", encoding="utf-8")
    meta_args = ["-i", str(aud / "chapters.txt"), "-map_metadata", "2", "-map_chapters", "2"]
subprocess.run([str(FF), "-y", "-v", "error", "-i", str((ROOT / a.video).resolve()), "-i", str(aud / "mix.wav"), *meta_args,
                "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "160k", "-ar", "48000",
                "-shortest", "-movflags", "+faststart", str(out)], check=True)
print("final", out.relative_to(ROOT), f"{out.stat().st_size / 1e6:.1f} MB")
