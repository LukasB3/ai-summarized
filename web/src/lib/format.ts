import type { Story, StoryLink } from './types'

// Days are plain 'YYYY-MM-DD' strings, weeks 'YYYY-Www'. Everything is
// formatted in UTC from the calendar date, so the server's zone never shifts a day.

const at = (day: string): Date => new Date(`${day}T00:00:00Z`)

const LONG = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
const MEDIUM = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })
const DAY_MONTH = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' })
const DAY_MONTH_YEAR = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
const MONTH_YEAR = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' })
const WEEKDAY = new Intl.DateTimeFormat('en-GB', { weekday: 'long', timeZone: 'UTC' })
const COUNT = new Intl.NumberFormat('en-GB')
const BERLIN = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit' })

export function isDay(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = at(value)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}

export const isWeek = (value: string): boolean => /^\d{4}-W(0[1-9]|[1-4]\d|5[0-3])$/.test(value)

// "Sunday 22 November 2026"
export const longDay = (day: string): string => LONG.format(at(day)).replace(',', '')
// "Sun 22 Nov"
export const mediumDay = (day: string): string => MEDIUM.format(at(day)).replace(',', '')
// "26.11.2026", the date as the masthead sets it
export const numericDay = (day: string): string => `${day.slice(8, 10)}.${day.slice(5, 7)}.${day.slice(0, 4)}`
// "Thursday"
export const weekday = (day: string): string => WEEKDAY.format(at(day))
// "November 2026", for grouping the archive
export const monthOf = (day: string): string => MONTH_YEAR.format(at(day))

// "16 to 22 November 2026", "30 November to 6 December 2026"
export function weekRange(start: string, end: string): string {
  const sameMonth = start.slice(0, 7) === end.slice(0, 7)
  const from = sameMonth ? String(at(start).getUTCDate()) : DAY_MONTH.format(at(start))
  return `${from} to ${DAY_MONTH_YEAR.format(at(end))}`
}

// "Week 47"
export const weekName = (week: string): string => `Week ${Number(week.slice(6))}`

export const berlinDay = (now: Date): string => BERLIN.format(now)

// Pages are kept for minutes and sometimes shown older than that, so a moment
// is given as a clock time, never as "5 minutes ago": that would be wrong for
// whoever reads the page later. Times are Central European, like the run.
const CLOCK = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Berlin', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })

const clockParts = (iso: string): Record<string, string> => Object.fromEntries(CLOCK.formatToParts(new Date(iso)).map((part) => [part.type, part.value]))

// "22 Nov, 06:58"
export function dayAndTime(iso: string): string {
  const { day, month, hour, minute } = clockParts(iso)
  return `${day} ${month}, ${hour}:${minute}`
}

// "06:58"
export function clock(iso: string): string {
  const { hour, minute } = clockParts(iso)
  return `${hour}:${minute}`
}

// "UTC+1" in winter, "UTC+2" in summer: where Berlin's clock stands at that moment
const OFFSET = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Berlin', timeZoneName: 'shortOffset' })
export const berlinOffset = (iso: string): string => (OFFSET.formatToParts(new Date(iso)).find((part) => part.type === 'timeZoneName')?.value ?? 'GMT+1').replace('GMT', 'UTC')

// "3,307"
export const count = (value: number): string => COUNT.format(value)

// "1 story", "45 stories", "3,307 entries"
export const counted = (value: number, one: string, many: string): string => `${count(value)} ${value === 1 ? one : many}`

// "OpenAI, The Verge and Hacker News"
export function listing(names: string[]): string {
  if (names.length <= 1) return names[0] ?? ''
  return `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`
}

// Where a link in a story's source list leads: the report itself, or for a
// community post the discussion, since its address is the article already listed.
export const linkTarget = (link: StoryLink, all: StoryLink[]): string =>
  link.discussion && all.some((other) => other !== link && other.url === link.url) ? link.discussion : link.url

// One entry per outlet for a story's "Reported by" line: an outlet that wrote
// twice about the same event is named once, with its first report.
export function outletsOf(links: StoryLink[]): StoryLink[] {
  const seen = new Set<string>()
  return links.filter((link) => !seen.has(link.source) && seen.add(link.source))
}

// Only web addresses become links, whatever the database holds.
export const safeHref = (url: string): string | null => (/^https?:\/\//i.test(url) ? url : null)

// Where a story is read first: its first report, if that is a web address.
export const firstSource = (story: Story): string | null => safeHref(story.links[0]?.url ?? '')

// A text cut at a word for a page description: search engines show about this much.
export function excerpt(text: string, max = 200): string {
  if (text.length <= max) return text
  const cut = text.slice(0, max)
  const space = cut.lastIndexOf(' ')
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).replace(/[\s,;:.]+$/, '')}…`
}
