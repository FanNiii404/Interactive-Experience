#!/bin/sh
set -eu
mkdir -p reference/frames
for frame in 0 1 2 3 4 6 8 10 12 14 16 18 20 22 24 26 28 30 32 33 34 35 36 37 38 39 40 42 45 48 51 54 57 60 63 66 69 72 75 78 81 84 85 86 87 88 89 90 91 92 93 94 95 96 97 98 99 100 102 104
do
  ffmpeg -loglevel error -y -ss "$frame" -i "$1" -frames:v 1 -q:v 2 "reference/frames/$(printf '%03d' "$frame").jpg"
done
