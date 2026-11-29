// On a wide screen the briefing stays beside the list while the list runs.
// This says where: the distance from the top of the window to the top of the
// briefing, for `position: sticky`. A briefing taller than the window is held
// further up, so that its end is in view and its beginning is under the strip.
// StoryList measures, the style sheet holds.

/** Between the strip and what is held under it, in px. */
export const HOLD_GAP = 18
/** Left free at the bottom of the window, in px. */
export const HOLD_FOOT = 24

// All lengths in px.
//   room    the height of the window
//   bar     the height of the strip, which stays at the top of the window
//   height  the height of the briefing
//   lead    from the top of the briefing to where its summary begins, null when it has none
//   lines   from the top of the briefing to each line of the summary, the first line first
// Tried in this order, and the first that leaves the end of the briefing in view is taken:
//   1. all of it, under the strip
//   2. the summary from its first line; the headline is under the strip
//   3. the summary from a later line, the earliest that fits. The line stands at the
//      strip's edge, because a gap would show the end of the line before it.
// null when not even one line fits: the briefing then moves with the page.
export function heldAt({ room, bar, height, lead, lines }: { room: number; bar: number; height: number; lead: number | null; lines: readonly number[] }): number | null {
  const endInView = (from: number, at: number) => height - from <= room - at - HOLD_FOOT
  if (endInView(0, bar + HOLD_GAP)) return bar + HOLD_GAP
  if (lead !== null && endInView(lead, bar + HOLD_GAP)) return bar + HOLD_GAP - lead
  const line = lines.find((top) => endInView(top, bar))
  return line === undefined ? null : bar - line
}
