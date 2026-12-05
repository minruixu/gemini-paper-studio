#!/bin/bash
# 视频抽帧接触表（均匀取 N 帧横排），用来检查生成的镜头。
#   scripts/flowvideo/sheet.sh <video> <out.png> [帧数=6] [每帧宽=384]
set -euo pipefail
in="$1"; out="$2"; n="${3:-6}"; w="${4:-384}"
dur=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$in")
rate=$(awk -v n="$n" -v d="$dur" 'BEGIN{printf "%.6f", n/d}')
mkdir -p "$(dirname "$out")"
ffmpeg -v error -y -i "$in" -vf "fps=$rate,scale=$w:-2,tile=${n}x1" -frames:v 1 "$out"
echo "$out"
