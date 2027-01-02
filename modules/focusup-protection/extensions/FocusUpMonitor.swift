import DeviceActivity
import Foundation

final class FocusUpMonitor: DeviceActivityMonitor {
  override func intervalDidStart(for activity: DeviceActivityName) {
    super.intervalDidStart(for: activity)
    ProtectionShared.apply()
  }
  override func eventDidReachThreshold(_ event: DeviceActivityEvent.Name, activity: DeviceActivityName) {
    super.eventDidReachThreshold(event, activity: activity)
    guard let platform = limitPlatform(activity), let plan = ProtectionShared.plan() else { return }
    let key = "limitReached.\(platform)"
    ProtectionShared.defaults?.set(ProtectionShared.limitWindowKey(plan, platform: platform, at: Date()), forKey: key)
    ProtectionShared.defaults?.set(plan.dailyLimits?[platform] ?? 0, forKey: key + ".minutes")
    ProtectionShared.apply()
  }
  private func limitPlatform(_ activity: DeviceActivityName) -> String? {
    let prefix = "focusup.limit."
    return activity.rawValue.hasPrefix(prefix) ? String(activity.rawValue.dropFirst(prefix.count)) : nil
  }
  override func intervalDidEnd(for activity: DeviceActivityName) {
    super.intervalDidEnd(for: activity)
    if let plan = ProtectionShared.plan(), activity.rawValue == "focusup.limit-switch" ||
      (limitPlatform(activity) != nil && DeviceActivityCenter().schedule(for: activity)?.repeats != true) {
      try? ProtectionShared.register(plan)
    }
    ProtectionShared.apply()
  }
  /// Breaks shorter than Apple's 15-minute minimum end at this warning.
  override func intervalWillEndWarning(for activity: DeviceActivityName) { super.intervalWillEndWarning(for: activity); ProtectionShared.apply() }
}
