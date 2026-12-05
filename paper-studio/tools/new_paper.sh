#!/bin/zsh
# Start a new paper video: download the arXiv PDF, record its source, extract words / vector pages / figure list.
# Usage (project root):  paper-studio/tools/new_paper.sh 2610.17184 duodiscover
#   -> paper-studio/papers/duodiscover-2610.17184/{paper.pdf, source.json, kit/}
# Only arXiv's public PDF is fetched; no personal data is sent.
set -e
id=$1; short=$2
[[ -z "$id" || -z "$short" ]] && { echo "usage: new_paper.sh <arxiv-id> <short-name>"; exit 2; }
ROOT=${0:A:h:h:h}
D=$ROOT/paper-studio/papers/$short-$id
mkdir -p $D
if [[ ! -s $D/paper.pdf ]]; then
  curl -fsSL -A "paper-studio/1.0" -o $D/paper.pdf "https://arxiv.org/pdf/$id"
fi
$ROOT/.tools/pdf/bin/python -I - "$D" "$id" <<'PY'
import sys, json, hashlib, pymupdf
from pathlib import Path
d, aid = Path(sys.argv[1]), sys.argv[2]
doc = pymupdf.open(d / "paper.pdf")
src = {"source_url": f"https://arxiv.org/pdf/{aid}", "sha256": hashlib.sha256((d / "paper.pdf").read_bytes()).hexdigest(),
       "pages": len(doc), "metadata": doc.metadata}
(d / "source.json").write_text(json.dumps(src, ensure_ascii=False, indent=2))
print("title:", doc.metadata.get("title"), "| pages:", len(doc))
PY
nice -n 10 $ROOT/.tools/pdf/bin/python -I $ROOT/paper-studio/tools/pdf_kit.py $D --svg all
# plain text by page (for reading / writing the script)
$ROOT/.tools/pdf/bin/python -I - "$D" <<'PY'
import sys, pymupdf
from pathlib import Path
d = Path(sys.argv[1]); doc = pymupdf.open(d / "paper.pdf")
(d / "paper.txt").write_text("".join(f"=== PDF PAGE {i + 1} ===\n{p.get_text()}\n" for i, p in enumerate(doc)))
print("text ->", d / "paper.txt")
PY
echo "next: write $D/script.json + $D/plan.md (see .agents/skills/paper-video-google and paper-studio/速查卡.md); template film: papers/duodiscover-2610.17184/film-v3.js + seg/"
