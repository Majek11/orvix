#!/usr/bin/env bash
# Reproducible render of the Orvix launch film.
#   scripts/render.sh [output.mp4] [quality: draft|standard|high]
# 1. synthesises the score from src/timeline.js, 2. renders 1920×1080 @ 60 fps with HyperFrames
# (pinned 0.8.134, local Chrome + FFmpeg), 3. verifies the result (scripts/verify.sh).
set -euo pipefail
cd "$(dirname "$0")/.."
OUT="${1:-out/orvix-launch-20s.mp4}"
QUALITY="${2:-high}"
# Renders write large temporary files: RENDER_TMP (default: the system temp dir) holds them and the
# raw output; only the finished MP4 is copied to OUT.
WORK="$(mktemp -d "${RENDER_TMP:-${TMPDIR:-/tmp}}/orvix-film.XXXXXX")"
trap 'rm -rf "$WORK"' EXIT
mkdir -p "$(dirname "$OUT")"
node audio/synth.js assets/score.wav
TMPDIR="$WORK" HYPERFRAMES_SKIP_SKILLS=1 node "$(node -p "require.resolve('hyperframes/package.json').replace(/package.json$/, '')")bin/hyperframes.mjs" render -f 60 -q "$QUALITY" -o "$WORK/film.mp4"
cp "$WORK/film.mp4" "$OUT"
scripts/verify.sh "$OUT"
