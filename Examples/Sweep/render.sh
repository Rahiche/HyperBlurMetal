#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/../.."
command -v ffmpeg >/dev/null || { echo "Install FFmpeg before exporting." >&2; exit 1; }
swift run --package-path Examples/Sweep -c release Sweep "${1:-Examples/Studio/Media/tokyo_neon.jpg}" |
  ffmpeg -hide_banner -loglevel error -f rawvideo -framerate 30 -pixel_format bgra -video_size 1280x720 -i - \
    -an -c:v libx264 -crf 18 -pix_fmt yuv420p -movflags +faststart -n "${2:-sweep.mp4}"
