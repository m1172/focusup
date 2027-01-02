import SwiftUI
import WidgetKit

// Home Screen quick launch: opens OwnMinute's clean Instagram, YouTube or TikTok. Taps go through the app's
// normal checks (sign-in, age, family rules, downtime, limits), so the widget can't open anything the app wouldn't.
// It shows no names, usage or other personal data.

struct QuickLaunchEntry: TimelineEntry { let date: Date }

struct QuickLaunchProvider: TimelineProvider {
  func placeholder(in context: Context) -> QuickLaunchEntry { QuickLaunchEntry(date: Date()) }
  func getSnapshot(in context: Context, completion: @escaping (QuickLaunchEntry) -> Void) { completion(QuickLaunchEntry(date: Date())) }
  func getTimeline(in context: Context, completion: @escaping (Timeline<QuickLaunchEntry>) -> Void) { completion(Timeline(entries: [QuickLaunchEntry(date: Date())], policy: .never)) }
}

private struct QuickApp: Identifiable { let id: String; let name: String }
private let apps = [
  QuickApp(id: "instagram", name: "Instagram"),
  QuickApp(id: "youtube", name: "YouTube"),
  QuickApp(id: "tiktok", name: "TikTok"),
]

// The same drawings as src/components/AppIcon.tsx; change them together.

/// TikTok's note, in its own 448 x 512 box.
private struct TikTokNote: Shape {
  func path(in rect: CGRect) -> Path {
    var path = Path()
    path.move(to: CGPoint(x: 448, y: 209.9))
    path.addCurve(to: CGPoint(x: 325.2, y: 170.6), control1: CGPoint(x: 404, y: 210), control2: CGPoint(x: 361, y: 196.2))
    path.addLine(to: CGPoint(x: 325.2, y: 349.4))
    path.addCurve(to: CGPoint(x: 219.6, y: 501.6), control1: CGPoint(x: 325.2, y: 417.2), control2: CGPoint(x: 283.1, y: 477.9))
    path.addCurve(to: CGPoint(x: 39.9, y: 456.1), control1: CGPoint(x: 156, y: 525.4), control2: CGPoint(x: 84.5, y: 507.2))
    path.addCurve(to: CGPoint(x: 19.6, y: 271.9), control1: CGPoint(x: -4.6, y: 404.9), control2: CGPoint(x: -12.7, y: 331.5))
    path.addCurve(to: CGPoint(x: 185, y: 188.3), control1: CGPoint(x: 51.9, y: 212.3), control2: CGPoint(x: 117.8, y: 179))
    path.addLine(to: CGPoint(x: 185, y: 278.2))
    path.addCurve(to: CGPoint(x: 102, y: 305.9), control1: CGPoint(x: 154.2, y: 268.5), control2: CGPoint(x: 120.7, y: 279.7))
    path.addCurve(to: CGPoint(x: 102.4, y: 393.5), control1: CGPoint(x: 83.2, y: 332.1), control2: CGPoint(x: 83.4, y: 367.5))
    path.addCurve(to: CGPoint(x: 185.8, y: 420.3), control1: CGPoint(x: 121.5, y: 419.5), control2: CGPoint(x: 155.1, y: 430.3))
    path.addCurve(to: CGPoint(x: 237.2, y: 349.4), control1: CGPoint(x: 216.4, y: 410.2), control2: CGPoint(x: 237.2, y: 381.7))
    path.addLine(to: CGPoint(x: 237.2, y: 0))
    path.addLine(to: CGPoint(x: 325.2, y: 0))
    path.addCurve(to: CGPoint(x: 327.1, y: 22.2), control1: CGPoint(x: 325.2, y: 7.4), control2: CGPoint(x: 325.8, y: 14.9))
    path.addLine(to: CGPoint(x: 327.1, y: 22.2))
    path.addCurve(to: CGPoint(x: 381, y: 102.4), control1: CGPoint(x: 333.3, y: 55.2), control2: CGPoint(x: 352.8, y: 84.2))
    path.addCurve(to: CGPoint(x: 448, y: 122.5), control1: CGPoint(x: 400.9, y: 115.5), control2: CGPoint(x: 424.2, y: 122.5))
    path.closeSubpath()
    let scale = min(rect.width / 448, rect.height / 512)
    return path.applying(CGAffineTransform(translationX: rect.midX - 224 * scale, y: rect.midY - 256 * scale).scaledBy(x: scale, y: scale))
  }
}

/// YouTube's play button, in its own 28 x 19.6 box. The triangle is a hole, so it also reads when iOS tints the widget.
private struct YouTubeButton: Shape {
  func path(in rect: CGRect) -> Path {
    let scale = rect.width / 28
    var path = Path(roundedRect: CGRect(x: 0, y: 0, width: 28, height: 19.6), cornerRadius: 5.6)
    path.move(to: CGPoint(x: 11.2, y: 5.6))
    path.addLine(to: CGPoint(x: 19, y: 9.8))
    path.addLine(to: CGPoint(x: 11.2, y: 14))
    path.closeSubpath()
    return path.applying(CGAffineTransform(translationX: rect.minX, y: rect.minY).scaledBy(x: scale, y: scale))
  }
}

private struct AppTile: View {
  let app: String
  let size: CGFloat
  @Environment(\.widgetRenderingMode) private var mode

  var body: some View {
    ZStack {
      // Tinted and clear Home Screens keep only opacity, so the tile goes faint there and the logo stays solid.
      if mode == .fullColor { background } else { Color.white.opacity(0.2) }
      logo
    }
    .frame(width: size, height: size)
    .clipShape(shape)
    .overlay { if app != "instagram" { shape.strokeBorder(Color.primary.opacity(0.15), lineWidth: 1) } }
    .accessibilityHidden(true)
  }

  private var shape: RoundedRectangle { RoundedRectangle(cornerRadius: size * 0.3) }

  @ViewBuilder private var background: some View {
    switch app {
    case "instagram":
      RadialGradient(stops: [
        .init(color: rgb(0xFDF497), location: 0), .init(color: rgb(0xFDF497), location: 0.05), .init(color: rgb(0xFD5949), location: 0.45),
        .init(color: rgb(0xD6249F), location: 0.6), .init(color: rgb(0x285AEB), location: 0.9),
      ], center: UnitPoint(x: 0.3, y: 1.07), startRadius: 0, endRadius: size * 1.279)
    case "youtube": Color.white
    default: Color.black
    }
  }

  @ViewBuilder private var logo: some View {
    switch app {
    case "instagram":
      let unit = size * 0.56 / 24
      ZStack {
        RoundedRectangle(cornerRadius: 5.6 * unit).stroke(.white, lineWidth: 2.2 * unit).frame(width: 19.8 * unit, height: 19.8 * unit)
        Circle().stroke(.white, lineWidth: 2.2 * unit).frame(width: 9.2 * unit, height: 9.2 * unit)
        Circle().fill(.white).frame(width: 2.7 * unit, height: 2.7 * unit).offset(x: 5.4 * unit, y: -5.4 * unit)
      }
    case "youtube":
      YouTubeButton().fill(mode == .fullColor ? rgb(0xFF0033) : .white, style: FillStyle(eoFill: true)).frame(width: size * 0.62, height: size * 0.434)
    default:
      let shift = size * 0.035
      ZStack {
        if mode == .fullColor {
          TikTokNote().fill(rgb(0x25F4EE)).offset(x: -shift, y: -shift)
          TikTokNote().fill(rgb(0xFE2C55)).offset(x: shift, y: shift)
        }
        TikTokNote().fill(.white)
      }.frame(width: size * 0.49, height: size * 0.56)
    }
  }

  private func rgb(_ hex: UInt32) -> Color {
    Color(red: Double(hex >> 16 & 0xFF) / 255, green: Double(hex >> 8 & 0xFF) / 255, blue: Double(hex & 0xFF) / 255)
  }
}

struct QuickLaunchView: View {
  @Environment(\.widgetFamily) var family
  var body: some View {
    let content = HStack(spacing: family == .systemSmall ? 6 : 10) {
      ForEach(apps) { app in
        let tile = VStack(spacing: 6) {
          // Up to this size; the tiles shrink together on small iPhones instead of running to the edge.
          Color.clear.aspectRatio(1, contentMode: .fit)
            .overlay { GeometryReader { box in AppTile(app: app.id, size: box.size.width) } }
            .frame(maxWidth: family == .systemSmall ? 40 : 52)
          if family != .systemSmall { Text(app.name).font(.caption2).lineLimit(1) }
        }.frame(maxWidth: .infinity)
        if family == .systemSmall { tile } else { Link(destination: URL(string: "focusup://browser/\(app.id)")!) { tile } }
      }
    }
    // A small widget has one tap target, so it opens OwnMinute itself.
    if #available(iOSApplicationExtension 17.0, *) {
      // The system adds the outer margins from iOS 17.
      content.padding(family == .systemSmall ? 0 : 14).containerBackground(.fill.tertiary, for: .widget).widgetURL(family == .systemSmall ? URL(string: "focusup://") : nil)
    } else {
      content.padding(14).widgetURL(family == .systemSmall ? URL(string: "focusup://") : nil)
    }
  }
}

@main struct FocusUpQuickLaunch: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "FocusUpQuickLaunch", provider: QuickLaunchProvider()) { _ in QuickLaunchView() }
      .configurationDisplayName("OwnMinute")
      .description(Text("quickLaunchDescription", tableName: nil, bundle: .main, comment: "Widget picker description"))
      .supportedFamilies([.systemSmall, .systemMedium])
  }
}
