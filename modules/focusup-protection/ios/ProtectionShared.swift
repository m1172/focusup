import Foundation
import FamilyControls
import ManagedSettings
import DeviceActivity

struct ProtectionRoutine: Codable {
  let id: String
  let enabled: Bool
  let start: String
  let end: String
  let weekdays: [Int]
  let apps: [String]
  let allowedApps: [String]?
  let strict: Bool?
}
struct ProtectionInterval: Codable { let startedAt: Double; let endsAt: Double; let platforms: [String] }
struct TemporaryWindow: Codable { let platform: String; let startedAt: Double; let endsAt: Double; let kind: String? }
struct LimitReset: Codable { let minute: Int; let previous: Int?; let switchAt: Double?; let startAt: Double? }
struct ProtectionPlan: Codable {
  let schemaVersion: Int
  let locale: String
  let liveActivity: Bool
  let baseline: [String]
  /// Website domains per platform; absent in plans written by older app versions.
  let websites: [String: [String]]?
  let adultFilter: Bool?
  /// OwnMinute cannot be deleted while this is on.
  let uninstallProtection: Bool?
  /// Minutes a day per platform; reaching one blocks that app until midnight.
  let dailyLimits: [String: Int]?
  let reset: LimitReset?
  let focus: ProtectionInterval?
  let jailed: [String]?
  let routines: [ProtectionRoutine]
  let strict: ProtectionInterval?
  let temporary: TemporaryWindow?
}

enum ProtectionShared {
  static var defaults: UserDefaults? {
    guard let group = Bundle.main.object(forInfoDictionaryKey: "FocusUpAppGroup") as? String else { return nil }
    return UserDefaults(suiteName: group)
  }
  static let store = ManagedSettingsStore(named: .init("focusup"))
  static func plan() -> ProtectionPlan? {
    guard let data = defaults?.data(forKey: "plan") else { return nil }
    return try? JSONDecoder().decode(ProtectionPlan.self, from: data)
  }
  static func selection(_ platform: String) -> FamilyActivitySelection {
    guard let data = defaults?.data(forKey: "selection.\(platform)"), let selection = try? JSONDecoder().decode(FamilyActivitySelection.self, from: data) else { return FamilyActivitySelection(includeEntireCategory: true) }
    return selection
  }
  static func minutes(_ clock: String) -> Int { let parts = clock.split(separator: ":").compactMap { Int($0) }; return parts.count == 2 ? parts[0] * 60 + parts[1] : -1 }
  static func active(_ routine: ProtectionRoutine, at date: Date) -> Bool {
    guard routine.enabled else { return false }
    let c = Calendar.current.dateComponents([.weekday, .hour, .minute], from: date)
    let day = (c.weekday ?? 1) - 1, minute = (c.hour ?? 0) * 60 + (c.minute ?? 0)
    let start = minutes(routine.start), end = minutes(routine.end)
    guard start >= 0, end >= 0, start != end else { return false }
    if start < end { return routine.weekdays.contains(day) && minute >= start && minute < end }
    return (minute >= start && routine.weekdays.contains(day)) || (minute < end && routine.weekdays.contains((day + 6) % 7))
  }
  static func dayKey(_ date: Date = Date()) -> String {
    let c = Calendar.current.dateComponents([.year, .month, .day], from: date)
    return String(format: "%04d-%02d-%02d", c.year ?? 0, c.month ?? 0, c.day ?? 0)
  }
  static func resetMinute(_ plan: ProtectionPlan, at date: Date) -> Int {
    let reset = plan.reset
    let minute = date.timeIntervalSince1970 * 1000 < (reset?.switchAt ?? 0) ? reset?.previous : reset?.minute
    return min(1439, max(0, minute ?? 0))
  }

  static let resetApps: Set<String> = ["instagram", "youtube", "tiktok"]

  static func limitWindowKey(_ plan: ProtectionPlan, platform: String, at date: Date) -> String {
    guard resetApps.contains(platform) else { return dayKey(date) }
    let minute = resetMinute(plan, at: date)
    let calendar = Calendar.current
    func boundary(_ day: Date) -> Date {
      calendar.date(bySettingHour: minute / 60, minute: minute % 60, second: 0,
        of: day, matchingPolicy: .nextTimePreservingSmallerComponents) ?? day
    }
    let today = calendar.startOfDay(for: date)
    let start = boundary(today) <= date ? boundary(today) : boundary(calendar.date(byAdding: .day, value: -1, to: today) ?? today)
    let switchAt = plan.reset?.switchAt ?? 0
    let effectiveStart = date.timeIntervalSince1970 * 1000 < switchAt ? plan.reset?.startAt ?? 0 : switchAt
    if start.timeIntervalSince1970 * 1000 < effectiveStart { return "\(dayKey(Date(timeIntervalSince1970: effectiveStart / 1000))).\(effectiveStart)" }
    return dayKey(start)
  }

  /// Platforms whose daily limit was reached today (written by the monitor extension).
  static func limitReached(at date: Date = Date()) -> Set<String> {
    guard let plan = plan(), let limits = plan.dailyLimits else { return [] }
    return Set(limits.compactMap { platform, limit in
      let key = "limitReached.\(platform)"
      guard defaults?.string(forKey: key) == limitWindowKey(plan, platform: platform, at: date) else { return nil }
      let reached = defaults?.integer(forKey: key + ".minutes") ?? 0
      return reached == 0 || reached >= limit ? platform : nil
    })
  }
  static func platforms(at date: Date = Date()) -> Set<String> {
    guard let plan = plan() else { return [] }
    var result = Set(plan.baseline).union(limitReached(at: date))
    for routine in plan.routines where active(routine, at: date) { result.formUnion(Set(routine.apps).subtracting(routine.allowedApps ?? [])) }
    let now = date.timeIntervalSince1970 * 1000
    if let strict = plan.strict, strict.endsAt > now { result.formUnion(strict.platforms) }
    var distracted = Set(plan.jailed ?? [])
    if let focus = plan.focus, focus.endsAt > now { distracted.formUnion(focus.platforms) }
    result.formUnion(distracted)
    if let temporary = plan.temporary, temporary.endsAt > now {
      let hard = plan.strict.map { $0.endsAt > now && $0.platforms.contains(temporary.platform) } ?? false
      let canOpen = temporary.kind == "post" ? !hard : !distracted.contains(temporary.platform)
      if canOpen { result.remove(temporary.platform) }
    }
    for routine in plan.routines where routine.strict == true && active(routine, at: date) { result.formUnion(Set(routine.apps).subtracting(routine.allowedApps ?? [])) }
    return result
  }
  static func apply() {
    guard AuthorizationCenter.shared.authorizationStatus == .approved else { store.clearAllSettings(); return }
    var applications = Set<ApplicationToken>(), categories = Set<ActivityCategoryToken>(), domains = Set<WebDomainToken>()
    for platform in platforms() {
      let selected = selection(platform)
      applications.formUnion(selected.applicationTokens); categories.formUnion(selected.categoryTokens); domains.formUnion(selected.webDomainTokens)
    }
    let allowedApplications = selection("__allowed").applicationTokens
    // Opaque Apple tokens never leave the App Group or enter the JS/analytics bridge.
    applications.subtract(allowedApplications)
    store.shield.applications = applications.isEmpty ? nil : applications
    store.shield.applicationCategories = categories.isEmpty ? nil : .specific(categories, except: allowedApplications)
    store.shield.webDomains = domains.isEmpty ? nil : domains
    applyWebFilter()
    store.application.denyAppRemoval = plan()?.uninstallProtection == true ? true : nil
  }

  /// Blocks each platform's website in Safari and other browsers, unless that platform has temporary access.
  /// Apple's adult filter (`.auto`) also blocks the listed domains, so one policy covers both switches.
  static func applyWebFilter(at date: Date = Date()) {
    guard let plan = plan() else { store.webContent.blockedByFilter = nil; return }
    let now = date.timeIntervalSince1970 * 1000
    let open = plan.temporary.flatMap { $0.endsAt > now ? $0.platform : nil }
    var blocked = Set<WebDomain>()
    for (platform, list) in plan.websites ?? [:] where platform != open {
      for domain in list.prefix(10) { blocked.insert(WebDomain(domain: domain)) }
    }
    if plan.adultFilter == true { store.webContent.blockedByFilter = .auto(blocked) }
    else if !blocked.isEmpty { store.webContent.blockedByFilter = .specific(blocked) }
    else { store.webContent.blockedByFilter = nil }
  }
  static func register(_ plan: ProtectionPlan, at date: Date = Date()) throws {
    let center = DeviceActivityCenter()
    var needed = Set<DeviceActivityName>()
    func monitor(_ name: String, _ schedule: DeviceActivitySchedule, events: [DeviceActivityEvent.Name: DeviceActivityEvent] = [:]) throws {
      let activity = DeviceActivityName(name)
      needed.insert(activity)
      // Reapplying Post mode or a shield must not restart a daily usage monitor.
      if center.schedule(for: activity) != schedule || center.events(for: activity) != events {
        try center.startMonitoring(activity, during: schedule, events: events)
      }
    }
    for (index, routine) in plan.routines.enumerated() where routine.enabled {
      let start = minutes(routine.start), end = minutes(routine.end)
      let length = (end - start + 1440) % 1440
      guard start >= 0, end >= 0, length >= 15 else { throw NSError(domain: "FocusUp", code: 15) }
      try monitor("focusup.routine.\(index)", DeviceActivitySchedule(intervalStart: DateComponents(hour: start / 60, minute: start % 60), intervalEnd: DateComponents(hour: end / 60, minute: end % 60), repeats: true))
    }

    let calendar = Calendar.current
    let components: Set<Calendar.Component> = [.year, .month, .day, .hour, .minute, .second]
    func parts(_ seconds: Double) -> DateComponents {
      calendar.dateComponents(components, from: Date(timeIntervalSince1970: seconds))
    }
    let now = date.timeIntervalSince1970 * 1000
    func registerInterval(_ name: String, _ start: Double, _ end: Double) throws {
      guard end > now, end - start <= 7 * 24 * 60 * 60 * 1000 else { return }
      let startSecond = floor(start / 1000)
      let endSecond = ceil(end / 1000)
      let scheduledEnd = max(endSecond, startSecond + 900)
      let warning = scheduledEnd > endSecond ? DateComponents(second: Int(scheduledEnd - endSecond)) : nil
      try monitor(name, DeviceActivitySchedule(intervalStart: parts(startSecond), intervalEnd: parts(scheduledEnd), repeats: false, warningTime: warning))
    }

    let minute = resetMinute(plan, at: date)
    let before = (minute + 1439) % 1440
    let start = DateComponents(hour: minute / 60, minute: minute % 60, second: 0)
    let end = DateComponents(hour: before / 60, minute: before % 60, second: 59)
    let switchAt = plan.reset?.switchAt ?? 0
    let effectiveStart = now < switchAt ? plan.reset?.startAt ?? 0 : switchAt
    let switchDate = Date(timeIntervalSince1970: effectiveStart / 1000)
    let today = calendar.startOfDay(for: date)
    let currentBoundary = calendar.date(bySettingHour: minute / 60, minute: minute % 60, second: 0,
      of: today, matchingPolicy: .nextTimePreservingSmallerComponents) ?? today
    let lastBoundary = currentBoundary > date ? calendar.date(byAdding: .day, value: -1, to: currentBoundary) ?? today : currentBoundary
    let nextBoundary = currentBoundary > date ? currentBoundary : calendar.date(byAdding: .day, value: 1, to: currentBoundary) ?? date

    for (platform, limit) in plan.dailyLimits ?? [:] where limit > 0 {
      let selected = selection(platform)
      guard !selected.applicationTokens.isEmpty || !selected.categoryTokens.isEmpty else { continue }
      let event: DeviceActivityEvent
      if #available(iOS 17.4, *) {
        event = DeviceActivityEvent(applications: selected.applicationTokens, categories: selected.categoryTokens,
          webDomains: selected.webDomainTokens, threshold: DateComponents(minute: limit), includesPastActivity: true)
      } else {
        event = DeviceActivityEvent(applications: selected.applicationTokens, categories: selected.categoryTokens,
          webDomains: selected.webDomainTokens, threshold: DateComponents(minute: limit))
      }
      let name = "focusup.limit.\(platform)"
      // The first window starts at the old reset and ends at the next occurrence of the new one.
      if !resetApps.contains(platform) {
        let daily = DeviceActivitySchedule(intervalStart: DateComponents(hour: 0, minute: 0),
          intervalEnd: DateComponents(hour: 23, minute: 59, second: 59), repeats: true)
        try monitor(name, daily, events: [.init("limit"): event])
      } else if switchDate > lastBoundary && nextBoundary.timeIntervalSince(switchDate) >= 900 {
        try monitor(name, DeviceActivitySchedule(intervalStart: parts(effectiveStart / 1000),
          intervalEnd: parts(nextBoundary.timeIntervalSince1970), repeats: false), events: [.init("limit"): event])
      } else {
        try monitor(name, DeviceActivitySchedule(intervalStart: start, intervalEnd: end, repeats: true), events: [.init("limit"): event])
      }
    }
    if switchAt > now && plan.dailyLimits?.keys.contains(where: resetApps.contains) == true {
      try registerInterval("focusup.limit-switch", switchAt - 900_000, switchAt)
    }
    if let focus = plan.focus, !focus.platforms.isEmpty { try registerInterval("focusup.focus", focus.startedAt, focus.endsAt) }
    if let strict = plan.strict, !strict.platforms.isEmpty { try registerInterval("focusup.strict", strict.startedAt, strict.endsAt) }
    if let temporary = plan.temporary { try registerInterval("focusup.temporary", temporary.startedAt, temporary.endsAt) }
    let obsolete = center.activities.filter { $0.rawValue.hasPrefix("focusup.") && !needed.contains($0) }
    if !obsolete.isEmpty { center.stopMonitoring(obsolete) }
  }
}
