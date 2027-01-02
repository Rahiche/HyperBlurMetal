# Selective Focus

Render a moving photograph through a focus band or a circular mask directly into a Metal drawable. Open **SelectiveFocus.xcodeproj**, choose **Selective Focus iOS** or **Selective Focus** for Mac, and run. On iPhone, use landscape for the widest preview. Select a signing team to run on hardware.

1. Move between **Auto band**, **Manual band** and **Iris mask**. In manual mode, drag up or down to set focus and left or right to tilt the band.
2. Compare a photo, a hard edge and repeating lines. Pause on a difficult detail.
3. Change the source width and number of wide blur levels. Compare **HyperBlur** with **MPS pyramid** and **Full MPS**. Split, Box and Dense isolate implementation choices.

Use [Track.swift](App/Track.swift) for the render loop and [Glass.metal](App/Glass.metal) for the mask. The app uses additional benchmark-only strategies. For application code, use the [public variable plan](../../README.md#variable-focus). The frame counter relies on presented drawable timestamps on hardware. The simulator displays **Sim**.

[Recorded iPhone comparison](https://github.com/Rahiche/hyperblur/tree/main/native/HyperBlurMetal/Bench)
