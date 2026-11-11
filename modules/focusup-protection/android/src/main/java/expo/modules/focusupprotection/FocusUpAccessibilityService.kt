package expo.modules.focusupprotection

import android.accessibilityservice.AccessibilityService
import android.content.Intent
import android.content.res.Configuration
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.Rect
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.PowerManager
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo
import android.view.accessibility.AccessibilityWindowInfo
import android.widget.TextView
import android.widget.Toast

class FocusUpAccessibilityService : AccessibilityService() {
  companion object { @Volatile var running = false }
  private val handler = Handler(Looper.getMainLooper())
  private var foregroundPlatform: String? = null
  private var lastShieldAt = 0L
  private var lastFeedCheckAt = 0L
  private var lastLeaveAt = 0L
  private var lastNoticeAt = 0L
  private val check = object : Runnable { override fun run() { countUsage(); enforce(); checkFeed(force = true); handler.postDelayed(this, 2000) } }
  /** Two seconds of foreground time per tick, only while the screen is on and the app is not shielded. */
  private fun countUsage() {
    val platform = foregroundPlatform ?: return
    val screenOn = (getSystemService(POWER_SERVICE) as? PowerManager)?.isInteractive ?: true
    if (screenOn && !ProtectionPolicy.shouldBlock(this, platform)) ProtectionPolicy.addUsage(this, platform, 2)
  }
  override fun onServiceConnected() { running = true; handler.post(check) }
  override fun onAccessibilityEvent(event: AccessibilityEvent?) {
    event ?: return
    if (event.eventType == AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED) {
      foregroundPlatform = ProtectionPolicy.platformFor(event.packageName?.toString())
      enforce()
      checkFeed(force = true)
      return
    }
    if (event.eventType == AccessibilityEvent.TYPE_WINDOWS_CHANGED) {
      // A keyboard, the notification shade or a dialog came or went: the cover may have to go or come back.
      if (foregroundPlatform != null || recoverForeground(null)) { enforce(); checkFeed(force = true) }
      return
    }
    // Content changes and scrolling: only inside an app whose short-video screen is blocked.
    val platform = ProtectionPolicy.platformFor(event.packageName?.toString()) ?: return
    if (foregroundPlatform == null) {
      val now = System.currentTimeMillis()
      if (now - lastFeedCheckAt < 350) return
      lastFeedCheckAt = now
      if (!recoverForeground(platform)) return
      enforce()
      checkFeed(force = true)
      return
    }
    if (platform == foregroundPlatform) checkFeed(force = false)
  }
  /**
   * The notification shade or Vaqtim's own notice can take the "open app" away without the app saying it is back.
   * If a protected app is the active window again, carry on with it.
   */
  private fun recoverForeground(expected: String?): Boolean {
    val active = ProtectionPolicy.platformFor(rootInActiveWindow?.packageName?.toString()) ?: return false
    if (expected != null && active != expected) return false
    foregroundPlatform = active
    return true
  }
  private fun enforce() {
    val platform = foregroundPlatform ?: return
    if (!ProtectionPolicy.shouldBlock(this, platform) || System.currentTimeMillis() - lastShieldAt < 1500) return
    lastShieldAt = System.currentTimeMillis()
    runCatching { startActivity(Intent(this, FocusUpShieldActivity::class.java).putExtra("platform", platform).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP)) }
  }
  /**
   * Feeds-only apps: if a Reels/Shorts screen is visible, go back so the rest of the app stays usable, and keep
   * the Reels/Shorts button of the bottom bar covered.
   * Only view IDs and positions are used; no text, messages or images are read, and nothing is stored.
   */
  private fun checkFeed(force: Boolean) {
    val platform = foregroundPlatform
    if (platform == null) { removeCover(); return }
    val now = System.currentTimeMillis()
    if (!force && now - lastFeedCheckAt < 350) return
    lastFeedCheckAt = now
    // Whole-app blocking, Post mode and breaks: nothing to close and nothing to cover.
    if (!ProtectionPolicy.blocksFeed(this, platform, now)) { removeCover(); return }
    val screens = ProtectionPolicy.feedScreens(this, platform)
    val root = if (screens.isEmpty()) null else rootInActiveWindow
    if (root == null || ProtectionPolicy.platformFor(root.packageName?.toString()) != platform) { removeCover(); return }
    val onFeed = screens.any { id -> runCatching { root.findAccessibilityNodeInfosByViewId(id).any { it.isVisibleToUser } }.getOrDefault(false) }
    if (!onFeed) { updateCover(root, platform); return }
    removeCover()
    if (now - lastLeaveAt < 800) return
    lastLeaveAt = now
    performGlobalAction(GLOBAL_ACTION_BACK)
    // Look again as soon as the app is back on its last screen, so the button is covered without waiting for the next tick.
    handler.removeCallbacks(recheck)
    handler.postDelayed(recheck, 300)
    handler.postDelayed(recheck, 700)
    val notice = ProtectionPolicy.feedNotice(this)
    if (notice.isNotEmpty() && now - lastNoticeAt > 4000) { lastNoticeAt = now; showNotice(notice) }
  }
  private val recheck = Runnable { checkFeed(force = true) }
  private var coverView: View? = null
  private val coverBounds = Rect()
  private var coverColour = 0
  private fun removeCover() {
    coverView?.let { view -> runCatching { (getSystemService(WINDOW_SERVICE) as WindowManager).removeView(view) } }
    coverView = null
  }
  private fun tappable(node: AccessibilityNodeInfo, depth: Int, into: MutableList<AccessibilityNodeInfo>) {
    for (index in 0 until node.childCount) {
      val child = node.getChild(index) ?: continue
      if (child.isClickable) into.add(child) else if (depth > 1) tappable(child, depth - 1, into)
    }
  }
  /** Where the Reels/Shorts button is on screen, or null when it is not showing or the answer looks wrong. */
  private fun feedButtonBounds(root: AccessibilityNodeInfo, button: ProtectionPolicy.FeedButton): Rect? {
    val holder = runCatching { root.findAccessibilityNodeInfosByViewId(button.id).firstOrNull { it.isVisibleToUser } }.getOrNull() ?: return null
    val node = if (button.child < 0) holder else runCatching { mutableListOf<AccessibilityNodeInfo>().also { tappable(holder, 3, it) }.getOrNull(button.child) }.getOrNull() ?: return null
    if (!node.isVisibleToUser) return null
    val bounds = Rect().also { node.getBoundsInScreen(it) }
    val metrics = resources.displayMetrics
    // Leave the bar's thin top line showing, so the line is not cut where the cover sits.
    val line = Math.ceil(1.5 * metrics.density).toInt()
    if (bounds.height() > line * 8) bounds.top += line
    // A bar button is small. Anything bigger means the ID now belongs to something else: cover nothing.
    if (bounds.isEmpty || bounds.left < 0 || bounds.top < 0 || bounds.width() > metrics.widthPixels / 2 || bounds.height() > maxOf(metrics.widthPixels, metrics.heightPixels) / 6) return null
    return bounds
  }
  /**
   * The cover is drawn above every other window, so it must go while a keyboard, the notification shade or a
   * dialog lies over the button. When the window list can't be read, nothing is covered.
   */
  private fun underAnotherWindow(root: AccessibilityNodeInfo, bounds: Rect): Boolean = runCatching {
    val all = windows
    val own = all.firstOrNull { it.id == root.windowId } ?: return@runCatching true
    val frame = Rect()
    all.any { window -> window.layer > own.layer && window.type != AccessibilityWindowInfo.TYPE_ACCESSIBILITY_OVERLAY && Rect.intersects(frame.also { window.getBoundsInScreen(it) }, bounds) }
  }.getOrDefault(true)
  /**
   * Android does not let one app remove another app's button, so the button is covered with a patch in the bar's
   * colour. The patch takes no touches and no focus: it can never get in the way of a tap, and a tap on the hidden
   * button still opens the feed, which checkFeed then closes.
   */
  private fun updateCover(root: AccessibilityNodeInfo, platform: String) {
    val dark = resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK == Configuration.UI_MODE_NIGHT_YES
    val found = ProtectionPolicy.feedButtons(this, platform).firstNotNullOfOrNull { button -> feedButtonBounds(root, button)?.let { it to if (dark) button.dark else button.light } }
    if (found == null || underAnotherWindow(root, found.first)) { removeCover(); return }
    val (bounds, colour) = found
    val manager = getSystemService(WINDOW_SERVICE) as WindowManager
    val params = WindowManager.LayoutParams(
      bounds.width(), bounds.height(),
      WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY,
      WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE or WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN or WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
      PixelFormat.OPAQUE,
    ).apply {
      gravity = Gravity.TOP or Gravity.LEFT; x = bounds.left; y = bounds.top; windowAnimations = 0
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) fitInsetsTypes = 0
    }
    val current = coverView
    if (current != null) {
      if (bounds == coverBounds && colour == coverColour) return
      current.setBackgroundColor(colour)
      if (runCatching { manager.updateViewLayout(current, params) }.isSuccess) { coverBounds.set(bounds); coverColour = colour } else removeCover()
      return
    }
    val view = View(this).apply { setBackgroundColor(colour); importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO }
    if (runCatching { manager.addView(view, params) }.isSuccess) { coverView = view; coverBounds.set(bounds); coverColour = colour }
  }
  private var noticeView: View? = null
  private val hideNotice = Runnable { removeNotice() }
  private fun removeNotice() {
    noticeView?.let { view -> runCatching { (getSystemService(WINDOW_SERVICE) as WindowManager).removeView(view) } }
    noticeView = null
  }
  /**
   * The "Reels are closed" notice, drawn by the service itself for a few seconds.
   * A Toast is not enough: Android drops it while notifications are off for Vaqtim.
   * It takes no touches and no focus, so the app underneath keeps working.
   */
  private fun showNotice(text: String) {
    handler.removeCallbacks(hideNotice)
    removeNotice()
    val metrics = resources.displayMetrics
    val dp = metrics.density
    val view = TextView(this).apply {
      this.text = text
      setTextColor(Color.WHITE)
      textSize = 15f
      gravity = Gravity.CENTER
      maxWidth = metrics.widthPixels - (48 * dp).toInt()
      setPadding((18 * dp).toInt(), (12 * dp).toInt(), (18 * dp).toInt(), (12 * dp).toInt())
      background = GradientDrawable().apply { setColor(0xF2241D3A.toInt()); cornerRadius = 22 * dp }
      importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO
    }
    val params = WindowManager.LayoutParams(
      WindowManager.LayoutParams.WRAP_CONTENT, WindowManager.LayoutParams.WRAP_CONTENT,
      WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY,
      WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE,
      PixelFormat.TRANSLUCENT,
    ).apply { gravity = Gravity.BOTTOM or Gravity.CENTER_HORIZONTAL; y = (110 * dp).toInt() }
    val shown = runCatching { (getSystemService(WINDOW_SERVICE) as WindowManager).addView(view, params) }.isSuccess
    if (shown) { noticeView = view; handler.postDelayed(hideNotice, 2800) } else Toast.makeText(this, text, Toast.LENGTH_SHORT).show()
  }
  override fun onInterrupt() { }
  override fun onDestroy() { running = false; handler.removeCallbacks(check); handler.removeCallbacks(recheck); handler.removeCallbacks(hideNotice); removeNotice(); removeCover(); super.onDestroy() }
}
