#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
out="../../docs/assets/compare"
mkdir -p "$out"
frames="$(mktemp -d)"
trap 'rm -rf "$frames"' EXIT
swift run -c release Compare "$frames"
for file in "$frames"/*.ppm; do
  name="$(basename "$file" .ppm)"
  cwebp -quiet -lossless -m 4 "$file" -o "$out/$name.webp"
  cwebp -quiet -lossless -m 4 -resize 960 540 "$file" -o "$out/$name-preview.webp"
done

swift run -c release Compare --motion |
  ffmpeg -hide_banner -loglevel error -f rawvideo -pixel_format bgra -video_size 1920x1080 \
    -framerate 60 -i - -vf 'scale=1152:648:flags=lanczos,tile=2x1' -an -c:v libx264 \
    -preset fast -crf 16 -g 12 -pix_fmt yuv420p -movflags +faststart -y "$out/focus.mp4"
ffmpeg -hide_banner -loglevel error -i "$out/focus.mp4" -frames:v 1 \
  -q:v 2 -y "$out/focus.jpg"
