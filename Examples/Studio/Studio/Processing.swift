import CoreGraphics
import Foundation
import HyperBlurMetal
import ImageIO

enum SceneID: String, CaseIterable, Identifiable {
  case weather, focus, audio, lens, trip, fade, alerts, wallet, reveal, wallpaper
  var id: String { rawValue }
  var title: String {
    switch self {
    case .weather: return "Forecast"
    case .focus: return "Tilt shift"
    case .audio: return "Now playing"
    case .lens: return "Spotlight"
    case .trip: return "Boarding pass"
    case .fade: return "Story captions"
    case .alerts: return "Notifications"
    case .wallet: return "Portfolio"
    case .reveal: return "Wipe"
    case .wallpaper: return "Wallpaper"
    }
  }
  var symbol: String {
    switch self {
    case .weather: return "cloud.sun"
    case .focus: return "camera.filters"
    case .audio: return "waveform"
    case .lens: return "viewfinder"
    case .trip: return "airplane"
    case .fade: return "text.alignleft"
    case .alerts: return "bell"
    case .wallet: return "creditcard"
    case .reveal: return "rectangle.split.2x1"
    case .wallpaper: return "sun.haze"
    }
  }
  var photo: String {
    switch self {
    case .weather, .lens, .trip, .reveal: return "alpine_golden"
    case .audio, .wallet, .wallpaper: return "dune"
    default: return "tokyo_neon"
    }
  }
  var interactive: Bool { self == .focus || self == .lens || self == .reveal || self == .fade }
  var panel: Bool { self == .weather || self == .trip || self == .alerts || self == .wallet }
}

struct Request: Equatable {
  var scene: SceneID
  var strength: Int = 44
  var position = CGPoint(x: 0.5, y: 0.365)
  var aspect = 0.46
}

struct Frame {
  let source: CGImage
  let result: CGImage
  let request: Request
}

actor StudioRenderer {
  private var renderer: HyperBlur.ImageRenderer?
  private var previous: (name: String, aspect: Double, image: CGImage)?
  enum Failure: Error { case artwork, mask }
  // Crop first so the coordinates the user touches are the coordinates the mask reads.
  private func load(_ r: Request) throws -> CGImage {
    let name = r.scene.photo
    if let previous, previous.name == name, previous.aspect == r.aspect { return previous.image }
    guard let url = Bundle.main.url(forResource: name, withExtension: "jpg"),
      let ref = CGImageSourceCreateWithURL(url as CFURL, nil),
      let raw = CGImageSourceCreateImageAtIndex(ref, 0, nil)
    else { throw Failure.artwork }
    let w = min(raw.width, Int(Double(raw.height) * r.aspect))
    let h = min(raw.height, Int(Double(w) / r.aspect))
    guard
      let crop = raw.cropping(
        to: CGRect(x: (raw.width - w) / 2, y: (raw.height - h) / 2, width: w, height: h))
    else { throw Failure.artwork }
    previous = (name, r.aspect, crop)
    return crop
  }
  private func mask(_ r: Request) throws -> CGImage {
    let width = min(640, Int(640 * r.aspect))
    let height = min(640, Int(640 / r.aspect))
    var pixels = [UInt8](repeating: 0, count: width * height)
    let px = Double(r.position.x)
    let py = Double(r.position.y)
    for y in 0..<height {
      let v = (Double(y) + 0.5) / Double(height)
      for x in 0..<width {
        let u = (Double(x) + 0.5) / Double(width)
        let value: Double
        switch r.scene {
        case .lens:
          let distance = hypot((u - px) * Double(width), (v - py) * Double(height))
          value = (distance / Double(min(width, height)) - 0.27) / 0.19
        case .fade: value = (v - py - 0.12) / 0.34
        default: value = (u - px) * Double(width) + 0.5
        }
        let t = min(max(value, 0), 1)
        pixels[y * width + x] = UInt8(255 * t * t * (3 - 2 * t))
      }
    }
    guard let provider = CGDataProvider(data: Data(pixels) as CFData),
      let image = CGImage(
        width: width, height: height, bitsPerComponent: 8, bitsPerPixel: 8, bytesPerRow: width,
        space: CGColorSpaceCreateDeviceGray(), bitmapInfo: [], provider: provider, decode: nil,
        shouldInterpolate: true, intent: .defaultIntent)
    else { throw Failure.mask }
    return image
  }
  func frame(_ r: Request) async throws -> Frame {
    if renderer == nil { renderer = try HyperBlur.ImageRenderer() }
    guard let renderer else { throw HyperBlurError.unsupportedDevice }
    try Task.checkCancellation()
    let source = try load(r)
    let effect: HyperBlur.ImageRenderer.Effect
    let s = Float(r.strength)
    switch r.scene {
    case .focus:
      effect = .tiltShift(
        center: Float(r.position.y), slope: Float(r.position.x - 0.5) * 0.52, strength: s)
    case .lens, .fade, .reveal: effect = .masked(try mask(r), strength: s)
    default: effect = .blur(s)
    }
    let result = try await renderer.render(source, effect: effect)
    return Frame(source: source, result: result, request: r)
  }
}
