// swift-tools-version: 5.9
import PackageDescription

// Offline capture tool. The Xcode application continues to use its asset catalog.
let package = Package(
  name: "Compare", platforms: [.macOS(.v12)],
  dependencies: [.package(name: "HyperBlurMetal", path: "../..")],
  targets: [
    .executableTarget(
      name: "Compare", dependencies: [.product(name: "HyperBlurMetal", package: "HyperBlurMetal")],
      path: ".",
      exclude: [
        "App/GameLoop.plist", "App/Refresh.plist", "App/Renderer.swift", "App/GlassHarbor.swift",
        "App/Instruments.swift", "App/Measure.swift", "SelectiveFocus.xcodeproj",
        "README.md", "export.sh", "Artwork.xcassets",
      ],
      sources: ["App/Field.swift", "App/Track.swift", "Export/main.swift"],
      resources: [.copy("App/Glass.metal")])
  ])
