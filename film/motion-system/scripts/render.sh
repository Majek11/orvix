#!/usr/bin/env bash
# Renders one video of the motion system.
#   scripts/render.sh <id> [draft|standard|high]     ids: demo, logo-6s, feature-10s, challenge-15s, walkthrough-30s, launch-20s
# 1. synthesises the score (templates/<id>.score.js → assets/audio/<id>.wav)
# 2. renders the composition with HyperFrames at 1920×1080 / 60 fps → out/<id>.mp4
# 3. verifies format and audio (scripts/verify.sh) and sound-to-picture sync (scripts/sync_check.js)
# Large temporary files go to RENDER_TMP (default: the system temp dir).
set -euo pipefail
cd "$(dirname "$0")/.."
ID="${1:?usage: scripts/render.sh <id> [quality]}"
QUALITY="${2:-high}"
COMP="$ID.html"; [ "$ID" = "demo" ] && COMP="index.html"
DURATION=$(node -p "require('./templates/$ID.timing.js').duration")
HF="$(node -p "require.resolve('hyperframes/package.json').replace(/package.json\$/, '')")bin/hyperframes.mjs"
WORK="$(mktemp -d "${RENDER_TMP:-${TMPDIR:-/tmp}}/orvix-motion.XXXXXX")"
trap 'rm -rf "$WORK"' EXIT
mkdir -p out assets/audio
node "templates/$ID.score.js" >/dev/null
# Loudness: every Orvix video plays at the same level (tokens.audio.targetLufs). One linear gain to the
# target, then a transparent look-ahead limiter (latency-compensated, so sync is untouched) keeps the
# brief transients of bells and accents under tokens.audio.peakDbfs.
TARGET=$(node -p "require('./lib/tokens.js').audio.targetLufs"); CEIL=$(node -p "require('./lib/tokens.js').audio.peakDbfs")
EBU=$(ffmpeg -hide_banner -nostats -i "assets/audio/$ID.wav" -af ebur128=peak=true -f null - 2>&1)
I=$(echo "$EBU" | awk '/Integrated loudness/{f=1} f&&/I:/{print $2; exit}'); TP=$(echo "$EBU" | awk '/True peak/{f=1} f&&/Peak:/{print $2; exit}')
GAIN=$(awk "BEGIN{print $TARGET-($I)}")
LIMIT=$(awk "BEGIN{printf \"%.4f\", 10^(($CEIL-0.5)/20)}")
ffmpeg -v error -y -i "assets/audio/$ID.wav" -af "volume=${GAIN}dB,alimiter=limit=${LIMIT}:attack=5:release=60:level=disabled:latency=1" -ar 48000 -c:a pcm_s16le "$WORK/score.wav" && mv "$WORK/score.wav" "assets/audio/$ID.wav"
echo "score: $I LUFS → gain ${GAIN} dB, limiter at $CEIL dBTP (true peak before: $TP dBTP)"
TMPDIR="$WORK" HYPERFRAMES_SKIP_SKILLS=1 node "$HF" render -c "$COMP" -f 60 -q "$QUALITY" -o "$WORK/film.mp4" 2>&1 | grep -E "rendered in|Error|✗" || true
cp "$WORK/film.mp4" "out/$ID.mp4"
scripts/verify.sh "out/$ID.mp4" "$DURATION"
ffmpeg -v error -y -i "out/$ID.mp4" -map 0:a:0 -ac 1 -ar 48000 -f s16le "$WORK/audio.pcm"
node scripts/sync_check.js "$ID" "$WORK/audio.pcm"
ffmpeg -hide_banner -i "out/$ID.mp4" -vf "select='gte(scene,0)',metadata=print:key=lavfi.scene_score:file=$WORK/scene.txt" -an -f null - 2>/dev/null
MAXSCENE=$(grep -o "scene_score=[0-9.]*" "$WORK/scene.txt" | cut -d= -f2 | sort -rn | head -1)
awk "BEGIN{exit !($MAXSCENE < 0.3)}" && echo "PASS  no cuts: highest scene-change score $MAXSCENE (a hard cut scores > 0.3)" || { echo "FAIL  scene-change score $MAXSCENE looks like a cut"; exit 1; }
