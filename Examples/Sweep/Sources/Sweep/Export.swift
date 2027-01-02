import Foundation
import HyperBlurMetal
import ImageIO

/// Write a seamless six-second focus pull to stdout as tightly packed BGRA.
/// This offline export uses the still-image API for clarity. For live preview,
/// see the direct-to-drawable path in the Focus app.
@main struct Sweep {
  enum Failure: Error { case source, pixels }
  static func main() async throws {
    let url = URL(
      fileURLWithPath: CommandLine.arguments.dropFirst().first
        ?? "Examples/Studio/Media/tokyo_neon.jpg")
    guard let ref = CGImageSourceCreateWithURL(url as CFURL, nil),
      let image = CGImageSourceCreateImageAtIndex(ref, 0, nil),
      let context = CGContext(
        data: nil, width: 1280, height: 720, bitsPerComponent: 8, bytesPerRow: 1280 * 4,
        space: CGColorSpace(name: CGColorSpace.sRGB)!,
        bitmapInfo: CGBitmapInfo.byteOrder32Little.rawValue
          | CGImageAlphaInfo.premultipliedFirst.rawValue)
    else { throw Failure.source }
    let scale = max(1280 / CGFloat(image.width), 720 / CGFloat(image.height))
    let w = CGFloat(image.width) * scale
    let h = CGFloat(image.height) * scale
    context.interpolationQuality = .high
    context.draw(image, in: CGRect(x: (1280 - w) * 0.5, y: (720 - h) * 0.5, width: w, height: h))
    guard let photo = context.makeImage() else { throw Failure.source }
    let renderer = try HyperBlur.ImageRenderer()
    for i in 0..<180 {
      let phase = Float(i) * (2 * .pi / 180)
      let effect = HyperBlur.ImageRenderer.Effect.tiltShift(
        center: 0.5 - 0.31 * cos(phase), slope: 0.24 * sin(phase), strength: 40)
      let output = try await renderer.render(photo, effect: effect)
      guard let bytes = output.dataProvider?.data, CFDataGetLength(bytes) == 1280 * 720 * 4 else {
        throw Failure.pixels
      }
      try FileHandle.standardOutput.write(contentsOf: bytes as Data)
    }
  }
}
