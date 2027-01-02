import SwiftUI

struct Showcase: View {
  let frame: Frame
  var original = false
  private var scene: SceneID { frame.request.scene }
  private func picture(_ cg: CGImage, _ size: CGSize) -> some View {
    Image(decorative: cg, scale: 1).resizable().aspectRatio(contentMode: .fill).frame(
      width: size.width, height: size.height
    ).clipped()
  }
  // Align the same blurred image under every card. No per-card blur work.
  private func pane(_ size: CGSize, radius: CGFloat = 26) -> some View {
    GeometryReader { proxy in
      let bounds = proxy.frame(in: .named("art"))
      ZStack {
        picture(original ? frame.source : frame.result, size)
          .offset(x: -bounds.minX, y: -bounds.minY)
          .frame(width: bounds.width, height: bounds.height, alignment: .topLeading)
        LinearGradient(
          colors: [.white.opacity(0.18), .white.opacity(0.035)], startPoint: .topLeading,
          endPoint: .bottomTrailing)
        Color.black.opacity(0.17)
      }
      .clipShape(RoundedRectangle(cornerRadius: radius, style: .continuous))
      .overlay(
        RoundedRectangle(cornerRadius: radius, style: .continuous)
          .strokeBorder(
            LinearGradient(
              colors: [.white.opacity(0.65), .white.opacity(0.12), .white.opacity(0.33)],
              startPoint: .topLeading, endPoint: .bottomTrailing), lineWidth: 1))
    }
  }
  var body: some View {
    GeometryReader { proxy in
      let size = proxy.size
      let compact = size.height < 620
      let width = min(size.width - 38, 420)
      ZStack {
        picture(scene.panel || original ? frame.source : frame.result, size)
        Group {
          LinearGradient(
            colors: [.black.opacity(0.24), .clear, .black.opacity(scene == .fade ? 0.52 : 0.12)],
            startPoint: .top, endPoint: .bottom)
          Group {
            switch scene {
            case .weather: weather(size, compact: compact)
            case .audio: audio(size, compact: compact)
            case .trip: trip(size)
            case .alerts: alerts(size, compact: compact)
            case .wallet: wallet(size)
            case .fade: story
            case .wallpaper: clock
            default: EmptyView()
            }
          }.frame(width: max(1, width))
          if scene == .reveal && !original {
            Rectangle().frame(width: 1, height: size.height).overlay(
              Image(systemName: "arrow.left.and.right").font(.system(size: 15, weight: .bold))
                .frame(width: 42, height: 42)
                .background(.black.opacity(0.48), in: Circle()).overlay(
                  Circle().stroke(.white.opacity(0.7)))
            )
            .position(x: size.width * frame.request.position.x, y: size.height / 2)
          }
        }
      }.foregroundStyle(.white).coordinateSpace(name: "art")
    }.clipped()
  }
  private func label(_ icon: String, _ text: String) -> some View {
    Label(text, systemImage: icon).font(.system(size: 12, weight: .semibold)).opacity(0.90)
  }
  private func weather(_ size: CGSize, compact: Bool) -> some View {
    VStack(spacing: 12) {
      Spacer(minLength: 0)
      VStack(spacing: 0) {
        Text("Dolomites").font(.system(size: 32, weight: .medium))
        Text("18°").font(.system(size: compact ? 68 : 96, weight: .thin)).tracking(-4).padding(
          .leading, 16)
        Text("Mostly sunny").font(.system(size: 19, weight: .medium))
        Text("H: 21°   L: 12°").font(.system(size: 15, weight: .medium)).padding(.top, 4)
      }.shadow(color: .black.opacity(0.6), radius: 10, y: 2)
      Spacer(minLength: 18)
      VStack(alignment: .leading, spacing: 14) {
        label("clock", "HOURLY FORECAST")
        Divider().overlay(.white.opacity(0.35))
        HStack {
          ForEach(0..<5) { i in
            if i > 0 { Spacer() }
            VStack(spacing: 10) {
              Text(["Now", "5 PM", "6 PM", "7 PM", "8 PM"][i]).font(
                .system(size: 13, weight: .semibold))
              Image(
                systemName: [
                  "sun.max.fill", "cloud.sun.fill", "cloud.sun.fill", "sunset.fill",
                  "moon.stars.fill",
                ][i]
              )
              .symbolRenderingMode(.multicolor).font(.system(size: 22)).frame(height: 25)
              Text(["18°", "18°", "17°", "15°", "13°"][i]).font(.system(size: 19, weight: .medium))
            }
          }
        }
      }.padding(20).background(pane(size))
      if !compact {
        HStack(spacing: 12) {
          stat(size, "wind", "WIND", "8 km/h")
          stat(size, "humidity", "HUMIDITY", "62%")
        }
      }
      Spacer().frame(height: compact ? 4 : size.height * 0.085)
    }.padding(.top, compact ? 4 : 32)
  }
  private func stat(_ size: CGSize, _ icon: String, _ name: String, _ value: String) -> some View {
    VStack(alignment: .leading, spacing: 9) {
      label(icon, name)
      Text(value).font(.system(size: 30, weight: .medium)).minimumScaleFactor(0.7).lineLimit(1)
    }.frame(maxWidth: .infinity, alignment: .leading).padding(18).background(pane(size))
  }
  private func audio(_ size: CGSize, compact: Bool) -> some View {
    VStack(alignment: .leading, spacing: 18) {
      Image(decorative: frame.source, scale: 1).resizable().scaledToFill()
        .frame(
          width: min(size.width * 0.74, size.height * 0.42),
          height: min(size.width * 0.74, size.height * 0.42)
        )
        .overlay(alignment: .bottomLeading) {
          Text("DUNE").font(.system(size: 60, weight: .black)).tracking(-4).padding(14)
        }
        .clipShape(RoundedRectangle(cornerRadius: 23)).shadow(
          color: .black.opacity(0.34), radius: 26, y: 12
        ).frame(maxWidth: .infinity)
      VStack(alignment: .leading, spacing: 4) {
        Text("After the sun").font(.title.bold())
        Text("Field recordings  /  04").opacity(0.75)
      }
      HStack(spacing: 3) {
        ForEach(0..<54) { i in
          Capsule().fill(.white.opacity(i < 22 ? 1 : 0.4)).frame(
            height: 8 + abs(sin(Double(i) * 0.49) * cos(Double(i) * 0.28)) * 36)
        }
      }.frame(height: 44)
      HStack {
        Text("12:40")
        Spacer()
        Text("31:22")
      }.font(.caption.monospacedDigit())
    }.padding(24)
  }
  private func trip(_ size: CGSize) -> some View {
    VStack(alignment: .leading, spacing: 18) {
      label("airplane", "BOARDING PASS")
      HStack {
        Text("LHR")
        Spacer()
        Image(systemName: "airplane").font(.title3)
        Spacer()
        Text("VCE")
      }
      .font(.system(size: 46, weight: .semibold))
      HStack {
        Text("London")
        Spacer()
        Text("Venice")
      }.font(.subheadline)
      Divider().overlay(.white.opacity(0.6))
      HStack {
        details("GATE", "A12")
        Spacer()
        details("SEAT", "06A")
        Spacer()
        details("BOARDS", "10:45")
      }
    }.padding(24).background(pane(size, radius: 30))
  }
  private func details(_ label: String, _ value: String) -> some View {
    VStack(alignment: .leading, spacing: 6) {
      Text(label).font(.caption2.bold()).opacity(0.75)
      Text(value).font(.title2.weight(.medium))
    }
  }
  private func alerts(_ size: CGSize, compact: Bool) -> some View {
    VStack(spacing: 10) {
      if !compact { clock.padding(.bottom, 30) }
      ForEach(0..<3) { i in
        HStack(spacing: 13) {
          Image(systemName: ["tram.fill", "camera.fill", "moon.fill"][i]).font(.title3)
            .frame(width: 42, height: 42).background(
              [Color.teal, .indigo, .orange][i], in: RoundedRectangle(cornerRadius: 13))
          VStack(alignment: .leading, spacing: 4) {
            Text(["Next train", "Street photography", "Evening walk"][i]).font(.headline)
            Text(["Shibuya · Platform 2", "12 new shots in Tokyo", "3.8 km along the river"][i])
              .font(.subheadline)
          }
          Spacer(minLength: 0)
        }.padding(15).background(pane(size, radius: 23))
      }
    }
  }
  private var clock: some View {
    VStack(spacing: 0) {
      Text("Saturday, 12 July").font(.title3.weight(.medium))
      Text("19:42").font(.system(size: 90, weight: .semibold, design: .rounded)).tracking(-4)
        .minimumScaleFactor(0.6).lineLimit(1)
    }.shadow(radius: 20)
  }
  private func wallet(_ size: CGSize) -> some View {
    VStack(spacing: 12) {
      VStack(alignment: .leading, spacing: 21) {
        label("chart.line.uptrend.xyaxis", "TOTAL BALANCE")
        Text("$8,640.21").font(.system(size: 42, weight: .medium)).lineLimit(1).minimumScaleFactor(
          0.7)
        HStack(alignment: .bottom, spacing: 5) {
          ForEach(0..<23) { i in
            Capsule().fill(.white.opacity(i == 22 ? 1 : 0.5)).frame(
              height: 8 + Double(i) * 2.7 + sin(Double(i)) * 10)
          }
        }.frame(height: 78)
      }.padding(22).background(pane(size))
      HStack(spacing: 12) {
        stat(size, "arrow.down.left", "IN", "$430")
        stat(size, "arrow.up.right", "OUT", "$212")
      }
    }
  }
  private var story: some View {
    VStack(alignment: .leading, spacing: 12) {
      Spacer()
      Text("CITY GUIDE    /    03").font(.caption.bold()).tracking(2)
      Text("After dark\nin Shibuya").font(.system(size: 48, weight: .bold)).tracking(-1.6)
        .lineSpacing(-5)
      Text("Tokyo, Japan   ·   6 min read").font(.subheadline.weight(.medium))
      Spacer().frame(height: 50)
    }.frame(maxWidth: .infinity, alignment: .leading).padding(16)
  }
}
