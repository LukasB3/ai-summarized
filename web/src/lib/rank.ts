import type { Story } from './types'

// How stories are ordered and how heavy each one is set. Both come from the
// numbers the worker stores: impact, fit and the score built from them.

// Impact as a word. The steps are the anchors the scoring prompt gives the
// model, and the worker tells the briefing the same words from the same steps
// (worker/src/rank.ts): the two lists must agree.
export const IMPACT_LEVELS = [
  { from: 90, name: 'field-changing' },
  { from: 70, name: 'major' },
  { from: 40, name: 'notable' },
  { from: 0, name: 'minor' },
] as const

export type Level = (typeof IMPACT_LEVELS)[number]['name']

export const levelOf = (impact: number): Level => IMPACT_LEVELS.find((level) => impact >= level.from)?.name ?? 'minor'

// As written under a story's block.
export const LEVEL_NAMES: Record<Level, string> = { minor: 'Minor', notable: 'Notable', major: 'Major', 'field-changing': 'Field-changing' }

// A level is drawn as a block of four cells, this many of them filled.
export const LEVEL_CELLS: Record<Level, number> = { minor: 1, notable: 2, major: 3, 'field-changing': 4 }

// Where each level begins, as the key to the levels says it: "below 40", "from 40".
export const LEVEL_RANGE = Object.fromEntries(
  IMPACT_LEVELS.map((level, index) => [level.name, level.from === 0 ? `below ${IMPACT_LEVELS[index - 1]?.from}` : `from ${level.from}`]),
) as Record<Level, string>

// A story of major impact or more is shown open; the others open on request.
export const opensAtFirst = (level: Level): boolean => LEVEL_CELLS[level] >= LEVEL_CELLS.major

// How many stories reached each level, the highest level first; levels nobody reached are left out.
export function levelCounts(impacts: number[]): { level: Level; count: number }[] {
  return IMPACT_LEVELS.map(({ name }) => ({ level: name, count: impacts.filter((impact) => levelOf(impact) === name).length })).filter((entry) => entry.count > 0)
}

// What a list can be ordered by. The score is the default.
export const RANK_KEYS = ['score', 'impact', 'fit'] as const
export type RankKey = (typeof RANK_KEYS)[number]
export const RANK_NAMES: Record<RankKey, string> = { score: 'Score', impact: 'Impact', fit: 'Fit' }

export interface Ranked {
  story: Story
  rank: number
  level: Level
}

// Highest first by the chosen number. Equal stories fall back to score, then
// impact, then the older story, so the order is the same on every page load
// and on the server and in the browser.
const order =
  (key: RankKey) =>
  (a: Story, b: Story): number =>
    b[key] - a[key] || b.score - a.score || b.impact - a.impact || a.id - b.id

// By score, a field-changing story leads whatever its fit: a breakthrough
// outside the reader's interests is still the first thing to know. By impact
// or by fit, the number alone decides.
export function rankBy(stories: Story[], key: RankKey): Ranked[] {
  const sorted = [...stories].sort(order(key))
  const leading = key === 'score' ? sorted.filter((story) => levelOf(story.impact) === 'field-changing') : []
  const rest = sorted.filter((story) => !leading.includes(story))
  return [...leading, ...rest].map((story, index) => ({ story, rank: index + 1, level: levelOf(story.impact) }))
}

// A long day shows its first stories and folds the rest away; a day barely
// longer than that is shown whole, since a button that reveals two more
// stories is worse than the two stories.
export const SHOWN_AT_FIRST = 12
const FOLD_ABOVE = 15

export const shownAtFirst = (count: number): number => (count > FOLD_ABOVE ? SHOWN_AT_FIRST : count)

// The stories a week is remembered for: those with a score of 70 or more or
// at least major impact. A quiet week still gets its five best, and no week
// lists more than ten.
export const WEEK_TOP = { score: 70, impact: 70, atLeast: 5, atMost: 10 }

export function weekTop(stories: Story[]): Story[] {
  const sorted = [...stories].sort(order('score'))
  const strong = sorted.filter((story) => story.score >= WEEK_TOP.score || story.impact >= WEEK_TOP.impact)
  const others = sorted.filter((story) => !strong.includes(story))
  const chosen = [...strong, ...others.slice(0, Math.max(0, WEEK_TOP.atLeast - strong.length))]
  return chosen.slice(0, WEEK_TOP.atMost)
}
