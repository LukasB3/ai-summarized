export const CATEGORIES = ['models', 'tools', 'research', 'safety', 'business', 'policy', 'other'] as const
export type Category = (typeof CATEGORIES)[number]

export const CATEGORY_NAMES: Record<Category, string> = {
  models: 'Models',
  tools: 'Tools',
  research: 'Research',
  safety: 'Safety',
  business: 'Business',
  policy: 'Policy',
  other: 'Other',
}

export interface StoryLink {
  source: string
  name: string
  title: string
  url: string
  discussion?: string
  points?: number
}

export interface Story {
  id: number
  day: string
  title: string
  summary: string
  why_it_matters: string
  category: Category
  tags: string[]
  impact: number
  fit: number
  coverage: number
  score: number
  links: StoryLink[]
  source_count: number
}

// A piece of the summary of a day or a week: plain text, or the words that name a development
// together with the story they come from.
export interface Piece {
  text: string
  story_id?: number
}

export interface Digest {
  day: string
  headline: string
  // The summary as one plain text. Digests written before the summary had links have only this.
  overview: string
  // The summary as paragraphs of pieces; empty for those older digests.
  summary: Piece[][]
  updated_at: string
}

// What the daily run of a day did, for the masthead (database function run_facts).
// The two counts of entries are missing for a run that did not record them.
export interface RunFacts {
  finished_at: string
  sources_read: number
  sources_failed: number
  entries_seen: number | null
  entries_new: number | null
}

// One line of the archive: a day that has stories, with its briefing's headline if one was written.
export interface DayEntry {
  day: string
  story_count: number
  headline: string | null
  // The impact of each of its stories, highest first.
  impacts: number[]
}

export interface Review {
  week: string
  week_start: string
  week_end: string
  headline: string
  // The summary as one plain text. Reviews written before the summary had links have only this.
  overview: string
  // The summary as paragraphs of pieces; empty for those older reviews.
  summary: Piece[][]
}

export interface WeekEntry {
  week: string
  week_start: string
  week_end: string
  headline: string
  // The impact of every story of the week.
  impacts: number[]
}

export interface SourceStatus {
  id: string
  name: string
  site_url: string
  category: 'lab' | 'press' | 'community' | 'people' | 'research' | 'releases'
  enabled: boolean
  last_ok_at: string | null
  failures: number
}
