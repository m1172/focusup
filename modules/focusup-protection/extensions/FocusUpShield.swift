import ManagedSettings
import ManagedSettingsUI
import FamilyControls
import UIKit

private extension UIColor {
  convenience init(hex: UInt32) { self.init(red: CGFloat((hex >> 16) & 0xFF) / 255, green: CGFloat((hex >> 8) & 0xFF) / 255, blue: CGFloat(hex & 0xFF) / 255, alpha: 1) }
}

/** Styled like the app's own "Open Instagram in OwnMinute" page, so the shield is that page rather than a step before it. */
final class FocusUpShield: ShieldConfigurationDataSource {
  /** The OwnMinute mark (src/components/FocusLogo.tsx), drawn here so the extension needs no image resources. */
  private static let logo: UIImage = UIGraphicsImageRenderer(size: CGSize(width: 84, height: 84)).image { context in
    let scale: CGFloat = 84 / 64
    let cg = context.cgContext
    cg.scaleBy(x: scale, y: scale)
    let tile = UIBezierPath(roundedRect: CGRect(x: 0, y: 0, width: 64, height: 64), cornerRadius: 19)
    cg.saveGState(); tile.addClip()
    if let gradient = CGGradient(colorsSpace: CGColorSpaceCreateDeviceRGB(), colors: [UIColor(hex: 0x7A6DFF).cgColor, UIColor(hex: 0x4338CA).cgColor] as CFArray, locations: [0, 1]) {
      cg.drawLinearGradient(gradient, start: .zero, end: CGPoint(x: 64, y: 64), options: [])
    }
    cg.restoreGState()
    // The ring, cut where the hand leaves it: 39.38° open on the outside and 67.77° on the inside, around -45°.
    let centre = CGPoint(x: 31, y: 33)
    let ring = UIBezierPath(arcCenter: centre, radius: 18.7, startAngle: -25.31 * .pi / 180, endAngle: 295.31 * .pi / 180, clockwise: true)
    ring.addArc(withCenter: centre, radius: 11.3, startAngle: 281.12 * .pi / 180, endAngle: -11.12 * .pi / 180, clockwise: false)
    ring.close()
    UIColor.white.setFill(); ring.fill()
    let hand = UIBezierPath(); hand.move(to: centre); hand.addLine(to: CGPoint(x: 47, y: 17))
    hand.lineWidth = 6.8; hand.lineCapStyle = .round
    UIColor(hex: 0x6EF0C8).setStroke(); hand.stroke()
  }.withRenderingMode(.alwaysOriginal)

  /// Without an explicit style iOS picks a blur matching the system appearance, which turns the purple light grey.
  private static let blur: UIBlurEffect.Style = .systemUltraThinMaterialDark

  private func platformName(_ token: ApplicationToken?) -> String? {
    guard let token = token else { return nil }
    if ProtectionShared.selection("instagram").applicationTokens.contains(token) { return "Instagram" }
    if ProtectionShared.selection("youtube").applicationTokens.contains(token) { return "YouTube" }
    if ProtectionShared.selection("tiktok").applicationTokens.contains(token) { return "TikTok" }
    return nil
  }

  private func configuration(_ name: String? = nil) -> ShieldConfiguration {
    let locale = ProtectionShared.plan()?.locale ?? "en"
    let background = UIColor(hex: 0x302538)
    let title = name.flatMap { $0.isEmpty ? nil : ProtectionText.openIn(locale, name: $0) } ?? ProtectionText.continueIn(locale)
    guard #available(iOS 26.5, *) else {
      // Older iOS cannot open FocusUp from a shield; the user opens it from the Home Screen instead.
      let body = ProtectionText.blocked(locale)
      let back = ProtectionText.back(locale)
      return ShieldConfiguration(backgroundBlurStyle: Self.blur, backgroundColor: background, icon: Self.logo, title: .init(text: title, color: .white), subtitle: .init(text: body, color: UIColor(hex: 0xB5ACBD)), primaryButtonLabel: .init(text: back, color: UIColor(hex: 0x32223F)), primaryButtonBackgroundColor: UIColor(hex: 0xD7C3EA))
    }
    let body = ProtectionText.calm(locale)
    let open = name.flatMap { $0.isEmpty ? nil : ProtectionText.open(locale, name: $0) } ?? ProtectionText.openOwnMinute(locale)
    // One action, styled like the primary button on FocusUp's own page.
    return ShieldConfiguration(backgroundBlurStyle: Self.blur, backgroundColor: background, icon: Self.logo, title: .init(text: title, color: .white), subtitle: .init(text: body, color: UIColor(hex: 0xB5ACBD)), primaryButtonLabel: .init(text: open, color: UIColor(hex: 0x32223F)), primaryButtonBackgroundColor: UIColor(hex: 0xD7C3EA))
  }

  override func configuration(shielding application: Application) -> ShieldConfiguration { configuration(platformName(application.token) ?? application.localizedDisplayName) }
  override func configuration(shielding application: Application, in category: ActivityCategory) -> ShieldConfiguration { configuration(platformName(application.token) ?? application.localizedDisplayName) }
  override func configuration(shielding webDomain: WebDomain) -> ShieldConfiguration { configuration() }
  override func configuration(shielding webDomain: WebDomain, in category: ActivityCategory) -> ShieldConfiguration { configuration() }
}
