import type { Metadata } from 'next'
import { after } from 'next/server'
import { Band } from '@/components/Band'
import { StoryItem } from '@/components/StoryItem'
import { type Found, MAX_QUERY_LENGTH, MAX_RESULTS, search, wakeSearch } from '@/lib/data'
import { mediumDay } from '@/lib/format'
import { levelOf, opensAtFirst } from '@/lib/rank'
import type { Story } from '@/lib/types'

export const metadata: Metadata = { title: 'Search', description: 'Search every story the digest has published.', alternates: { canonical: '/search' }, robots: { index: false } }

type Props = { searchParams: Promise<{ q?: string | string[] }> }

export default async function Search({ searchParams }: Props) {
  const { q } = await searchParams
  const query = (Array.isArray(q) ? q[0] : q)?.trim().slice(0, MAX_QUERY_LENGTH) ?? ''
  // A request to the database fails now and then for no reason that lasts, so
  // one failure is tried again before the reader is told. The log gets the
  // reason, never the words that were searched for.
  const attempt = async (): Promise<Found | null> => {
    try {
      return await search(query)
    } catch (problem) {
      console.error(problem instanceof Error ? problem.message : 'the search failed')
      return null
    }
  }
  const found = query ? ((await attempt()) ?? (await attempt())) : { worded: [], related: [] }
  const failed = found === null
  const { worded, related } = found ?? { worded: [], related: [] }
  // The page was opened to search: have the part that understands meaning ready by the time the question is typed.
  if (!query) after(wakeSearch)
  const item = (story: Story, index: number) => (
    // Ordered by how well a story answers, not by importance. The number is the place in this list.
    <StoryItem key={story.id} ranked={{ story, rank: index + 1, level: levelOf(story.impact) }} showDay={mediumDay(story.day)} open={opensAtFirst(levelOf(story.impact))} />
  )

  return (
    <main>
      <Band>
        <h1 className="band-title">Search</h1>
        <form action="/search" method="get" role="search" className="field">
          <label htmlFor="q" className="sr-only">
            Search all stories
          </label>
          <input id="q" name="q" type="search" defaultValue={query} maxLength={MAX_QUERY_LENGTH} placeholder="Was there something about …" autoComplete="off" required />
          <button type="submit">Search</button>
        </form>
        <p className="band-text">Finds stories by their words and, through vector search, by their meaning.</p>
      </Band>

      <div className="sheet plain" aria-live="polite">
        {failed && <p className="notice text-column">The search could not be run just now. Try again in a moment.</p>}
        {query && !failed && (
          <>
            <h2 className="group-title as-written">
              {worded.length === 0
                ? related.length === 0
                  ? `Nothing found for “${query}”`
                  : `No story contains the words of “${query}”`
                : worded.length >= MAX_RESULTS
                  ? `The ${MAX_RESULTS} best matches for “${query}”`
                  : `${worded.length} ${worded.length === 1 ? 'story' : 'stories'} for “${query}”`}
            </h2>
            {worded.length === 0 && related.length === 0 && <p className="prose-text mt-3">Try fewer or different words. Only stories that made it into a digest can be found.</p>}
            {worded.length > 0 && <ol className="stories results">{worded.map(item)}</ol>}
            {related.length > 0 && (
              <>
                {worded.length > 0 && <h2 className="group-title">Related by meaning</h2>}
                <p className="quiet group-note text-column">These do not contain your words but are about something close to them. Such matches are looser than the ones by word.</p>
                <ol className="stories results">{related.map((story, index) => item(story, worded.length + index))}</ol>
              </>
            )}
          </>
        )}
      </div>
    </main>
  )
}
