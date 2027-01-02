# Selective Focus

Render a moving photograph through a focus band or a circular mask directly into a Metal drawable. Open **SelectiveFocus.xcodeproj**, choose **Selective Focus iOS** or **Selective Focus** for Mac, and run. On iPhone, use landscape for the widest preview. Select a signing team to run on hardware.

1. Move between **Auto band**, **Manual band** and **Iris mask**. In manual mode, drag up or down to set focus and left or right to tilt the band.
2. Compare a photo, a hard edge and repeating lines. Pause on a difficult detail.
3. Change the source width and number of wide blur levels. Compare **HyperBlur** with **MPS pyramid** and **Full MPS**. Split, Box and Dense isolate implementation choices.

Use [Track.swift](App/Track.swift) for the render loop and [Glass.metal](App/Glass.metal) for the mask. The app uses additional benchmark-only strategies. For application code, use the [public variable plan](../../README.md#variable-focus). The frame counter relies on presented drawable timestamps on hardware. The simulator displays **Sim**.

[Recorded iPhone comparison](https://github.com/Rahiche/hyperblur/tree/main/native/HyperBlurMetal/Bench)

## Website comparisons

[Compare four stills](https://rahiche.github.io/HyperBlurMetal/#compare) · [Scrub a focus pull](https://rahiche.github.io/HyperBlurMetal/#story) · [Inspect iPhone timings](https://rahiche.github.io/HyperBlurMetal/#performance)

Both sides use the same input, mask, six wide blur strengths (12–60 source pixels) and final compositor from [Track.swift](App/Track.swift). HyperBlur uses the fused method from the public variable plan. The optimized MPS path builds a four-level Gaussian pyramid. It applies variance-adjusted Gaussian blurs to the eighth-size texture, compensates for mip positions and uses the quarter- and eighth-size images for the narrow levels.

### Image quality

[The exporter](Export/main.swift) rendered each 3840 × 2160 pair on an Apple M3. It uses the same scenes and poses as the six-level confirmation run. For the website it evaluates the [direct Gaussian reference](App/Glass.metal) at **every pixel**. This uses each pixel’s requested sigma, clamped borders and a radius of 3.75 sigma rounded up. The iPhone quality logs sampled 2,048 locations per pose, so those numbers can differ.

| Scene | Pose | HyperBlur mean error | MPS Pyramid mean error |
|---|---:|---:|---:|
| Alpine tilt shift | 4 | 0.400880 | 0.472174 |
| Tokyo iris | 1 | 0.454306 | 0.548299 |
| Pattern | 7 | 0.959845 | 2.096965 |
| Hard edge | 8 | 0.033640 | 0.026799 |

Error is the mean absolute difference in RGB code values (0–255) over the full image. The grayscale views multiply each pixel’s mean absolute error by 32, round and clip to white. Zoom and pan leave the whole-frame metrics unchanged. The 1× previews are downscaled, and narrow screens show a center crop that can be panned. The 4× and 12× views use lossless WebP files at native resolution. Small numerical differences can be invisible in normal viewing.

### Motion and timing

The divider reveals two halves of a single synchronized video. Each method renders at 1920 × 1080. FFmpeg scales each half to 1152 × 648 and encodes the pair together at 30 fps. Use the lossless stills for pixel comparisons.

[The confirmation run](https://github.com/Rahiche/hyperblur/tree/main/native/HyperBlurMetal/Bench) measured blur and compositing on an iPhone 16 Pro. The charts use the [recorded GPU times](https://github.com/Rahiche/hyperblur/blob/main/native/HyperBlurMetal/Bench/Results/confirm-times.csv) in milliseconds for 240 matched photo frames per configuration, excluding warmups. The site computes medians, nearest-rank 95th percentiles and percentage savings from the samples. These are workload measurements. They do not measure the displayed still, browser speed, battery use or frame rate. The synthetic edge and pattern cases have no timing claims.

### Rebuild the captures

From this folder on an Apple silicon Mac with Xcode, the WebP command-line tools and FFmpeg with libx264, run the following command. It replaces the comparison media in the website directory. Computing the reference can take several minutes.

~~~sh
./export.sh
~~~

The tool prints both full-frame mean errors per scene. When changing a shader, scene or pose, update the matching values in this table and in the website comparison presets. Regenerate the timing data separately if the measured implementations change.

For local testing, serve the repository’s docs directory over HTTP with byte-range support so the movie can seek.
