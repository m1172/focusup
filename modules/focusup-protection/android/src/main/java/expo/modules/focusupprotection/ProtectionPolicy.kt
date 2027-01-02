package expo.modules.focusupprotection

import android.content.Context
import android.graphics.Color
import org.json.JSONObject
import org.json.JSONArray
import java.util.Calendar

object ProtectionPolicy {
  val packages = mapOf("instagram" to "com.instagram.android", "youtube" to "com.google.android.youtube", "tiktok" to "com.zhiliaoapp.musically", "snapchat" to "com.snapchat.android", "x" to "com.twitter.android", "facebook" to "com.facebook.katana", "linkedin" to "com.linkedin.android", "reddit" to "com.reddit.frontpage")
  /** Regional builds of the same app, mapped to their platform (TikTok ships as "trill" in parts of Asia). */
  val packageAliases = mapOf("com.ss.android.ugc.trill" to "tiktok")
  fun platformFor(packageName: String?): String? = packageName?.let { name -> packages.entries.firstOrNull { it.value == name }?.key ?: packageAliases[name] }
  fun preferences(context: Context) = context.getSharedPreferences("focusup_protection", Context.MODE_PRIVATE)
  fun plan(context: Context): JSONObject = try { JSONObject(preferences(context).getString("plan", "{}") ?: "{}") } catch (_: Exception) { JSONObject() }
  private fun strings(array: JSONArray?): Set<String> = if (array == null) emptySet() else (0 until array.length()).map { array.optString(it) }.toSet()
  private fun minute(value: String): Int { val parts = value.split(":").mapNotNull { it.toIntOrNull() }; return if (parts.size == 2) parts[0] * 60 + parts[1] else -1 }
  private fun routineActive(routine: JSONObject, platform: String, now: Long): Boolean {
    if (!routine.optBoolean("enabled") || !strings(routine.optJSONArray("apps")).contains(platform) || strings(routine.optJSONArray("allowedApps")).contains(platform)) return false
    val start = minute(routine.optString("start"))
    val end = minute(routine.optString("end"))
    if (start < 0 || end < 0 || start == end) return false
    val days = routine.optJSONArray("weekdays") ?: return false
    val daySet = (0 until days.length()).map { days.optInt(it) }.toSet()
    val calendar = Calendar.getInstance().apply { timeInMillis = now }
    val day = calendar.get(Calendar.DAY_OF_WEEK) - 1
    val currentMinute = calendar.get(Calendar.HOUR_OF_DAY) * 60 + calendar.get(Calendar.MINUTE)
    return if (start < end) daySet.contains(day) && currentMinute >= start && currentMinute < end else (daySet.contains(day) && currentMinute >= start) || (daySet.contains((day + 6) % 7) && currentMinute < end)
  }
  private fun day(now: Long): String { val c = Calendar.getInstance().apply { timeInMillis = now }; return "%04d-%02d-%02d".format(c.get(Calendar.YEAR), c.get(Calendar.MONTH) + 1, c.get(Calendar.DAY_OF_MONTH)) }
  private val resetApps = setOf("instagram", "youtube", "tiktok")

  private fun usageWindow(plan: JSONObject, platform: String, now: Long): String {
    if (platform !in resetApps) return day(now)
    val reset = plan.optJSONObject("reset") ?: return day(now)
    val switchAt = reset.optLong("switchAt")
    val minute = reset.optInt(if (now < switchAt) "previous" else "minute").coerceIn(0, 1439)
    val local = Calendar.getInstance().apply { timeInMillis = now }
    fun boundary(offset: Int): Long {
      val date = (local.clone() as Calendar).apply { add(Calendar.DATE, offset) }
      val time = Calendar.getInstance().apply {
        clear()
        set(date.get(Calendar.YEAR), date.get(Calendar.MONTH), date.get(Calendar.DAY_OF_MONTH), minute / 60, minute % 60)
      }.timeInMillis
      // Use the first occurrence of a repeated local time, like the in-app clock.
      val zone = local.timeZone
      val offset = zone.getOffset(time)
      val earlierOffset = zone.getOffset(time - 86_400_000)
      val earlier = time - (earlierOffset - offset)
      return if (earlier < time && zone.getOffset(earlier) == earlierOffset) earlier else time
    }
    val start = if (boundary(0) <= now) boundary(0) else boundary(-1)
    val effectiveStart = maxOf(start, if (now < switchAt) reset.optLong("startAt") else switchAt)
    if (minute == 0 && effectiveStart == start) return day(now)
    return effectiveStart.toString()
  }

  /** Foreground seconds in an original app today; counted only for apps that have a daily limit. */
  fun usedSeconds(context: Context, platform: String, now: Long = System.currentTimeMillis()): Long = preferences(context).getLong("usage.${usageWindow(plan(context), platform, now)}.$platform", 0L)
  fun addUsage(context: Context, platform: String, seconds: Long, now: Long = System.currentTimeMillis()) {
    val plan = plan(context)
    if (plan.optJSONObject("dailyLimits")?.has(platform) != true) return
    val window = usageWindow(plan, platform, now)
    val prefs = preferences(context)
    val key = "usage.$window.$platform"
    val editor = prefs.edit().putLong(key, prefs.getLong(key, 0L) + seconds)
    // Keep only today's counters.
    prefs.all.keys.filter { it.startsWith("usage.") && it.endsWith(".$platform") && it != key }.forEach { editor.remove(it) }
    editor.apply()
  }
  fun limitReached(context: Context, platform: String, now: Long = System.currentTimeMillis()): Boolean {
    val minutes = plan(context).optJSONObject("dailyLimits")?.optInt(platform, 0) ?: 0
    return minutes > 0 && usedSeconds(context, platform, now) >= minutes * 60L
  }
  fun shouldBlock(context: Context, platform: String, now: Long = System.currentTimeMillis()): Boolean {
    val plan = plan(context)
    val routines = plan.optJSONArray("routines") ?: JSONArray()
    for (index in 0 until routines.length()) {
      val routine = routines.optJSONObject(index) ?: continue
      if (routine.optBoolean("strict") && routineActive(routine, platform, now)) return true
    }
    val strict = plan.optJSONObject("strict")
    val hard = strict != null && strict.optDouble("endsAt") > now && strings(strict.optJSONArray("platforms")).contains(platform)
    val focus = plan.optJSONObject("focus")
    val distracted = strings(plan.optJSONArray("jailed")).contains(platform) ||
      (focus != null && focus.optDouble("endsAt") > now && strings(focus.optJSONArray("platforms")).contains(platform))
    val post = plan.optJSONObject("temporary")?.optString("kind") == "post"
    if (distracted && !(post && !hard && temporaryActive(plan, platform, now))) return true
    if (temporaryActive(plan, platform, now)) return post && hard
    if (hard) return true
    // Feeds-only apps stay usable; only their short-video screen is left (see blocksFeed).
    if (strings(plan.optJSONArray("baseline")).contains(platform) && !strings(plan.optJSONArray("feedsOnly")).contains(platform)) return true
    if (limitReached(context, platform, now)) return true
    for (index in 0 until routines.length()) {
      val routine = routines.optJSONObject(index) ?: continue
      if (routineActive(routine, platform, now)) return true
    }
    return false
  }

  private fun temporaryActive(plan: JSONObject, platform: String, now: Long): Boolean {
    val temporary = plan.optJSONObject("temporary") ?: return false
    return temporary.optString("platform") == platform && temporary.optDouble("endsAt") > now
  }

  /**
   * True when the real app is open as usual but its short-video screen (Reels, Shorts) must be left.
   * Only for apps in `feedsOnly`; whole-app blocking (schedules, sleep, limits, Hard Mode) is checked first.
   */
  fun blocksFeed(context: Context, platform: String, now: Long = System.currentTimeMillis()): Boolean {
    val plan = plan(context)
    if (!strings(plan.optJSONArray("feedsOnly")).contains(platform) || !strings(plan.optJSONArray("baseline")).contains(platform)) return false
    return !temporaryActive(plan, platform, now) && !shouldBlock(context, platform, now)
  }

  /** View IDs of the app's short-video screen; IDs of other apps are ignored. */
  fun feedScreens(context: Context, platform: String): List<String> {
    val prefix = (packages[platform] ?: return emptyList()) + ":id/"
    return strings(plan(context).optJSONObject("feedScreens")?.optJSONArray(platform)).filter { it.startsWith(prefix) && it.length < 200 }
  }

  /** A Reels/Shorts button to cover: its own view ID, or its bar's ID plus its place among the bar's tappable items. */
  data class FeedButton(val id: String, val child: Int, val light: Int, val dark: Int)
  private val colourPattern = Regex("^#[0-9A-Fa-f]{6}$")
  private fun colour(value: String, fallback: Int): Int = if (colourPattern.matches(value)) runCatching { Color.parseColor(value) }.getOrDefault(fallback) else fallback
  /** Buttons to cover in the app's bottom bar; IDs of other apps are ignored. */
  fun feedButtons(context: Context, platform: String): List<FeedButton> {
    val prefix = (packages[platform] ?: return emptyList()) + ":id/"
    val list = plan(context).optJSONObject("feedButtons")?.optJSONArray(platform) ?: return emptyList()
    return (0 until minOf(list.length(), 4)).mapNotNull { index ->
      val item = list.optJSONObject(index) ?: return@mapNotNull null
      val id = item.optString("id")
      if (!id.startsWith(prefix) || id.length >= 200) return@mapNotNull null
      FeedButton(id, item.optInt("child", -1).coerceIn(-1, 11), colour(item.optString("light"), Color.WHITE), colour(item.optString("dark"), Color.BLACK))
    }
  }

  /** Whether TikTok's tab bar was found in the installed version. Asked again after every update of the app. */
  private fun versionOf(context: Context, packageName: String): String = runCatching { context.packageManager.getPackageInfo(packageName, 0).versionName }.getOrNull() ?: ""
  fun tabBarSeen(context: Context, packageName: String): Boolean = versionOf(context, packageName).let { it.isNotEmpty() && preferences(context).getString("tabBar.$packageName", "") == it }
  fun markTabBarSeen(context: Context, packageName: String) { if (!tabBarSeen(context, packageName)) preferences(context).edit().putString("tabBar.$packageName", versionOf(context, packageName)).apply() }

  fun feedNotice(context: Context): String = plan(context).optString("feedNotice").take(120)
}
