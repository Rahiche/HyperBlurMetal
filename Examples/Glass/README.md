# Glass Harbor

Drag two bubbles together, pause the film, then switch between Apple MPS and HyperBlur. Both filters see the same source pixels. The glass shader bends the sharp image at the rim and samples one shared blurred image for the frost, even with 100 bubbles.

[Watch on iPhone 16 Pro](https://cdn.jsdelivr.net/gh/Rahiche/HyperBlurMetal@4fe99a6/Examples/Glass/Preview/GlassHarbor-iPhone.mp4) · [Watch on Mac M3](https://cdn.jsdelivr.net/gh/Rahiche/HyperBlurMetal@4fe99a6/Examples/Glass/Preview/GlassHarbor-Mac.mp4)

The Watch links stream the GitHub files through jsDelivr. Download directly from GitHub for [iPhone](https://raw.githubusercontent.com/Rahiche/HyperBlurMetal/main/Examples/Glass/Preview/GlassHarbor-iPhone.mp4) or [Mac](https://raw.githubusercontent.com/Rahiche/HyperBlurMetal/main/Examples/Glass/Preview/GlassHarbor-Mac.mp4).

## Run the example

Clone the repository's main branch. The Xcode project uses the local Swift package two directories above it. The example, artwork and movies are outside the library target.

```sh
git clone https://github.com/Rahiche/HyperBlurMetal.git
cd HyperBlurMetal/Examples/Glass
open GlassHarbor.xcodeproj
```

- **iPhone or iPad** — Select **Glass Harbor iOS** and your device. Under Signing & Capabilities, choose your team and a unique bundle identifier. Run on iOS 15 or newer.
- **Mac** — Select **Glass Harbor** and My Mac. Run on Apple silicon with macOS 13 or newer.
- Use a recent Xcode with Swift 5.9 or later. The app needs an Apple family 4 or newer Metal GPU and enough memory for 4K video decoding and several full-size textures. The simulator supports visual testing only. For timing, use a Release build on hardware with Metal validation and frame capture disabled.

## Try it

Tap or click an empty spot to add a bubble and drag to move it. At the 100-bubble limit the new one replaces the last one. Tap the count for presets from 12 to 100. The strength control cycles through 16, 32 and 64 source pixels. Pause to inspect the same frame with either filter.

**Open video** loads a local movie with AVFoundation. Use a short, unprotected SDR clip, ideally H.264 or HEVC up to 4K. Playback is silent and center-cropped. The app converts the first video track to BGRA8 and loops it. Relaunch to return to the bundled film.

## Read the numbers

- **Blur GPU** shows the median of up to 30 recent completed blur commands for the selected filter. **Last blur** holds the reading while paused. The timer is `gpuEndTime - gpuStartTime` on a dedicated Metal command buffer. It excludes decoding, copying the source, rendering the glass and controls, encoding the movie and presentation.
- **Render** counts completed composite commands per second over a rolling one-second window. The renderer targets 60 fps. The bundled film supplies 30 new frames per second. The bubbles can move between video frames using the existing blurred texture. Actual screen refresh and encoded movie cadence can differ.
- **Source** gives the decoded texture dimensions. Both filters read and write private full-size `.bgra8Unorm` textures with clamped edges. MPS sigma and HyperBlur strength use the same numeric value. HyperBlur approximates the softness of a Gaussian. The two images can differ.
- **Compare A/B** holds each decoded frame across two draws and alternates which filter goes first. It discards six warmup pairs, then calculates each median over 60 matched pairs. The percentage is `100 × (1 − HyperBlur / MPS)` using unrounded medians. **Last A/B** shows HyperBlur first and MPS second. Changing strength or source clears it. Each ordinary video frame pays for one filter, independent of the bubble count.

## Recorded runs

The clips use the original 3840×2160 harbor loop at strength 32. They show a scripted switch from MPS to HyperBlur, a comparison with 24 bubbles, a drag and an increase to 100. The recorder copies the actual 1600×900 Metal presentation with its live controls. The linked videos are silent 720p H.264 exports. The controls and GPU readings come from the running app.

| Device and take | HyperBlur | Apple MPS | Less blur GPU time |
|---|---:|---:|---:|
| iPhone 16 Pro · iOS 18.3 · [first run](Measurements/iPhone-run1.csv) | 2.27 ms | 3.58 ms | 36.5% |
| iPhone 16 Pro · iOS 18.3 · [README recording](Measurements/iPhone-run2.csv) | 2.04 ms | 3.57 ms | 42.9% |
| Mac · Apple M3 · macOS 26.3 · README recording | 1.42 ms | 1.61 ms | 12.3% |

Both phone runs completed the 60-pair comparison on physical hardware in Firebase Test Lab. The first job reached its timeout while exporting video. Its CSV was complete. The second job exported the finished recording. In that run, the 95th percentile was 2.86 ms for HyperBlur and 4.21 ms for MPS (nearest rank).

The figures are blur-only medians during recording. Video decode, compositing and capture can compete for GPU resources. These runs describe these devices under this load. They do not predict a frame-rate increase. See the [separate lab measurements](../../README.md#performance-scope) for the standalone M3 filter test.

## Reproduce and inspect

Use the same clip, strength and bubble count, let playback settle, then tap **Compare A/B** several times. Test your own scene under similar thermal conditions. On macOS, set the `GLASS_RECORD` environment variable in the Run scheme to a new absolute MP4 file path for a scripted take. The app quits when recording finishes. Remove that variable to resume interactive use.

For the phone recording we used an opt-in [Firebase Test Lab Game Loop](https://firebase.google.com/docs/test-lab/ios/run-game-loop-test) build. It defines `HARBOR_GAME_LOOP` for the iOS app and registers `firebase-game-loop` as a URL scheme. Only that build responds to the test launch URL and writes a silent capture and CSV under `Documents/GameLoopResults`. An ordinary build needs no cloud service.

To check the measurement order, stale sample rejection, drag behavior and 100-bubble tile lists, run from this folder on a Mac.

```sh
work=$(mktemp -d)
xcrun swiftc App/Measure.swift App/Field.swift Checks/GlassChecks.swift -o "$work/check"
"$work/check"
```

The film, artwork and demo recordings were made for this project and are included under its [MIT license](../../LICENSE).
