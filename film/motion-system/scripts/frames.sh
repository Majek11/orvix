#!/usr/bin/env bash
# Review frames: one every 0.5 s plus the last frame, and contact sheets.   scripts/frames.sh <film.mp4> <dir>
set -euo pipefail
F="$1"; D="$2"; mkdir -p "$D"
dur=$(ffprobe -v error -show_entries format=duration -of default=nw=1:nk=1 "$F")
n=$(awk "BEGIN{printf \"%d\", $dur*2}")
for i in $(seq 0 $((n-1))); do t=$(awk "BEGIN{printf \"%.1f\", $i*0.5}"); ffmpeg -v error -y -ss "$t" -i "$F" -frames:v 1 "$D/f$(printf %05.1f "$t").png"; done
ffmpeg -v error -y -sseof -0.02 -i "$F" -frames:v 1 "$D/fz-last.png"
ffmpeg -v error -y -pattern_type glob -i "$D/f*.png" -vf "scale=480:-1,tile=4x6:padding=4:color=0x555555" "$D/sheet-%d.png"
ls "$D"/sheet-*.png
