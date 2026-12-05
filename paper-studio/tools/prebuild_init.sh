#!/bin/zsh
# Set up paper-studio/prebuild/<id>/ — a staging copy of one paper where film.js and seg/*.js are built BEFORE the real voice,
# on the estimated timing from est_vo.py (vo-est/). Nothing in papers/<id>/ is written.
#   script.json, plan.md, source.json, status.json: copied (frozen at this moment; rerun with --refresh to recopy script.json and redo vo-est)
#   kit/, paper.pdf, paper.txt: symlinks to papers/<id>/ (read-only use)
# Usage: paper-studio/tools/prebuild_init.sh <id> [--refresh]
set -e
PS=${0:A:h:h}
id=$1; [[ -n "$id" ]] || { echo "usage: $0 <id> [--refresh]"; exit 2; }
src=$PS/papers/$id; dst=$PS/prebuild/$id
[[ -f $src/script.json && -d $src/kit ]] || { echo "missing $src/script.json or kit/"; exit 1; }
mkdir -p $dst/seg $PS/previews/$id/prebuild
for f in kit paper.pdf paper.txt; do [[ -e $src/$f && ! -e $dst/$f ]] && ln -s ../../papers/$id/$f $dst/$f; done
if [[ ! -f $dst/script.json || "$2" == "--refresh" ]]; then
  cp $src/script.json $dst/script.json
  for f in plan.md source.json status.json; do [[ -f $src/$f ]] && cp $src/$f $dst/$f; done
fi
python3 $PS/tools/est_vo.py $dst
echo "prebuild ready: $dst  (load: node paper-studio/engine/render.mjs --film prebuild/$id/film.js --vo vo-est)"
