/**
 * Whether the time in OwnMinute's browser counts right now, for Statistics, Home and daily limits. It counts for
 * every app, also one that is not added on the Protect tab: a limit must work there too.
 */
export function countsTime(view: { active: boolean; pageReady: boolean; showProtection: boolean; linkSheetVisible: boolean }): boolean {
  return view.active && view.pageReady && !view.showProtection && !view.linkSheetVisible;
}
