# HyperBlurMetal

Real-time variable blur for iOS and macOS. Move a sharp band across video, control focus with a grayscale mask or reuse one blurred texture behind multiple panels.

[**Try the demos**](https://rahiche.github.io/HyperBlurMetal/) · [Download Studio for Xcode](https://github.com/Rahiche/HyperBlurMetal/releases/download/0.2.0/HyperBlurStudio.zip) · [Install](#installation) · [Measurements](#performance-scope)

[![HyperBlur and optimized MPS Pyramid rendering the same tilt-shift scene](docs/assets/compare/cover.jpg)](https://rahiche.github.io/HyperBlurMetal/)

## Pick a starting point

| You have | Use | Open in Xcode |
|---|---|---|
| A photo or generated artwork | `HyperBlur.ImageRenderer` with a `CGImage` | [Studio](Examples/Studio) · ten SwiftUI examples |
| A live BGRA texture | `HyperBlur.Plan` with reusable scratch textures | [Glass Harbor](Examples/Glass) · video, up to 100 glass shapes and an MPS comparison |
| A focus line or a depth mask | `HyperBlur.VariablePlan` with a render pass | [Selective Focus](Examples/Focus) · interactive tilt-shift and iris masks |
| Frames to export | Render a sequence of images | [Sweep](Examples/Sweep) · a six-second [focus pull](docs/assets/sweep.mp4) |

The package has no external dependencies. It targets wide blur, with strengths from 12 to 80 source pixels. Use SwiftUI materials for system backdrops and vibrancy. Use the Metal plans when pixels are already on the GPU. Check strong edges, high-contrast text and moving detail against your own quality target.

## Installation

In Xcode, choose **File → Add Package Dependencies**, enter [https://github.com/Rahiche/HyperBlurMetal](https://github.com/Rahiche/HyperBlurMetal), select **Exact Version** `0.2.0` and add the **HyperBlurMetal** product to your target.

For a Swift package, add this entry to `dependencies`.

```swift
.package(url: "https://github.com/Rahiche/HyperBlurMetal.git", exact: "0.2.0")
```

Add this product to your target's dependencies.

```swift
.product(name: "HyperBlurMetal", package: "HyperBlurMetal")
```

## Blur a still image

Make one renderer, then call it from an asynchronous context. This example expects an upright `CGImage`.

```swift
import CoreGraphics
import HyperBlurMetal

func softBackground(_ photo: CGImage) async throws -> CGImage {
    let renderer = try HyperBlur.ImageRenderer()
    return try await renderer.render(photo, effect: .blur(32))
}
```

For a focus band or an opaque grayscale mask, reuse the renderer and change the effect.

```swift
let band = try await renderer.render(photo,
    effect: .tiltShift(center: 0.5, slope: 0.12, strength: 48))
let selective = try await renderer.render(photo,
    effect: .masked(maskImage, strength: 48))
```

Black keeps the source sharp. White selects the full blur. The mask stretches over the image and uses the red channel. The image API converts input to premultiplied 8-bit sRGB and returns the same pixel dimensions. Normalize orientation first. Use `Image(decorative: result, scale: 1)` in SwiftUI or `UIImage(cgImage: result)` in UIKit.

The renderer serializes work on an actor, uploads the image and reads it back. It keeps one plan for the last size, strength and mode. Call `await renderer.clearCache()` to release the retained plan. Preview at a smaller resolution when handling large photos. For display-rate animation, encode into a command buffer directly.

## Use in an iOS renderer

This example takes two textures from the renderer. Create the filter and plan during setup. Encode once per frame after ending any previous encoder on the command buffer.

```swift
import HyperBlurMetal
import Metal

final class FrameBlur {
    private let plan: HyperBlur.Plan

    init(device: MTLDevice, width: Int, height: Int) throws {
        let filter = try HyperBlur(device: device)
        plan = try filter.plan(width: width, height: height, strength: 32)
    }

    func encode(into command: MTLCommandBuffer,
                source: MTLTexture, destination: MTLTexture) throws {
        try plan.encode(command, from: source, to: destination)
    }
}
```

The caller can sample `destination` in the next pass, then commit and present as usual. The plan owns its scratch textures and retains the filter. For multiple sizes or strengths, keep a single `HyperBlur` per device and build the plans you need. Reuse a plan on a serial command queue. Use separate plans for work that can overlap across queues.

Xcode compiles the shader into the package resource bundle. Command-line SwiftPM can instead copy the source into that bundle, in which case the library compiles it at initialization. No application shader files or build scripts are required.

### Requirements

- Swift tools 5.9 or later, iOS 15+ or macOS 12+, Metal GPU supporting `.apple4` or newer. The simulator has a separate dispatch path for correctness tests.
- Source and destination must be distinct, non-overlapping, single-sample 2D `.bgra8Unorm` textures of the plan's dimensions, on the same device as the command buffer. Dimensions are 1–16,384 pixels per axis, subject to device limits and allocation capacity. Use base mip level zero.
- Set `.shaderRead` on the input and `.shaderWrite` on the output. Add `.shaderRead` to the output if sampling it later. Use ordinary GPU-backed textures with framebuffer-only mode disabled. For a framebuffer-only drawable, render the blurred texture into the drawable in a subsequent pass.
- Use opaque or premultiplied SDR color. The filter processes stored channel values and clamps to the original border. It performs no color conversion. Convert YUV camera surfaces to BGRA before encoding.
- Strength is a finite value from **12 through 80 in source pixels**. It approximates sigma. A 10–90% step transition is about 2.56 times the strength. Output can differ from a Gaussian in highlight shape, fine moving detail and gradients. Check your content, particularly when animating strength.

## Variable focus

Create a filter once per device and a plan once per size and set of strengths. Use the same serial queue for successive frames. The plan owns the scratch textures. For overlapping work on different queues, use one plan per queue.

```swift
import HyperBlurMetal
import Metal

final class SelectiveFocus {
    let plan: HyperBlur.VariablePlan

    init(device: MTLDevice, width: Int, height: Int) throws {
        let filter = try HyperBlur(device: device)
        plan = try filter.variablePlan(
            width: width, height: height,
            strengths: [12, 16.56, 22.84, 31.52, 43.49, 60])
    }

    func render(_ command: MTLCommandBuffer, source: MTLTexture,
                mask: MTLTexture, pass: MTLRenderPassDescriptor) throws {
        try plan.encode(command, from: source, mask: .texture(mask), into: pass)
    }
}
```

For a texture destination, use `try plan.encode(command, from: source, mask: .texture(mask), to: output)`. Set `.renderTarget` on the output and include `.shaderRead` if the next pass samples it.

For tilt-shift, pass `.band(center: 0.5, slope: 0.12)` instead of a texture. The focus line follows y = center + slope × (x − 0.5) in normalized upper-left coordinates. Vertical distances through 0.062 of the image height are sharp, then a smoothstep reaches maximum strength at 0.44. Processing skips grid samples that cannot affect this band. Arbitrary masks skip unnecessary lookups during reconstruction while keeping the precomputed fields available for any mask value.

* Supply 1–9 strictly increasing strengths within 12–80 source pixels. The last is the maximum approximate sigma. The default is 12, √720 and 60. A black mask pixel is sharp. White requests the strongest blur. Red-channel values between 0 and 1 vary sigma linearly. The mask is sampled bilinearly at normalized coordinates so it may have a different size. Prefer a 2D R8Unorm mask.
* Input is a single-sample shader-readable BGRA8Unorm 2D texture. Use premultiplied or opaque SDR pixels. The filter processes stored values. Convert other formats before filtering. This approximates selective softness. Foreground occlusion and lens bokeh need additional processing.
* Supply a fresh render pass with one distinct single-sample BGRA8Unorm color attachment, no depth or stencil, and a store action of store. The destination can be a framebuffer-only drawable. Avoid aliasing any inputs through texture views. End the previous encoder first. The plan encodes compute work and its own full-screen draw, leaving commit and presentation to the caller. Destination dimensions can differ and the image stretches to fill the viewport.
* The fixed reduction and interpolation are approximate. Check sharp mask boundaries, fine patterns, highlights and transitions on target content. Narrow values interpolate from the original via two compact fields targeting 2.3 and 5 pixels. Values between sampled strengths mix the adjacent estimates by variance. Smoothness improves with more levels. `scratchBytes` returns the plan’s allocated scratch texture footprint.

## Performance scope

The [variable blur comparison](https://rahiche.github.io/HyperBlurMetal/#performance) covers four workloads on an iPhone 16 Pro. For 4K tilt shift with six wide blur levels, HyperBlur took **2.985 ms** and optimized MPS Pyramid took **3.466 ms** at the median over 240 paired frames. These GPU times include blur and composition. [Comparison method and quality checks](Examples/Focus#website-comparisons) · [Raw timing data](https://github.com/Rahiche/hyperblur/tree/main/native/HyperBlurMetal/Bench)

### Uniform blur

On an iPhone 16 Pro, the uniform filter took **2.153 ms** versus **3.287 ms** for Apple MPS in the 4096 × 1744 *Sintel* video demo at strength 32. These are median blur-only GPU durations over 60 matched frames. See the [recordings, inputs and raw timings](Examples/Glass#recorded-runs).

A release-mode Swift package test on Apple M3 used two synthetic BGRA8 textures, 12 warmup pairs and 120 measured pairs at strength 32.

| Size | HyperBlur median / p95 | MPS median / p95 |
|---|---:|---:|
| 1920 × 1080 | 0.386 / 0.436 ms | 0.622 / 0.696 ms |
| 3840 × 2160 | 0.956 / 1.098 ms | 1.223 / 1.353 ms |

[Timing log](Examples/Studio/M3.txt) · [Test method](Tests/HyperBlurMetalTests/DeviceComparisonTests.swift)

These measurements exclude CPU uploads, readback, compositing and display. They describe individual runs. The filters approximate the same width and may differ visually. Run the checks below on your target device.

### Earlier M3 results

The table shows median **GPU milliseconds** for the production filter in the original lab on one 10-core Apple M3 with 8 GB of memory running macOS 26.3. A separate comparison checked the Swift package against the original implementation on the same Mac. All 28 tested outputs were byte-identical.

| Output | Strength | HyperBlur | MPS Gaussian | GPU Core Image Gaussian |
|---|---:|---:|---:|---:|
| 1920×1080 | 16 | 0.274 | 0.360 | 0.807 |
| 1920×1080 | 32 | 0.246 | 0.341 | 0.825 |
| 1920×1080 | 64 | 0.277 | 0.385 | 1.049 |
| 3840×2160 | 16 | 0.983 | 1.225 | 2.811 |
| 3840×2160 | 32 | 0.886 | 1.123 | 2.834 |
| 3840×2160 | 64 | 0.845 | 1.056 | 2.902 |

Each case pooled 720 warmed, interleaved samples per method across six launches. The lab matched 10–90% edge widths, used full-size private BGRA8 textures with clamped borders, varied source content and disabled Core Image intermediate caching. The timer covered GPU work through the output write. Setup, upload, CPU time, display and readback were excluded.

Blur alone used 19.8–28.2% less median GPU time than MPS and 65.0–73.6% less than Core Image. Adding a GPU pan and a full-resolution wipe narrowed the MPS savings to 8.0–20.7%. At 4K and strength 32, that combined workload took 2.316 ms vs 2.551 ms. App frame rate also depends on other GPU and CPU work. Performance varies with device, load and scheduling.

## Check your device

Open `Package.swift` in Xcode. The correctness suite checks moving edges, bright borders, odd sizes, premultiplied alpha, moving high-frequency stripes and invalid inputs. The optional timing test runs on hardware only.

1. Select the HyperBlurMetal scheme and a connected physical iPhone or iPad as the run destination. Configure local test signing if requested.
2. Under **Edit Scheme → Test**, choose **Release**. Set the enabled environment variable `HYPERBLUR_BENCHMARK` to `1` for Test, using the test plan's configuration if the scheme uses a test plan. Disable GPU capture and Metal API validation for timing.
3. Run **Product → Test**. In the test log, find `DeviceComparisonTests.testMPSComparison`. Record the device and OS, repeat on a cool device and compare both median and p95. There is no speed threshold.
4. Profile your own source format and presentation pipeline before adopting the filter. The included comparison uses two synthetic BGRA8 inputs at 1080p and 4K, strength 32 and clamped edges. It rotates the order of HyperBlur and MPS, discards 12 warmups and records 120 command buffers per method per size. It uses the same nominal strength for both. Check effective edge width on your device if visual differences matter.

On an Apple silicon Mac, the equivalent commands are

```sh
swift test -c release
HYPERBLUR_BENCHMARK=1 swift test -c release --filter DeviceComparisonTests
```

## License

[MIT](LICENSE) for the code. [Separate film credits and licenses](Examples/Glass/Media/FilmCredits.md) apply to the example media.
