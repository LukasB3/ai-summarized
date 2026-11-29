import type { SourceCategory } from './sources.js'

// The final score of a story. Impact and fit come from the model; coverage is
// counted here from who reported it.

export interface Outlet {
  sourceId: string
  // The source's id, or the name several sources of one company share.
  publisher: string
  category: SourceCategory
  weight: number
  points: number
}

// Impact as a word. The steps are the anchors the scoring prompt gives the
// model (stages/summarise.ts), and the site shows the same words from the same
// steps (web/src/lib/rank.ts): the two lists must agree.
export const IMPACT_LEVELS = [
  { from: 90, name: 'field-changing' },
  { from: 70, name: 'major' },
  { from: 40, name: 'notable' },
  { from: 0, name: 'minor' },
] as const

export type ImpactLevel = (typeof IMPACT_LEVELS)[number]['name']

export const impactLevel = (impact: number): ImpactLevel => IMPACT_LEVELS.find((level) => impact >= level.from)?.name ?? 'minor'

const clampInt = (value: number, low: number, high: number): number => Math.min(high, Math.max(low, Math.round(value)))

export const clampScore = (value: number): number => (Number.isFinite(value) ? clampInt(value, 0, 100) : 0)

// 0 to 10 points for a story that several independent outlets report, or that
// practitioners pass around. One outlet gives nothing; each doubling of the
// weighted outlet count adds 3. A company's own channels (its news page, its
// blog, its release notes) are one outlet, with the highest of their weights:
// a company saying something twice is not coverage. Hacker News points add up
// to 3, upvotes on a daily paper up to 2.
export function coverageBonus(outlets: Outlet[]): number {
  const bySource = new Map<string, Outlet>()
  for (const outlet of outlets) {
    const known = bySource.get(outlet.sourceId)
    if (!known || outlet.points > known.points) bySource.set(outlet.sourceId, outlet)
  }
  const byPublisher = new Map<string, number>()
  let community = 0
  for (const outlet of bySource.values()) {
    byPublisher.set(outlet.publisher, Math.max(byPublisher.get(outlet.publisher) ?? 0, outlet.weight))
    if (outlet.sourceId === 'hn') community += outlet.points >= 600 ? 3 : outlet.points >= 300 ? 2 : outlet.points >= 100 ? 1 : 0
    if (outlet.sourceId === 'hf-papers') community += outlet.points >= 150 ? 2 : outlet.points >= 50 ? 1 : 0
  }
  let weight = 0
  for (const share of byPublisher.values()) weight += share
  const breadth = weight > 1 ? 3 * Math.log2(weight) : 0
  return clampInt(breadth + community, 0, 10)
}

export function finalScore(impact: number, fit: number, coverage: number, weights: { impact: number; fit: number }): number {
  return clampScore(weights.impact * impact + weights.fit * fit + coverage)
}
