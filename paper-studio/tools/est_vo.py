#!/usr/bin/env python3
"""Estimated narration timing, so section modules can be built and still-checked before the real voice exists.

Usage: python3 paper-studio/tools/est_vo.py <paper or prebuild dir> [--out vo-est]
Reads <dir>/script.json and writes <dir>/<out>/timeline.json and align.json in the vo_align.py format
(text = spoken `say`, disp = subtitle, per-character `chars`), with no audio. Line lengths use the lint_script.py fit
(DuoDiscover vo3, tempo 1.2: 0.153 s per character-equivalent, +0.37 s per comma, +0.30 s per line; ~6 % error per line).
Cues are anchored by line id + spoken fragment, so modules built on this timing move onto the real voice by themselves;
only durations shift a little. Load / check with `--vo vo-est` (render.mjs and check_cues.py).
"""
import json, re, sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from lint_script import weight, commas, SEC_PER_CHAR, SEC_PER_COMMA, SEC_PER_LINE  # noqa: E402

PUN = re.compile(r"[，。！？、；：“”‘’「」《》…—·\s,.!?;:]")   # same set as check_cues.py / core.js
TOKEN = re.compile(r"[A-Za-z]+|\d+(?:\.\d+)?|.", re.S)


def char_weights(say):
    """(char, weight) for every character check_cues keeps, weights summing to weight(say)"""
    out = []
    for tok in TOKEN.findall(say):
        kept = [c for c in tok if not PUN.match(c)]
        if not kept:
            continue
        w = weight(tok) or 1.0
        out += [(c, w / len(kept)) for c in kept]
    return out


def main():
    a = sys.argv[1:]
    if not a:
        sys.exit(__doc__)
    d = Path(a[0])
    out = d / (a[a.index("--out") + 1] if "--out" in a else "vo-est")
    s = json.loads((d / "script.json").read_text())
    tempo, lead = s.get("tempo", 1.2), s.get("lead", 0.15)
    t, lines = lead, []
    for L in s["lines"]:
        say = L.get("say") or L["text"]
        dur = SEC_PER_CHAR * weight(say) + SEC_PER_COMMA * commas(say) + SEC_PER_LINE
        if s.get("style") == "lecture-v4":   # 2026-11-28: v4 voice is not sped up (tempo 1.0 vs the 1.2x fit; real pace from tts_v4)
            dur *= 1.2
        cw = char_weights(say)
        tot = sum(w for _, w in cw) or 1.0
        chars, u = [], t
        for c, w in cw:
            v = u + dur * w / tot
            chars.append(dict(c=c, t0=round(u, 3), t1=round(v, 3)))
            u = v
        lines.append(dict(id=L["id"], scene=L["scene"], text=say, disp=L["text"], ev=L.get("ev"),
                          start=round(t, 3), end=round(t + dur, 3), chars=chars, est=True))
        gap = L.get("gap", 0.3) if isinstance(L.get("gap"), (int, float)) else 0.3
        if s.get("style") == "lecture-v4":   # paragraph / chapter pauses that tts_v4.py leaves for the music (声音卡-v4)
            nxt = s["lines"][s["lines"].index(L) + 1] if L is not s["lines"][-1] else None
            if nxt is not None and nxt.get("scene") != L.get("scene"):
                gap = max(gap, 1.5)
            elif nxt is not None and nxt.get("para") != L.get("para"):
                gap = max(gap, 1.0)
        t += dur + gap
    total = round(t, 3)
    out.mkdir(parents=True, exist_ok=True)
    meta = dict(tempo=tempo, lead=lead, duration=total, estimated=True,
                note="est_vo.py: estimated timing, no audio; replace with the real vo/ before review or export")
    (out / "align.json").write_text(json.dumps(dict(meta, lines=lines), ensure_ascii=False, indent=1))
    (out / "timeline.json").write_text(json.dumps(dict(meta, lines=[{k: v for k, v in L.items() if k != "chars"}
                                                                     for L in lines]), ensure_ascii=False, indent=1))
    print(f"{out}: {len(lines)} lines, estimated {int(total // 60)}:{total % 60:04.1f}")


if __name__ == "__main__":
    main()
