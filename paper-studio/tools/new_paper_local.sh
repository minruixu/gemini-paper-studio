#!/bin/zsh
# G0 for a paper that is already on disk (or not on arXiv): copy the PDF in, then run new_paper.sh (kit, text).
# Usage (project root):
#   paper-studio/tools/new_paper_local.sh <pdf> <id> <short> [source_url]
#   e.g. paper-studio/tools/new_paper_local.sh ~/Agents2026/AK-RSI/Papers/Coz_SOSP2015.pdf sosp2015 coz https://doi.org/10.1145/2815400.2815409
# <id> is the arXiv id when there is one (source_url then defaults to arxiv.org/pdf/<id>).
# Writes source.json.local_file with the original path. Nothing is downloaded when the PDF is given.
set -e
pdf=$1; id=$2; short=$3; url=$4
[[ -z "$pdf" || -z "$id" || -z "$short" ]] && { echo "usage: new_paper_local.sh <pdf> <id> <short> [source_url]"; exit 2; }
[[ -s "$pdf" ]] || { echo "no such pdf: $pdf"; exit 2; }
ROOT=${0:A:h:h:h}
D=$ROOT/paper-studio/papers/$short-$id
mkdir -p $D
[[ -s $D/paper.pdf ]] || cp "$pdf" $D/paper.pdf
$ROOT/paper-studio/tools/new_paper.sh $id $short
$ROOT/.tools/pdf/bin/python -I - "$D" "${pdf:A}" "$url" <<'PY'
import sys, json
from pathlib import Path
d, src, url = Path(sys.argv[1]), sys.argv[2], sys.argv[3]
j = json.loads((d / "source.json").read_text())
j["local_file"] = src
if url: j["source_url"] = url
(d / "source.json").write_text(json.dumps(j, ensure_ascii=False, indent=2))
print("source.json: local_file set", "| url", j["source_url"])
PY
