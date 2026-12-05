"""Check every narration cue in a film before rendering, and list the lines that drive no picture action.
Usage: python3 paper-studio/tools/check_cues.py paper-studio/papers/<id>/film.js [vo]
- vo is a folder inside the paper folder (default: vo; DuoDiscover v3 uses vo3, v2.1 uses vo2).
- Modular films (film-v3.js style) are checked together with every seg/*.js next to them.
- Every at('LINE', '片段'[, n]) must name an existing line, and the fragment (punctuation / spaces removed) must occur
  (n+1 times) in that line's spoken text as aligned in <vo>/align.json; st('LINE') / en('LINE') must name existing lines.
- "no action": a line that no cue or quoted id in the film refers to (every line should move the picture; warning only).
Exit code 1 if any cue is bad.
"""
import json, re, sys
from pathlib import Path

film = Path(sys.argv[1]).resolve()
vo = sys.argv[2] if len(sys.argv) > 2 else "vo"
paper = film.parent
al = json.loads((paper / vo / "align.json").read_text())
chars = {L["id"]: "".join(c["c"] for c in L["chars"]) for L in al["lines"]}
PUN = re.compile(r"[，。！？、；：“”‘’「」《》…—·\s,.!?;:]")
files = [film]
src0 = film.read_text()
if "seg/" in src0 and (paper / "seg").is_dir():
    files += sorted((paper / "seg").glob("*.js"))
bad, cues, refs = [], 0, set()
for f in files:
    src = f.read_text()
    for m in re.finditer(r"\bat\('(\w+)', '([^']+)'(?:, (\d+))?\)", src):
        cues += 1
        lid, frag, n = m.group(1), PUN.sub("", m.group(2)), int(m.group(3) or 0)
        refs.add(lid)
        s = chars.get(lid)
        if s is None: bad.append((f.name, lid, frag, "no such line")); continue
        i = -1
        for _ in range(n + 1):
            i = s.find(frag, i + 1)
            if i < 0: break
        if i < 0: bad.append((f.name, lid, frag, s[:60]))
    for lid in re.findall(r"\b(?:st|en)\('(\w+)'\)", src):
        refs.add(lid)
        if lid not in chars: bad.append((f.name, lid, "", "no such line"))
    refs.update(x for x in re.findall(r"'([A-Z]\d{2})'", src) if x in chars)   # ids used through arrays, e.g. ['A01', ...]
for b in bad: print("BAD", *b)
idle = [lid for lid in chars if lid not in refs]
if idle: print("no action (warning):", " ".join(idle))
print(f"{len(files)} files · {cues} cues checked · {len(bad)} bad · {len(idle)} lines without a cue")
sys.exit(1 if bad else 0)
