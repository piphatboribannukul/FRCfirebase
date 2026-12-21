#!/bin/bash
# Join the rendered scenes (same size/fps/encoder → stream copy) and lay the score under them.
#   ./assemble.sh out/Stakeholder_Day_Tour.mp4
set -e
cd "$(dirname "$0")"
FINAL=${1:-out/Stakeholder_Day_Tour.mp4}
LIST=out/concat.txt; : > $LIST
for s in $(node -e "console.log(require('./rec/scenes.json').map(s=>s[0]).join(' '))"); do echo "file '$PWD/out/$s.mp4'" >> $LIST; done
ffmpeg -y -loglevel error -f concat -safe 0 -i $LIST -c copy out/video_only.mp4
D=$(ffprobe -v error -show_entries format=duration -of csv=p=0 out/video_only.mp4)
[ -f out/score.wav ] || node music/score.js out/score.wav
ffmpeg -y -loglevel error -i out/video_only.mp4 -i out/score.wav \
  -filter_complex "[1:a]atrim=0:$D,loudnorm=I=-16:TP=-1.5:LRA=9,afade=t=out:st=$(echo "$D-2.5" | bc):d=2.5[a]" \
  -map 0:v -map "[a]" -c:v copy -c:a aac -b:a 256k -ar 48000 -movflags +faststart -shortest "$FINAL.tmp.mp4"
mv "$FINAL.tmp.mp4" "$FINAL"
echo "wrote $FINAL ($D s)"
