package expo.modules.focusupprotection
import org.junit.Assert.*
import org.junit.Test

class FeedTabTest {
  /** TikTok 48.3.3 on a 1080x2400 screen: Home, Friends, +, Inbox, Profile. */
  private fun bar(selected: Int, count: Int = 5, top: Int = 2208, bottom: Int = 2337, clickable: Boolean = true) =
    (0 until count).map { FeedTab.Item(it * 1080 / count, top, (it + 1) * 1080 / count, bottom, clickable, it == selected) }

  @Test fun readsTheTabBar() { assertTrue(FeedTab.isBar(bar(0), 1080, 2400)); assertTrue(FeedTab.isBar(bar(3), 1080, 2400)) }
  @Test fun leavesTheFeedForTheInbox() { assertEquals(3, FeedTab.tabToOpen(bar(0))) }
  @Test fun staysOnEveryOtherTab() { for (tab in 1..4) assertNull(FeedTab.tabToOpen(bar(tab))) }
  @Test fun doesNothingWhenNoTabIsSelected() { assertNull(FeedTab.tabToOpen(bar(-1))) }
  @Test fun takesNothingElseForTheBar() {
    assertFalse("too few buttons", FeedTab.isBar(bar(0, count = 3), 1080, 2400))
    assertFalse("a row higher up", FeedTab.isBar(bar(0, top = 1200, bottom = 1329), 1080, 2400))
    assertFalse("a tall row", FeedTab.isBar(bar(0, top = 1700), 1080, 2400))
    assertFalse("not tappable", FeedTab.isBar(bar(0, clickable = false), 1080, 2400))
    assertFalse("uneven buttons", FeedTab.isBar(bar(0).mapIndexed { i, b -> if (i == 0) b.copy(right = 400) else b }, 1080, 2400))
    assertFalse("two lines", FeedTab.isBar(bar(0).mapIndexed { i, b -> if (i == 4) b.copy(top = 2100) else b }, 1080, 2400))
    assertFalse("nothing", FeedTab.isBar(emptyList(), 1080, 2400))
  }
  @Test fun knowsTheMainScreenByItsName() {
    assertEquals(true, FeedTab.isMainScreen("com.ss.android.ugc.aweme.splash.SplashActivity"))
    assertEquals(true, FeedTab.isMainScreen("com.ss.android.ugc.aweme.main.MainActivity"))
    assertEquals(false, FeedTab.isMainScreen("com.ss.android.ugc.aweme.detail.ui.DetailActivity"))
    assertNull("a dialog says nothing about the screen under it", FeedTab.isMainScreen("android.app.Dialog"))
  }
}
