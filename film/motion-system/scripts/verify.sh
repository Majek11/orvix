#!/usr/bin/env bash
# Verifies a render: duration, 1920×1080, 60 fps, exact frame count, H.264, AAC stereo, audible audio
# within the loudness target (tokens.audio.targetLufs ± toleranceLu), true peak below -1 dBTP.
#   scripts/verify.sh <film.mp4> <expected seconds>
set -euo pipefail
F="$1"; EXP="$2"; fail=0
cd "$(dirname "$0")/.." 2>/dev/null || true
probe() { ffprobe -v error -select_streams "$1" -show_entries "$2" -of default=nw=1:nk=1 "$F"; }
dur=$(ffprobe -v error -show_entries format=duration -of default=nw=1:nk=1 "$F")
size="$(probe v:0 stream=width)x$(probe v:0 stream=height)"; fps=$(probe v:0 stream=r_frame_rate); vcodec=$(probe v:0 stream=codec_name)
frames=$(ffprobe -v error -count_frames -select_streams v:0 -show_entries stream=nb_read_frames -of default=nw=1:nk=1 "$F")
acodec=$(probe a:0 stream=codec_name || true); ach=$(probe a:0 stream=channels || true)
ebu=$(ffmpeg -hide_banner -nostats -i "$F" -map 0:a:0 -af ebur128=peak=true -f null - 2>&1)
loud=$(echo "$ebu" | awk '/Integrated loudness/{f=1} f&&/I:/{print $2; exit}')
tpk=$(echo "$ebu" | awk '/True peak/{f=1} f&&/Peak:/{print $2; exit}')
target=$(node -p "require('./lib/tokens.js').audio.targetLufs"); tol=$(node -p "require('./lib/tokens.js').audio.toleranceLu")
want=$(awk "BEGIN{printf \"%d\", $EXP*60+0.5}")
check() { if eval "$2"; then echo "PASS  $1"; else echo "FAIL  $1"; fail=1; fi; }
echo "file: $F"
check "duration $EXP s (got $dur)" "awk 'BEGIN{exit !($dur>=$EXP-0.01 && $dur<=$EXP+0.01)}'"
check "1920x1080 ($size)" "[ '$size' = '1920x1080' ]"
check "60 fps ($fps)" "[ '$fps' = '60/1' ]"
check "$want frames ($frames)" "[ '$frames' = '$want' ]"
check "H.264 ($vcodec)" "[ '$vcodec' = 'h264' ]"
check "AAC stereo ($acodec, $ach ch)" "[ '$acodec' = 'aac' ] && [ '$ach' = '2' ]"
check "audible, loudness $loud LUFS (target $target ± $tol)" "awk 'BEGIN{exit !($loud >= $target-$tol && $loud <= $target+$tol)}'"
check "true peak $tpk dBTP (< -1.0)" "awk 'BEGIN{exit !($tpk < -1.0)}'"
exit $fail
