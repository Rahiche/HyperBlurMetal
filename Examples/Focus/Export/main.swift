import Foundation
import HyperBlurMetal
import Metal

// Render the same source once, then feed both methods identical inputs. No
// RGB conversion, compression or resizing before calculating absolute errors.
guard CommandLine.arguments.count == 2 else { fatalError("Pass an output folder or --motion") }
let motion = CommandLine.arguments[1] == "--motion"
let width = motion ? 1920 : 3840
let height = width * 9 / 16
guard let device = MTLCreateSystemDefaultDevice() else { throw HyperBlurError.unsupportedDevice }
let studio = try Studio(device: device)
let track = try Track(studio, Format(width: width, n: 6))
let strip = 8
let pixels = device.makeBuffer(length: width * height * 4, options: .storageModeShared)!
let values = device.makeBuffer(length: width * strip * 16, options: .storageModeShared)!

func submit(_ encode: (MTLCommandBuffer) throws -> Void) throws {
  try autoreleasepool {
    let cmd = studio.queue.makeCommandBuffer()!
    try encode(cmd)
    cmd.commit()
    cmd.waitUntilCompleted()
    guard cmd.status == .completed else { throw cmd.error ?? HyperBlurError.encoder }
  }
}

func save(_ rgb: [UInt8], _ name: String) throws {
  var data = Data("P6\n\(width) \(height)\n255\n".utf8)
  data.append(contentsOf: rgb)
  try data.write(
    to: URL(fileURLWithPath: CommandLine.arguments[1]).appendingPathComponent(name + ".ppm"))
}

func readback(_ pose: Pose, _ method: Method) throws {
  try submit { cmd in
    try track.render(cmd, pose, method)
    let blit = cmd.makeBlitCommandEncoder()!
    blit.copy(
      from: track.dest, sourceSlice: 0, sourceLevel: 0,
      sourceOrigin: MTLOrigin(x: 0, y: 0, z: 0),
      sourceSize: MTLSize(width: width, height: height, depth: 1),
      to: pixels, destinationOffset: 0, destinationBytesPerRow: width * 4,
      destinationBytesPerImage: width * height * 4)
    blit.endEncoding()
  }
}
func capture(_ pose: Pose, _ method: Method) throws -> [UInt8] {
  try readback(pose, method)
  let bgra = pixels.contents().assumingMemoryBound(to: UInt8.self)
  var rgb = [UInt8](repeating: 0, count: width * height * 3)
  for i in 0..<(width * height) {
    for c in 0..<3 { rgb[3 * i + c] = bgra[4 * i + 2 - c] }
  }
  return rgb
}

func compare(_ name: String, _ pose: Pose) throws {
  try submit { cmd in track.generate(cmd, pose) }
  let images = [try capture(pose, .fused), try capture(pose, .pyramid)]
  let labels = ["hyper", "mps"]
  for i in images.indices { try save(images[i], name + "-" + labels[i]) }
  var totals = [0.0, 0.0]
  var maps = images
  for y in stride(from: 0, to: height, by: strip) {
    let count = width * min(strip, height - y)
    try submit { cmd in
      let e = cmd.makeComputeCommandEncoder()!
      e.setComputePipelineState(studio.truth)
      e.setTexture(track.source, index: 0)
      e.setTexture(track.mask, index: 1)
      e.setBuffer(values, offset: 0, index: 0)
      var band = pose.band
      var row = UInt32(y)
      e.setBytes(&band, length: 16, index: 1)
      e.setBytes(&row, length: 4, index: 2)
      e.dispatchThreads(
        MTLSize(width: count, height: 1, depth: 1),
        threadsPerThreadgroup: MTLSize(width: 128, height: 1, depth: 1))
      e.endEncoding()
    }
    let reference = values.contents().assumingMemoryBound(to: SIMD4<Float>.self)
    for k in 0..<count {
      let idx = 3 * (y * width + k)
      for i in images.indices {
        var error: Float = 0
        for c in 0..<3 { error += abs(Float(images[i][idx + c]) - reference[k][2 - c]) }
        totals[i] += Double(error)
        let gray = UInt8(clamping: Int((error / 3 * 32).rounded()))
        for c in 0..<3 { maps[i][idx + c] = gray }
      }
    }
  }
  for i in images.indices { try save(maps[i], name + "-" + labels[i] + "-error") }
  print(name, totals.map { $0 / Double(width * height * 3) })
  fflush(stdout)
}

if motion {
  // Alternate the two native outputs in one stream. Pair them before video
  // encoding so the comparison cannot drift during playback or seeking.
  for frame in 0..<180 {
    let phase = Float(frame) * 2 * .pi / 180
    let pose = Pose(
      time: 0.82, iris: false, center: 0.5 + 0.34 * sin(phase), slope: 0.22 * cos(phase))
    try submit { cmd in track.generate(cmd, pose) }
    for method in [Method.fused, .pyramid] {
      try readback(pose, method)
      let bytes = Data(bytesNoCopy: pixels.contents(), count: pixels.length, deallocator: .none)
      try FileHandle.standardOutput.write(contentsOf: bytes)
    }
  }
} else {
  // Poses from the six-level confirmation run in Measure.swift.
  for (name, j, scene) in [("band", 4, 0), ("iris", 1, 0), ("pattern", 7, 2), ("edge", 8, 1)] {
    let time = Float(j) * 0.61 + 0.21
    try compare(name, Pose(time: time, iris: j % 2 == 1, scene: Float(scene)))
  }
}
