import ImageIO
import SwiftUI
import UniformTypeIdentifiers

@main
struct StudioApp: App {
  var body: some Scene {
    WindowGroup {
      Studio()
        .preferredColorScheme(.dark)
        #if os(macOS)
          .frame(minWidth: 390, idealWidth: 480, minHeight: 630, idealHeight: 860)
        #endif
    }
  }
}

struct Studio: View {
  @State private var request = Request(scene: .weather)
  @State private var renderer = StudioRenderer()
  @State private var frame: Frame?
  @State private var original = false
  @State private var immersive = false
  @State private var failure: String?
  private var current: Int { SceneID.allCases.firstIndex(of: request.scene) ?? 0 }
  private func move(_ step: Int) {
    let cases = SceneID.allCases
    select(cases[(current + step + cases.count) % cases.count])
  }
  private func select(_ choice: SceneID) {
    request.scene = choice
    request.position = CGPoint(x: 0.5, y: choice == .focus ? 0.50 : 0.365)
    original = false
  }

  var body: some View {
    ZStack {
      Color(red: 0.045, green: 0.05, blue: 0.065).ignoresSafeArea()
      VStack(spacing: 12) {
        if !immersive {
          HStack {
            Menu {
              ForEach(SceneID.allCases) { item in
                Button {
                  select(item)
                } label: {
                  Label(item.title, systemImage: item.symbol)
                }
              }
            } label: {
              HStack {
                Text(request.scene.title).font(.title2.weight(.semibold))
                Image(systemName: "chevron.down").font(.caption.bold())
              }
            }.menuStyle(.borderlessButton).fixedSize()
            Spacer()
            Button {
              original.toggle()
            } label: {
              Label(
                original ? "Enable blur" : "Disable blur",
                systemImage: original ? "eye.slash" : "eye"
              )
              .font(.subheadline.weight(.medium)).padding(.vertical, 10)
            }
          }.padding(.horizontal, 8)
        }
        GeometryReader { proxy in
          let aspect = min(max(proxy.size.width / max(1, proxy.size.height), 0.18), 4)
          ZStack {
            if let failure {
              VStack(spacing: 12) {
                Image(systemName: "exclamationmark.triangle").font(.title)
                Text(failure).multilineTextAlignment(.center)
              }.padding()
            } else if let frame, frame.request.scene == request.scene {
              Showcase(frame: frame, original: original)
            } else {
              ProgressView()
            }
          }.frame(width: proxy.size.width, height: proxy.size.height)
            .clipShape(RoundedRectangle(cornerRadius: 28, style: .continuous))
            .contentShape(Rectangle())
            .gesture(
              DragGesture(minimumDistance: 4).onChanged { value in
                if request.scene.interactive {
                  request.position = CGPoint(
                    x: min(1, max(0, value.location.x / max(1, proxy.size.width))),
                    y: min(1, max(0, value.location.y / max(1, proxy.size.height))))
                }
              }.onEnded { value in
                if !request.scene.interactive && abs(value.translation.width) > 60 {
                  move(value.translation.width < 0 ? 1 : -1)
                }
              }
            )
            .onTapGesture { withAnimation(.easeInOut(duration: 0.2)) { immersive.toggle() } }
            .onAppear { request.aspect = aspect }
            .onChange(of: aspect) { request.aspect = $0 }
            .accessibilityLabel(request.scene.title + " preview")
            .accessibilityHint("Tap to toggle controls")
        }
        if !immersive {
          VStack(spacing: 8) {
            HStack {
              Image(systemName: "drop.halffull")
              Slider(
                value: Binding(
                  get: { Double(request.strength) },
                  set: {
                    request.strength = Int($0)
                    original = false
                  }), in: 12...80, step: 1
              )
              .accessibilityLabel("Blur strength in pixels")
              Text("\(request.strength) px").font(.system(.subheadline, design: .monospaced)).frame(
                width: 60)
            }
            HStack {
              Button {
                move(-1)
              } label: {
                Image(systemName: "chevron.left").frame(width: 46, height: 44).background(
                  .white.opacity(0.1), in: Circle())
              }
              .accessibilityLabel("Previous scene").keyboardShortcut(.leftArrow, modifiers: [])
              Spacer()
              VStack(spacing: 4) {
                Text("\(current+1) / \(SceneID.allCases.count)").font(
                  .caption.bold().monospacedDigit())
                Text(
                  request.scene.interactive
                    ? request.scene == .reveal ? "Drag to compare" : "Drag to move focus"
                    : "Tap to hide controls"
                )
                .font(.caption).foregroundStyle(.secondary)
              }
              Spacer()
              Button {
                move(1)
              } label: {
                Image(systemName: "chevron.right").frame(width: 46, height: 44).background(
                  .white.opacity(0.1), in: Circle())
              }
              .accessibilityLabel("Next scene").keyboardShortcut(.rightArrow, modifiers: [])
            }
          }.padding(.horizontal, 8)
        }
      }.padding(12).tint(.white).buttonStyle(.plain)
    }
    .task(id: request) {
      let snapshot = request
      do {
        try await Task.sleep(nanoseconds: 12_000_000)
        let result = try await renderer.frame(snapshot)
        try Task.checkCancellation()
        frame = result
        failure = nil
      } catch is CancellationError {} catch {
        if !Task.isCancelled {
          failure =
            "Couldn’t render the scene. Check Metal support and the bundled images.\n\(error)"
        }
      }
    }
    #if DEBUG
      .task {
        if CommandLine.arguments.contains("-export") {
          do { try await exportPreviews() } catch { print("Preview export failed", error) }
        }
      }
    #endif
  }

  #if DEBUG
    // Optional deterministic captures for the site. Use only the three bundled images.
    @MainActor private func exportPreviews() async throws {
      let folder = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
        .appendingPathComponent("StudioPreviews")
      try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
      for item in SceneID.allCases {
        let scene = Request(
          scene: item, strength: item == .weather ? 64 : 44,
          position: CGPoint(x: 0.5, y: item == .focus ? 0.50 : 0.365), aspect: 393.0 / 852)
        let shot = try await renderer.frame(scene)
        for before in [false, true] {
          let view = Showcase(frame: shot, original: before).frame(width: 393, height: 852)
            .environment(\.colorScheme, .dark)
          let capture = SwiftUI.ImageRenderer(content: view)
          capture.scale = 3
          let url = folder.appendingPathComponent(
            item.rawValue + (before ? "-source" : "") + ".jpg")
          guard let image = capture.cgImage,
            let writer = CGImageDestinationCreateWithURL(
              url as CFURL, UTType.jpeg.identifier as CFString, 1, nil)
          else { throw StudioRenderer.Failure.artwork }
          CGImageDestinationAddImage(
            writer, image, [kCGImageDestinationLossyCompressionQuality: 0.94] as CFDictionary)
          guard CGImageDestinationFinalize(writer) else { throw StudioRenderer.Failure.artwork }
        }
      }
      try "ok".write(
        to: folder.appendingPathComponent("finished"), atomically: true, encoding: .utf8)
    }
  #endif
}
