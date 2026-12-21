#!/bin/bash
# render scenes (skips ones already finished):  ./render.sh open aerial ...
OUT=$(cd "$(dirname "$0")/.." && pwd)/out; mkdir -p $OUT
for s in "$@"; do
  [ -f $OUT/$s.mp4 ] && { echo "skip $s"; continue; }
  echo "start $s $(date +%T)"
  timeout 7000 node rec.js $s $OUT/$s.mp4 2>&1 | grep -E --line-buffered "done|failed|PAGEERR|Error|/[0-9]+ " | grep -v -E "agent-proxy" | awk 'NR%5==1 || /done|failed|ERR|Error/' 
  echo "end $s $(date +%T)"
done
