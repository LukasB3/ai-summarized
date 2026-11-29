// This file reads the environment when it loads and belongs to the server. If
// a component that runs in the browser ever imported it, the build fails here
// instead of the page failing there.
import 'server-only'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { WEEK_TOP, weekTop } from './rank'
import { SAMPLE_DIGESTS, SAMPLE_REVIEW, SAMPLE_SOURCES, SAMPLE_STORIES, sampleRun } from './sample'
import type { DayEntry, Digest, Review, RunFacts, SourceStatus, Story, WeekEntry } from './types'

// Everything the pages read. The site only ever reads, with the publishable
// key, what the database's row-level security opens to everyone. Pages are
// rebuilt at most every few minutes, so these queries run rarely.

const STORY_COLUMNS = 'id, day, title, summary, why_it_matters, category, tags, impact, fit, coverage, score, links, source_count'

const url = process.env.SUPABASE_URL
const key = process.env.SUPABASE_PUBLISHABLE_KEY

// Without a database the development server shows sample data. A production
// build without one is a mistake and must not go live looking fine.
const useSample = !url || !key
if (useSample && process.env.NODE_ENV === 'production' && process.env.ALLOW_SAMPLE_DATA !== '1') {
  throw new Error('SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY are not set')
}

let client: SupabaseClient | null = null
const db = (): SupabaseClient => (client ??= createClient(url as string, key as string, { auth: { persistSession: false, autoRefreshToken: false } }))

function must<T>(result: { data: T | null; error: { message: string } | null }, what: string): T {
  if (result.error) throw new Error(`could not read ${what}: ${result.error.message}`)
  return result.data as T
}

const byScore = (a: Story, b: Story): number => b.score - a.score || a.id - b.id

// --- days --------------------------------------------------------------------

export async function days(): Promise<DayEntry[]> {
  if (useSample) {
    return SAMPLE_DIGESTS.map((digest) => ({ day: digest.day, story_count: SAMPLE_STORIES.filter((story) => story.day === digest.day).length, headline: digest.headline, impacts: SAMPLE_STORIES.filter((story) => story.day === digest.day).map((story) => story.impact).sort((a, b) => b - a) }))
  }
  return must(await db().from('days').select('day, story_count, headline, impacts').order('day', { ascending: false }).limit(1000), 'the list of days') as DayEntry[]
}

export interface DayPage {
  day: string
  digest: Digest | null
  stories: Story[]
  // What the day's run did; null for a day without a recorded run.
  run: RunFacts | null
  previous: string | null
  next: string | null
}

// The figures of the day's run, for the masthead. They are an extra: a day
// without a run, or a failed request, loses that line and nothing else.
async function runFacts(day: string): Promise<RunFacts | null> {
  try {
    const { data, error } = await db().rpc('run_facts', { of_day: day })
    if (error) throw new Error(error.message)
    const facts = (data as RunFacts[] | null)?.[0]
    return facts && typeof facts.finished_at === 'string' && typeof facts.sources_read === 'number' ? facts : null
  } catch (problem) {
    console.error(`could not read the run of ${day}: ${problem instanceof Error ? problem.message : 'unknown'}`)
    return null
  }
}

export async function dayPage(day: string): Promise<DayPage | null> {
  if (useSample) {
    const stories = SAMPLE_STORIES.filter((story) => story.day === day).sort(byScore)
    if (stories.length === 0) return null
    const all = SAMPLE_DIGESTS.map((digest) => digest.day).sort()
    const index = all.indexOf(day)
    return { day, digest: SAMPLE_DIGESTS.find((digest) => digest.day === day) ?? null, stories, run: sampleRun(day), previous: all[index - 1] ?? null, next: all[index + 1] ?? null }
  }
  const [stories, digest, previous, next, run] = await Promise.all([
    db().from('stories').select(STORY_COLUMNS).eq('day', day).order('score', { ascending: false }).order('id', { ascending: true }).limit(300),
    db().from('digests').select('day, headline, overview, summary, updated_at').eq('day', day).maybeSingle(),
    db().from('days').select('day').lt('day', day).order('day', { ascending: false }).limit(1),
    db().from('days').select('day').gt('day', day).order('day', { ascending: true }).limit(1),
    runFacts(day),
  ])
  const list = must(stories, 'the stories') as Story[]
  if (list.length === 0) return null
  return {
    day,
    digest: must(digest, 'the briefing') as Digest | null,
    stories: list,
    run,
    previous: (must(previous, 'the previous day') as { day: string }[])[0]?.day ?? null,
    next: (must(next, 'the next day') as { day: string }[])[0]?.day ?? null,
  }
}

export async function latestDay(): Promise<string | null> {
  if (useSample) return SAMPLE_DIGESTS[0]?.day ?? null
  return (must(await db().from('days').select('day').order('day', { ascending: false }).limit(1), 'the latest day') as { day: string }[])[0]?.day ?? null
}

// --- weeks -------------------------------------------------------------------

// A week with the impacts of its stories, taken from its days.
const withImpacts = (week: Omit<WeekEntry, 'impacts'>, all: DayEntry[]): WeekEntry => ({
  ...week,
  impacts: all.filter((entry) => entry.day >= week.week_start && entry.day <= week.week_end).flatMap((entry) => entry.impacts),
})

export async function weeks(): Promise<WeekEntry[]> {
  if (useSample) return [withImpacts(SAMPLE_REVIEW, await days())]
  const [list, all] = await Promise.all([db().from('reviews').select('week, week_start, week_end, headline').order('week', { ascending: false }).limit(300), days()])
  return (must(list, 'the list of weeks') as Omit<WeekEntry, 'impacts'>[]).map((week) => withImpacts(week, all))
}

export interface WeekPage {
  review: Review
  // The stories the summary's links lead to.
  linked: Story[]
  // The week's most important stories, best first.
  top: Story[]
}

const linkedIds = (review: Review): number[] => [...new Set(review.summary.flatMap((paragraph) => paragraph.flatMap((piece) => (piece.story_id === undefined ? [] : [piece.story_id]))))]

export async function weekPage(week: string): Promise<WeekPage | null> {
  if (useSample) {
    if (week !== SAMPLE_REVIEW.week) return null
    const ofWeek = SAMPLE_STORIES.filter((story) => story.day >= SAMPLE_REVIEW.week_start && story.day <= SAMPLE_REVIEW.week_end)
    return { review: SAMPLE_REVIEW, linked: SAMPLE_STORIES, top: weekTop(ofWeek) }
  }
  const review = must(await db().from('reviews').select('week, week_start, week_end, headline, overview, summary').eq('week', week).maybeSingle(), 'the review') as Review | null
  if (!review) return null
  const ofWeek = () => db().from('stories').select(STORY_COLUMNS).gte('day', review.week_start).lte('day', review.week_end)
  const best = (stories: ReturnType<typeof ofWeek>) => stories.order('score', { ascending: false }).order('id', { ascending: true }).limit(WEEK_TOP.atMost)
  const ids = linkedIds(review)
  // Everything weekTop can choose from: the week's best by score, and its
  // stories of major impact, which a low fit can keep out of the first list.
  const [linked, byScore, heavy] = await Promise.all([
    ids.length > 0 ? db().from('stories').select(STORY_COLUMNS).in('id', ids) : Promise.resolve({ data: [], error: null }),
    best(ofWeek()),
    best(ofWeek().gte('impact', WEEK_TOP.impact)),
  ])
  const candidates = new Map([...(must(byScore, 'the best stories of the week') as Story[]), ...(must(heavy, 'the major stories of the week') as Story[])].map((story) => [story.id, story]))
  return {
    review,
    linked: must(linked, 'the stories of the review') as Story[],
    top: weekTop([...candidates.values()]),
  }
}

// --- search ------------------------------------------------------------------

export const MAX_QUERY_LENGTH = 200
export const MAX_RESULTS = 40

export interface Found {
  // Stories that contain words of the question, the best match first.
  worded: Story[]
  // Stories found by meaning alone: about the same thing, in other words.
  related: Story[]
}

// The question as a vector, from the edge function that also made the stories'
// vectors (supabase/functions/embed). The function sleeps when nobody has
// searched for a while and then needs a moment to wake, so the search waits
// this long and otherwise goes on with the words alone.
const VECTOR_WAIT_MS = 1500

async function askEmbed(input: string, waitMs: number): Promise<number[] | null> {
  const response = await fetch(`${url}/functions/v1/embed`, {
    method: 'POST',
    // The key goes in `apikey`; the region keeps the words in Frankfurt, next to the database.
    headers: { apikey: key as string, 'Content-Type': 'application/json', 'x-region': 'eu-central-1' },
    body: JSON.stringify({ input }),
    signal: AbortSignal.timeout(waitMs),
    cache: 'no-store',
  })
  if (!response.ok) throw new Error(`the embed function answered ${response.status}`)
  const vector = ((await response.json()) as { embeddings?: unknown[] }).embeddings?.[0]
  return Array.isArray(vector) && vector.length > 0 ? (vector as number[]) : null
}

async function questionVector(q: string): Promise<number[] | null> {
  try {
    return await askEmbed(q, VECTOR_WAIT_MS)
  } catch (problem) {
    // The reason, for the server's log; never the words that were searched for.
    console.error(`search without meaning: ${problem instanceof Error ? problem.message : 'no vector'}`)
    return null
  }
}

// Wakes the function while the reader is still typing: called when the search
// page is opened without a question. Nothing depends on the answer.
export async function wakeSearch(): Promise<void> {
  if (useSample) return
  await askEmbed('wake', 10_000).catch(() => null)
}

export async function search(query: string): Promise<Found> {
  const q = query.trim().slice(0, MAX_QUERY_LENGTH)
  if (!q) return { worded: [], related: [] }
  if (useSample) {
    // A stand-in for the database's search: stories that contain more of the words come first.
    const words = q.toLowerCase().split(/\s+/)
    const hits = (story: Story): number => words.filter((word) => `${story.title} ${story.summary} ${story.tags.join(' ')}`.toLowerCase().includes(word)).length
    return { worded: SAMPLE_STORIES.filter((story) => hits(story) > 0).sort((a, b) => hits(b) - hits(a) || byScore(a, b)), related: [] }
  }
  const vector = await questionVector(q)
  // The function (supabase/migrations/0006_search_by_meaning.sql) lists the stories found by
  // their words first, by how much of the question they cover, then those found by meaning alone.
  const rows = must(await db().rpc('search_stories', { q, max_results: MAX_RESULTS, ...(vector ? { q_embedding: JSON.stringify(vector) } : {}) }), 'the search results') as (Story & { by_meaning?: boolean })[]
  return { worded: rows.filter((row) => !row.by_meaning), related: rows.filter((row) => row.by_meaning) }
}

// --- sources -----------------------------------------------------------------

export async function sources(): Promise<SourceStatus[]> {
  if (useSample) return SAMPLE_SOURCES
  return must(await db().from('sources').select('id, name, site_url, category, enabled, last_ok_at, failures').eq('enabled', true).order('name', { ascending: true }).limit(200), 'the sources') as SourceStatus[]
}
