package expo.modules.focusupprotection

/**
 * TikTok opens on its For You feed, which is the Home tab of its bottom bar. Its view IDs are scrambled and change
 * with every version, so the bar is known by its shape: a row of equal, tappable buttons along the bottom of the
 * screen, one of them selected. Only places, "tappable" and "selected" are used, never text.
 */
object FeedTab {
  /** Apps whose short-video feed is a tab, not a screen of its own. */
  val platforms = setOf("tiktok")
  data class Item(val left: Int, val top: Int, val right: Int, val bottom: Int, val clickable: Boolean, val selected: Boolean)

  fun isBar(items: List<Item>, width: Int, height: Int): Boolean {
    if (items.size !in 4..6 || width <= 0 || height <= 0) return false
    val first = items[0]
    val even = width / items.size
    return first.bottom > height * 0.85 && first.bottom - first.top in 1..height / 8 && items.all {
      it.clickable && it.top == first.top && it.bottom == first.bottom && Math.abs((it.right - it.left) - even) <= width / 50 + 1
    }
  }

  /** The tab to open instead of the feed: the Inbox, next to last in every version. Null while another tab is open. */
  fun tabToOpen(items: List<Item>): Int? = if (items.isNotEmpty() && items[0].selected) items.size - 2 else null

  /** Whether an opened window is the app's main screen; null when the name is not a screen (a dialog, a layout). */
  fun isMainScreen(className: String?): Boolean? {
    if (className == null || !className.endsWith("Activity")) return null
    return className.endsWith(".SplashActivity") || className.endsWith(".MainActivity")
  }
}
