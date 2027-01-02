import CoreGraphics
import HyperBlurMetal
import Metal
import XCTest

final class ImageTests: XCTestCase {
  private func fixture(_ w: Int = 215, _ h: Int = 137, mask: Bool = false) throws -> CGImage {
    let ctx = try XCTUnwrap(
      CGContext(
        data: nil, width: w, height: h, bitsPerComponent: 8,
        bytesPerRow: w * 4, space: CGColorSpace(name: CGColorSpace.sRGB)!,
        bitmapInfo: CGBitmapInfo.byteOrder32Little.rawValue
          | CGImageAlphaInfo.premultipliedFirst.rawValue))
    let bytes = ctx.data!.assumingMemoryBound(to: UInt32.self)
    for y in 0..<h {
      for x in 0..<w {
        let color: UInt32 = y < h / 2 ? 0xffff_0000 : 0xff00_00ff
        bytes[y * w + x] =
          mask ? (y < h / 2 ? 0xff00_0000 : 0xffff_ffff) : (x % 2 == 0 ? color : 0xff00_0000)
      }
    }
    return try XCTUnwrap(ctx.makeImage())
  }

  private func values(_ image: CGImage) -> [UInt8] {
    let data = image.dataProvider!.data!
    return Array(UnsafeBufferPointer(start: CFDataGetBytePtr(data), count: CFDataGetLength(data)))
  }

  func testMaskOrientationAndChannels() async throws {
    let renderer = try HyperBlur.ImageRenderer()
    let input = try fixture()
    let result = try await renderer.render(
      input, effect: .masked(fixture(11, 9, mask: true), strength: 32))
    let data = values(result)
    let red = 20 * result.bytesPerRow + 100 * 4
    let blue = 119 * result.bytesPerRow + 100 * 4
    XCTAssertEqual(data[red + 2], 255)
    XCTAssertEqual(data[red + 6], 0)
    XCTAssertLessThan(data[red], 2)
    XCTAssertTrue((80...180).contains(data[blue]))
    XCTAssertLessThan(abs(Int(data[blue]) - Int(data[blue + 4])), 5)
    XCTAssertEqual(data[blue + 3], 255)
  }

  func testPlanChangesAndReuse() async throws {
    let renderer = try HyperBlur.ImageRenderer()
    let src = try fixture()
    let first = try await renderer.render(src, effect: .blur(32))
    let second = try await renderer.render(src, effect: .blur(32))
    XCTAssertEqual(values(first), values(second))
    XCTAssertNotEqual(values(src), values(second))
    for s: Float in [12, 18, 24, 25, 80] {
      let frame = try await renderer.render(
        fixture(231, 111), effect: .tiltShift(center: 0.4, slope: 0.15, strength: s))
      XCTAssertEqual(frame.width, 231)
      XCTAssertEqual(frame.height, 111)
    }
    await renderer.clearCache()
    let last = try await renderer.render(src, effect: .blur(32))
    XCTAssertEqual(values(first), values(last))
  }

  func testInvalidInput() async throws {
    let renderer = try HyperBlur.ImageRenderer()
    for effect in [
      HyperBlur.ImageRenderer.Effect.blur(.nan), .blur(81),
      .tiltShift(center: .infinity, slope: 0, strength: 16), .masked(try fixture(), strength: 8),
    ] {
      do {
        _ = try await renderer.render(fixture(), effect: effect)
        XCTFail("Invalid parameters must be rejected")
      } catch HyperBlurError.invalidStrength {}
    }
  }
}
