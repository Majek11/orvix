#!/usr/bin/env bash
# Extracts a frame every 0.5 s (0.0 … 19.5 and the last frame) and builds contact sheets for review.
#   scripts/frames.sh <film.mp4> <out_dir>
set -euo pipefail
F="$1"; D="$2"; mkdir -p "$D"
for i in $(seq 0 39); do t=$(awk "BEGIN{printf \"%.1f\", $i*0.5}"); ffmpeg -v error -y -ss "$t" -i "$F" -frames:v 1 "$D/f$(printf %05.1f "$t").png"; done
ffmpeg -v error -y -sseof -0.02 -i "$F" -frames:v 1 "$D/f019.98.png"
ffmpeg -v error -y -pattern_type glob -i "$D/f*.png" -vf "scale=480:-1,tile=4x6:padding=4:color=0x555555" "$D/sheet-%d.png"
ls "$D"/sheet-*.png
