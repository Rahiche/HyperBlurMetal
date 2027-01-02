// swift-tools-version: 5.9
import PackageDescription

let package = Package(
  name: "Sweep", platforms: [.macOS(.v12)],
  dependencies: [.package(name: "HyperBlurMetal", path: "../..")],
  targets: [.executableTarget(name: "Sweep", dependencies: [
    .product(name: "HyperBlurMetal", package: "HyperBlurMetal")
  ])]
)
