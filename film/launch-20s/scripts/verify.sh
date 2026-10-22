#!/usr/bin/env bash
# Verifies a rendered film: duration, resolution, frame rate, frame count, codecs, audible audio.
set -euo pipefail
F="$1"; fail=0
probe() { ffprobe -v error -select_streams "$1" -show_entries "$2" -of default=nw=1:nk=1 "$F"; }
dur=$(ffprobe -v error -show_entries format=duration -of default=nw=1:nk=1 "$F")
vcodec=$(probe v:0 stream=codec_name); size="$(probe v:0 stream=width)x$(probe v:0 stream=height)"
fps=$(probe v:0 stream=r_frame_rate); frames=$(ffprobe -v error -count_frames -select_streams v:0 -show_entries stream=nb_read_frames -of default=nw=1:nk=1 "$F")
vdur=$(probe v:0 stream=duration); acodec=$(probe a:0 stream=codec_name || true); ach=$(probe a:0 stream=channels || true); arate=$(probe a:0 stream=sample_rate || true)
loud=$(ffmpeg -hide_banner -nostats -i "$F" -map 0:a:0 -af ebur128=peak=true -f null - 2>&1 | awk '/Integrated loudness/{f=1} f&&/I:/{print $2; exit}')
tpk=$(ffmpeg -hide_banner -nostats -i "$F" -map 0:a:0 -af ebur128=peak=true -f null - 2>&1 | awk '/True peak/{f=1} f&&/Peak:/{print $2; exit}')
check() { if eval "$2"; then echo "PASS  $1"; else echo "FAIL  $1"; fail=1; fi; }
echo "file: $F"
check "duration 20.000 s (container $dur, video $vdur)" "awk 'BEGIN{exit !($dur>=19.99 && $dur<=20.01)}'"
check "resolution 1920x1080 ($size)" "[ '$size' = '1920x1080' ]"
check "frame rate 60 fps ($fps)" "[ '$fps' = '60/1' ]"
check "1200 frames ($frames)" "[ '$frames' = '1200' ]"
check "video codec H.264 ($vcodec)" "[ '$vcodec' = 'h264' ]"
check "audio codec AAC, stereo ($acodec, $ach ch, $arate Hz)" "[ '$acodec' = 'aac' ] && [ '$ach' = '2' ]"
check "audio is audible (integrated $loud LUFS, true peak $tpk dBTP)" "awk 'BEGIN{exit !($loud > -30)}'"
exit $fail
