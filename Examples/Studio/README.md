# HyperBlur Studio

Ten SwiftUI scenes built with the same public API that ships in HyperBlurMetal. All artwork is local. The forecast, account data, alerts, flight and player are interface examples.

## Run it

Open **Examples/Studio/Studio.xcodeproj** in Xcode 16 or newer, select the **Studio** scheme and choose an iPhone simulator, iPad simulator or My Mac. Press **Run**. For hardware, choose your development team in Signing & Capabilities and use a unique bundle identifier.

Keep the parent package beside the Examples directory. The project resolves the Swift package two directories above the Xcode project. Studio uses iOS 16+ or macOS 13+ for its SwiftUI previews. The library supports iOS 15+ and macOS 12+.

- Use the title menu or arrows to switch examples. On Mac, press the left and right arrow keys.
- Drag the slider to set the blur from 12 to 80 source pixels.
- Choose **Disable blur** to leave all the interface elements in place and compare.
- Tap the artwork to hide or reveal controls. Drag inside a mask scene to reposition it.

## Find your example

| Scene | What it demonstrates | Implementation |
|---|---|---|
| Forecast | Three glass panels over a shared background | One filtered image with three aligned crops |
| Tilt shift | A strip of sharp detail | Move vertically for center, horizontally for slope |
| Now playing | A color field behind album artwork | Blur the cover, keep the inset sharp |
| Spotlight | A clear area surrounded by soft detail | Radial mask with a soft transition |
| Boarding pass | Contrast over textured photography | One translucent clipped panel |
| Story captions | A readable title without blurring the skyline | A vertically graded mask |
| Notifications | Three aligned samples of a changing backdrop | One shared result for all rows |
| Portfolio | Separate panels with consistent color | One blurred background behind three views |
| Wipe | Sharp and filtered portions side by side | Drag the boundary to compare |
| Wallpaper | A full-bleed blurred background | Uniform blur with a crisp clock |

[Processing.swift](Studio/Processing.swift) crops photos, generates masks and calls the package. [Scenes.swift](Studio/Scenes.swift) positions each crop using a common coordinate space. [StudioApp.swift](Studio/StudioApp.swift) handles gestures, cancellation and controls. The still-image API performs CPU transfers. Use the direct Metal texture plans for live video.

The optional Debug launch argument `-export` writes paired 393 × 852 point previews at 3× resolution to a StudioPreviews folder in the app's Documents directory. It renders the bundled artwork without capturing any system chrome. Website previews come from the iPhone 16 Pro simulator.

[Project site](https://rahiche.github.io/HyperBlurMetal/) · [Library and device measurements](https://github.com/Rahiche/HyperBlurMetal)
