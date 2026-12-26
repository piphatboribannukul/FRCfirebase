# vo/join.sh <out> <endframe> file:n file:n …   joins the parts frame-exact and lays the finished sound under them
set -e; o=$1; T=$2; shift 2; i=0; in=(); f=""; c=""
for p in "$@"; do in+=(-i "${p%%:*}"); f="$f[$i:v]trim=end_frame=${p##*:},setpts=PTS-STARTPTS,setsar=1[v$i];"; c="$c[v$i]"; i=$((i+1)); done
ffmpeg -loglevel error -y "${in[@]}" -i vo/mix_raw.wav -filter_complex "$f${c}concat=n=$i:v=1,fps=30,format=yuv420p[v];[$i:a]volume=1.6dB,alimiter=limit=0.82:level=0[a]" -map "[v]" -map "[a]" -c:v libx264 -preset ${P:-medium} -crf 21 -maxrate 10M -bufsize 20M -profile:v high -level 4.0 -g 60 -c:a aac -b:a 192k -movflags +faststart -t $T $o
