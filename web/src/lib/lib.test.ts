import assert from 'node:assert/strict'
import { test } from 'node:test'
import { berlinDay, clock, count, counted, dayAndTime, excerpt, firstSource, isDay, isWeek, linkTarget, listing, longDay, mediumDay, monthOf, numericDay, outletsOf, safeHref, weekday, weekName, weekRange } from './format'
import { heldAt } from './hold'
import { LEVEL_CELLS, LEVEL_RANGE, levelCounts, levelOf, opensAtFirst, rankBy, shownAtFirst, weekTop } from './rank'
import type { Story, StoryLink } from './types'

const story = (id: number, impact: number, fit: number, score: number, links: StoryLink[] = []): Story => ({
  id, day: '2026-11-22', title: `Story ${id}`, summary: '', why_it_matters: '', category: 'models', tags: [], impact, fit, coverage: 0, score,
  links, source_count: 1,
})

test('days and weeks are validated before they reach the database', () => {
  assert.equal(isDay('2026-11-22'), true)
  for (const bad of ['2026-13-01', '2026-02-30', '2026-1-1', 'today', '2026-11-22T00:00', '']) assert.equal(isDay(bad), false, bad)
  assert.equal(isWeek('2026-W47'), true)
  for (const bad of ['2026-W00', '2026-W54', '2026-47', '2026-W4', '']) assert.equal(isWeek(bad), false, bad)
})

test('dates read the same whatever zone the server is in', () => {
  assert.equal(longDay('2026-11-22'), 'Sunday 22 November 2026')
  assert.equal(mediumDay('2026-11-22'), 'Sun 22 Nov')
  assert.equal(monthOf('2026-11-01'), 'November 2026')
  assert.equal(weekName('2026-W07'), 'Week 7')
  assert.equal(weekRange('2026-11-16', '2026-11-22'), '16 to 22 November 2026')
  assert.equal(weekRange('2026-11-30', '2026-12-06'), '30 November to 6 December 2026')
  assert.equal(berlinDay(new Date('2026-11-22T23:30:00Z')), '2026-11-23')
})

test('moments are given as Central European clock times, in winter and in summer', () => {
  assert.equal(dayAndTime('2026-11-23T05:55:10Z'), '23 Nov, 06:55')
  assert.equal(dayAndTime('2026-07-01T04:58:00Z'), '1 Jul, 06:58')
  assert.equal(dayAndTime('2026-11-22T23:05:00Z'), '23 Nov, 00:05')
})

test('lists read as a sentence', () => {
  assert.equal(listing([]), '')
  assert.equal(listing(['A']), 'A')
  assert.equal(listing(['A', 'B']), 'A and B')
  assert.equal(listing(['A', 'B', 'C']), 'A, B and C')
})

test('only web addresses become links', () => {
  assert.equal(safeHref('https://example.com/a'), 'https://example.com/a')
  assert.equal(safeHref('javascript:alert(1)'), null)
  assert.equal(safeHref('data:text/html,x'), null)
  assert.equal(safeHref(''), null)
})

test('a community post links to its discussion when the article is already listed', () => {
  const article: StoryLink = { source: 'openai', name: 'OpenAI', title: 't', url: 'https://openai.com/x' }
  const post: StoryLink = { source: 'hn', name: 'Hacker News', title: 't', url: 'https://openai.com/x', discussion: 'https://news.ycombinator.com/item?id=1' }
  assert.equal(linkTarget(post, [article, post]), 'https://news.ycombinator.com/item?id=1')
  // Alone, the post is the only way to the article.
  assert.equal(linkTarget(post, [post]), 'https://openai.com/x')
  assert.equal(linkTarget(article, [article, post]), 'https://openai.com/x')
})

test('an outlet with two reports on one event is named once', () => {
  const link = (source: string, url: string): StoryLink => ({ source, name: source, title: 't', url })
  const named = outletsOf([link('verge', 'https://a'), link('decoder', 'https://b'), link('decoder', 'https://c'), link('hn', 'https://a')])
  assert.deepEqual(named.map((entry) => [entry.source, entry.url]), [['verge', 'https://a'], ['decoder', 'https://b'], ['hn', 'https://a']])
})

const ids = (list: { story: Story }[] | Story[]): number[] => list.map((entry) => ('story' in entry ? entry.story.id : entry.id))

test('impact has four names, at the steps the scoring prompt uses', () => {
  assert.deepEqual([0, 39, 40, 69, 70, 89, 90, 100].map(levelOf), ['minor', 'minor', 'notable', 'notable', 'major', 'major', 'field-changing', 'field-changing'])
})

test('by score, a field-changing story leads whatever its fit; a major one does not', () => {
  const ranked = rankBy([story(1, 60, 95, 80), story(2, 92, 10, 59), story(3, 88, 20, 61), story(4, 30, 30, 30), story(5, 60, 95, 80)], 'score')
  assert.deepEqual(ids(ranked), [2, 1, 5, 3, 4])
  assert.deepEqual(ranked.map((entry) => entry.rank), [1, 2, 3, 4, 5])
  assert.deepEqual(ranked.map((entry) => entry.level), ['field-changing', 'notable', 'notable', 'major', 'minor'])
})

test('by impact or by fit, that number alone decides, and equal stories keep one order', () => {
  const stories = [story(1, 60, 95, 80), story(2, 92, 10, 59), story(3, 88, 20, 61), story(4, 60, 30, 48), story(5, 60, 95, 80)]
  assert.deepEqual(ids(rankBy(stories, 'impact')), [2, 3, 1, 5, 4])
  assert.deepEqual(ids(rankBy(stories, 'fit')), [1, 5, 4, 3, 2])
  // The same answer whatever order the stories arrive in: the server and the browser must agree.
  assert.deepEqual(ids(rankBy([...stories].reverse(), 'impact')), [2, 3, 1, 5, 4])
  assert.deepEqual(rankBy(stories, 'fit').map((entry) => entry.rank), [1, 2, 3, 4, 5])
})

test('a long day shows twelve stories at first, a day barely longer is shown whole', () => {
  assert.equal(shownAtFirst(9), 9)
  assert.equal(shownAtFirst(15), 15)
  assert.equal(shownAtFirst(16), 12)
  assert.equal(shownAtFirst(45), 12)
})

test('a week lists its strong stories, at least five and at most ten', () => {
  // Two strong by score, one by impact alone; the two next best fill up to five.
  const quiet = [story(1, 58, 88, 75), story(2, 58, 88, 72), story(3, 72, 20, 53), story(4, 55, 80, 66), story(5, 50, 80, 64), story(6, 50, 70, 60), story(7, 20, 20, 20)]
  assert.deepEqual(ids(weekTop(quiet)), [1, 2, 3, 4, 5])
  // A week with fewer than five stories lists what it has, and is never empty.
  assert.deepEqual(ids(weekTop([story(1, 30, 30, 30), story(2, 20, 20, 20)])), [1, 2])
  assert.deepEqual(weekTop([]), [])
  // Twelve strong stories: the ten best by score.
  const loud = Array.from({ length: 12 }, (_, n) => story(n + 1, 60, 90, 90 - n))
  assert.deepEqual(ids(weekTop(loud)), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
  // Exactly at the line counts.
  assert.deepEqual(ids(weekTop([story(1, 40, 40, 70), story(2, 70, 0, 42), ...[3, 4, 5, 6].map((id) => story(id, 40, 40, 69 - id))])), [1, 2, 3, 4, 5])
})

test('a level is one to four cells, says where it begins, and opens a story from major upward', () => {
  assert.deepEqual(LEVEL_CELLS, { minor: 1, notable: 2, major: 3, 'field-changing': 4 })
  assert.deepEqual(LEVEL_RANGE, { 'field-changing': 'from 90', major: 'from 70', notable: 'from 40', minor: 'below 40' })
  assert.deepEqual((['minor', 'notable', 'major', 'field-changing'] as const).map(opensAtFirst), [false, false, true, true])
})

test('the masthead sets the date in numbers, the time as a Central European clock time, and counts with their noun', () => {
  assert.equal(numericDay('2026-11-26'), '26.11.2026')
  assert.equal(weekday('2026-11-26'), 'Thursday')
  assert.equal(clock('2026-11-26T05:57:14.61+00:00'), '06:57')
  assert.equal(clock('2026-07-01T04:58:00Z'), '06:58')
  assert.equal(count(3307), '3,307')
  assert.equal(counted(1, 'story', 'stories'), '1 story')
  assert.equal(counted(3307, 'entry', 'entries'), '3,307 entries')
})

test('the words of a summary lead to the first source of their story', () => {
  const link = (source: string, name: string, url: string): StoryLink => ({ source, name, title: 't', url })
  assert.equal(firstSource(story(1, 50, 50, 50, [link('google', 'Google Research', 'https://research.google/blog/x'), link('verge', 'The Verge', 'https://www.theverge.com/x')])), 'https://research.google/blog/x')
  assert.equal(firstSource(story(5, 50, 50, 50, [link('decoder', 'The Decoder', 'javascript:alert(1)')])), null)
  assert.equal(firstSource(story(6, 50, 50, 50, [])), null)
})

test('a day or a week counts its stories by level, the highest first', () => {
  assert.deepEqual(levelCounts([95, 72, 70, 40, 39, 0]), [
    { level: 'field-changing', count: 1 },
    { level: 'major', count: 2 },
    { level: 'notable', count: 1 },
    { level: 'minor', count: 2 },
  ])
  assert.deepEqual(levelCounts([55, 41]), [{ level: 'notable', count: 2 }])
  assert.deepEqual(levelCounts([]), [])
})

test('a description is cut at a word', () => {
  assert.equal(excerpt('Short text.'), 'Short text.')
  const long = 'A sentence about models, tools and agents. '.repeat(8).trim()
  const cut = excerpt(long)
  assert.ok(cut.length <= 201, String(cut.length))
  assert.ok(cut.endsWith('…'))
  assert.ok(!/[\s,.]…$/.test(cut), cut)
  assert.ok(long.startsWith(cut.slice(0, -1)))
})

test('the briefing is held beside the list: whole, or from its summary, or from the first line that leaves its end in view', () => {
  // A briefing 762 high under a strip 30 high: a headline, then a summary of 19 lines of 30 from 178 on, the second paragraph 14 further down.
  const lines = [...Array.from({ length: 10 }, (_, at) => 178 + at * 30), ...Array.from({ length: 9 }, (_, at) => 492 + at * 30)]
  const at = (room: number) => heldAt({ room, bar: 30, height: 762, lead: 178, lines })
  // All of it fits: 18 under the strip, as far as 24 from the bottom of the window.
  assert.equal(at(950), 48)
  assert.equal(at(834), 48)
  // One less and the headline goes under the strip; the summary begins where the headline did.
  assert.equal(at(833), 48 - 178)
  assert.equal(at(656), 48 - 178)
  // The summary no longer fits with a gap: its first line stands at the strip's edge.
  assert.equal(at(655), 30 - 178)
  // Lower still, it begins at the first line that leaves the end in view: here the fourth, and across the paragraphs the twelfth.
  assert.equal(at(560), 30 - 268)
  assert.equal(at(300), 30 - 522)
  // Not one line fits: it is not held.
  assert.equal(at(80), null)
  // Without a summary there is only the whole.
  assert.equal(heldAt({ room: 500, bar: 30, height: 400, lead: null, lines: [] }), 48)
  assert.equal(heldAt({ room: 400, bar: 30, height: 400, lead: null, lines: [] }), null)
})
