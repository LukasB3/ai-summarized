import type { Metadata } from 'next'
import { after } from 'next/server'
import { StoryItem } from '@/components/StoryItem'
import { type Found, MAX_QUERY_LENGTH, MAX_RESULTS, search, wakeSearch } from '@/lib/data'
import { mediumDay } from '@/lib/format'
import { levelOf } from '@/lib/rank'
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
    // Ordered by how well a story answers, not by importance: one size for all. The number is the place in this list.
    <StoryItem key={story.id} ranked={{ story, rank: index + 1, level: levelOf(story.impact) }} showDay={mediumDay(story.day)} uniform />
  )

  return (
    <main className="page py-10">
      <h1 className="page-title">Search</h1>
      <form action="/search" method="get" role="search" className="field mt-6 max-w-xl">
        <label htmlFor="q" className="sr-only">
          Search all stories
        </label>
        <input id="q" name="q" type="search" defaultValue={query} maxLength={MAX_QUERY_LENGTH} placeholder="Was there something about …" autoComplete="off" required />
        <button type="submit">Search</button>
      </form>
      <p className="quiet mt-2 max-w-xl">
        Ask a question or type a few words: a model, a company, a topic. Stories that cover more of what you asked come first, then a few that are about
        the same thing in other words. A phrase in quotes must appear as written; a minus before a word excludes it.
      </p>

      {failed && <p className="notice mt-8">The search could not be run just now. Try again in a moment.</p>}
      {query && !failed && (
        <section className="mt-8" aria-live="polite">
          <h2 className="section-title pb-3">
            {worded.length === 0
              ? related.length === 0
                ? `Nothing found for “${query}”`
                : `No story contains the words of “${query}”`
              : worded.length >= MAX_RESULTS
                ? `The ${MAX_RESULTS} best matches for “${query}”`
                : `${worded.length} ${worded.length === 1 ? 'story' : 'stories'} for “${query}”`}
          </h2>
          {worded.length === 0 && related.length === 0 && <p className="prose-text">Try fewer or different words. Only stories that made it into a digest can be found.</p>}
          {worded.length > 0 && <ol className="stories">{worded.map(item)}</ol>}
          {related.length > 0 && (
            <>
              <div className={worded.length > 0 ? 'list-head mt-6' : undefined}>
                <h2 className="section-title">Related by meaning</h2>
                <p className="quiet basis-full">These do not contain your words but are about something close to them. Such matches are looser than the ones by word.</p>
              </div>
              <ol className="stories">{related.map((story, index) => item(story, worded.length + index))}</ol>
            </>
          )}
        </section>
      )}
    </main>
  )
}
