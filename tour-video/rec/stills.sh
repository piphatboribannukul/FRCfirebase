#!/bin/bash
# preview stills for every scene
OUT=${1:-/home/claude/work/st2}; mkdir -p $OUT
run() { timeout 1200 node rec.js $1 $OUT --stills $2 2>&1 | grep -E "PAGEERR|CONSOLE|Error" | head -5; echo "== $1 done"; }
run open 150
run aerial 60,300
run arrive 60,200,330
run reg 40,250
run award 60,300
run corridor 60,300,600
run partner 60,300,600
run pcrane 60,190
run north 60,300,500
run workshop 60,250,400
run aud 60,250,450
run map 60,250
run end 60,250
