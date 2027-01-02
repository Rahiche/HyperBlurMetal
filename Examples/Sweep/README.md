# Sweep

[Play the rendered clip](../../docs/assets/sweep.mp4) · [Swift implementation](Sources/Sweep/Export.swift)

Render a six-second focus pull across a 1280 × 720 image on an Apple silicon Mac. The Swift executable emits 180 BGRA frames. FFmpeg encodes the frames as silent H.264 video at 30 frames per second.

Run these commands in the repository root. The first uses the included Tokyo photograph. The second accepts your own image. Pick a fresh output filename.

```sh
bash Examples/Sweep/render.sh
bash Examples/Sweep/render.sh /path/to/landscape.jpg landscape-focus.mp4
```

FFmpeg with libx264 is required only for this export script. The Swift library has no external dependencies. This is an offline render, so the playback rate says nothing about GPU performance.
