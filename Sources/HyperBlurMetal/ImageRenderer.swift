import CoreGraphics
import Foundation
import Metal

extension HyperBlur {
  /// A convenience path for stills. Reuse one renderer across calls. For video,
  /// use Plan or VariablePlan directly to keep frames in Metal.
  public actor ImageRenderer {
    public enum Effect {
      /// Approximate Gaussian sigma in source pixels (12...80).
      case blur(Float)
      /// A sloped line of sharp focus in normalized image coordinates.
      case tiltShift(center: Float, slope: Float, strength: Float)
      /// Red selects blur amount, from black (sharp) to white (full strength).
      /// Supply an opaque image. The mask stretches over the entire source.
      case masked(CGImage, strength: Float)
    }

    public enum Failure: Error {
      case conversion, execution
    }

    private struct Key: Equatable {
      let width, height: Int
      let strength: Float
      let variable: Bool
    }
    private enum Pipeline {
      case uniform(Plan)
      case variable(VariablePlan)
    }
    private let engine: HyperBlur
    private let queue: MTLCommandQueue
    private var cached: (key: Key, pipeline: Pipeline)?

    public init(device: MTLDevice? = MTLCreateSystemDefaultDevice()) throws {
      guard let device else { throw HyperBlurError.unsupportedDevice }
      guard let q = device.makeCommandQueue() else { throw HyperBlurError.allocation }
      queue = q
      engine = try HyperBlur(device: device)
    }

    /// Drop retained plan textures, for example on a memory warning.
    public func clearCache() { cached = nil }

    private func pipeline(for key: Key) throws -> Pipeline {
      if let cached, cached.key == key { return cached.pipeline }
      cached = nil
      let pipeline: Pipeline
      if key.variable {
        let levels: [Float] =
          key.strength > 24
          ? [12, sqrt(12 * key.strength), key.strength]
          : (key.strength > 12 ? [12, key.strength] : [12])
        pipeline = .variable(
          try engine.variablePlan(width: key.width, height: key.height, strengths: levels))
      } else {
        pipeline = .uniform(
          try engine.plan(width: key.width, height: key.height, strength: key.strength))
      }
      cached = (key, pipeline)
      return pipeline
    }

    private func surface(_ w: Int, _ h: Int, usage: MTLTextureUsage) throws -> MTLTexture {
      guard (1...16384).contains(w), (1...16384).contains(h) else {
        throw HyperBlurError.invalidSize
      }
      let desc = MTLTextureDescriptor.texture2DDescriptor(
        pixelFormat: .bgra8Unorm, width: w, height: h, mipmapped: false)
      desc.usage = usage
      desc.storageMode = .shared
      guard let t = engine.device.makeTexture(descriptor: desc) else {
        throw HyperBlurError.allocation
      }
      return t
    }

    private func bitmap(_ w: Int, _ h: Int) throws -> CGContext {
      guard let space = CGColorSpace(name: CGColorSpace.sRGB),
        let ctx = CGContext(
          data: nil, width: w, height: h, bitsPerComponent: 8,
          bytesPerRow: w * 4, space: space,
          bitmapInfo: CGBitmapInfo.byteOrder32Little.rawValue
            | CGImageAlphaInfo.premultipliedFirst.rawValue)
      else { throw Failure.conversion }
      return ctx
    }

    private func upload(_ image: CGImage) throws -> MTLTexture {
      let w = image.width
      let h = image.height
      let t = try surface(w, h, usage: .shaderRead)
      let ctx = try bitmap(w, h)
      ctx.setBlendMode(.copy)
      ctx.draw(image, in: CGRect(x: 0, y: 0, width: w, height: h))
      guard let data = ctx.data else { throw Failure.conversion }
      t.replace(
        region: MTLRegionMake2D(0, 0, w, h), mipmapLevel: 0, withBytes: data, bytesPerRow: w * 4)
      return t
    }

    /// Returns a new, premultiplied sRGB image at source resolution. CGImage
    /// contains pixels only. Apply EXIF orientation before calling this method.
    /// The actor serializes work off the main actor, including upload and readback.
    public func render(_ image: CGImage, effect: Effect) throws -> CGImage {
      try Task.checkCancellation()
      let w = image.width
      let h = image.height
      let strength: Float
      var mask: FocusMask?
      switch effect {
      case .blur(let sigma): strength = sigma
      case .tiltShift(let center, let slope, let sigma):
        guard center.isFinite, slope.isFinite else { throw HyperBlurError.invalidStrength }
        strength = sigma
        mask = .band(center: center, slope: slope)
      case .masked(_, let sigma): strength = sigma
      }
      guard (12...80).contains(strength) else { throw HyperBlurError.invalidStrength }
      if case .masked(let m, _) = effect { mask = .texture(try upload(m)) }
      let filter = try pipeline(
        for: Key(width: w, height: h, strength: strength, variable: mask != nil))
      let source = try upload(image)
      let output = try surface(w, h, usage: mask == nil ? .shaderWrite : .renderTarget)
      guard let command = queue.makeCommandBuffer() else { throw HyperBlurError.encoder }
      switch filter {
      case .uniform(let p):
        try p.encode(command, from: source, to: output)
      case .variable(let p):
        guard let mask else { throw HyperBlurError.incompatibleTexture }
        try p.encode(command, from: source, mask: mask, to: output)
      }
      try Task.checkCancellation()
      command.commit()
      command.waitUntilCompleted()
      if let error = command.error { throw error }
      guard command.status == .completed else { throw Failure.execution }
      try Task.checkCancellation()
      let ctx = try bitmap(w, h)
      guard let data = ctx.data else { throw Failure.conversion }
      output.getBytes(data, bytesPerRow: w * 4, from: MTLRegionMake2D(0, 0, w, h), mipmapLevel: 0)
      guard let result = ctx.makeImage() else { throw Failure.conversion }
      return result
    }
  }
}
