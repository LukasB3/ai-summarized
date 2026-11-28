import Link from 'next/link'
import type { DayPage } from '@/lib/data'
import { clockTime, longDay, mediumDay } from '@/lib/format'
import { RUN_TIME } from '@/lib/site'
import { SourceLinks } from './SourceLinks'
import { StoryList } from './StoryList'

// A day: the briefing, then every story in ranked order. `stale` is set on the
// front page when the newest digest is older than it should be.
export function DayView({ page, stale }: { page: DayPage; stale?: boolean }) {
  const { day, digest, stories, previous, next } = page
  const byId = new Map(stories.map((story) => [story.id, story]))

  return (
    <main className="page day">
      {stale && (
        <p className="notice mt-6">
          The newest digest is from {longDay(day)}. A new one is written every morning at {RUN_TIME}; today&rsquo;s is not here yet.
        </p>
      )}

      <section className="pt-8 pb-10" aria-labelledby="briefing">
        {/* After a run the worker waits for this element with the new day in it (worker/src/site.ts). */}
        <p className="briefing-date">
          <time dateTime={day}>{longDay(day)}</time>
        </p>
        {digest ? (
          <>
            <h1 id="briefing" className="briefing-headline">
              {digest.headline}
            </h1>
            <p className="briefing-overview">{digest.overview}</p>
            {digest.points.length > 0 && (
              <ul className="points">
                {digest.points.map((point) => {
                  // The title jumps to the story in the list below; the sources line leaves the site.
                  const target = point.story_ids.find((id) => byId.has(id))
                  return (
                    <li key={point.title} className="point">
                      <h2 className="point-title">{target === undefined ? point.title : <a href={`#s-${target}`}>{point.title}</a>}</h2>
                      <p className="point-text">{point.text}</p>
                      <SourceLinks ids={point.story_ids} stories={byId} />
                    </li>
                  )
                })}
              </ul>
            )}
            <p className="quiet mt-6">
              {stories.length} {stories.length === 1 ? 'story' : 'stories'}, chosen from {digest.item_count} new entries. Written at {clockTime(digest.updated_at)} Central European Time.
            </p>
          </>
        ) : (
          <>
            <h1 id="briefing" className="briefing-headline">
              {stories.length} {stories.length === 1 ? 'story' : 'stories'}
            </h1>
            <p className="notice mt-5">No briefing was written for this day. The stories are below.</p>
          </>
        )}
      </section>

      <section aria-labelledby="stories">
        <StoryList stories={stories} />
      </section>

      <nav className="step mt-10 border-t border-line pt-5" aria-label="Other days">
        <span>{previous && <Link href={`/d/${previous}`}>Earlier: {mediumDay(previous)}</Link>}</span>
        <span>{next && <Link href={`/d/${next}`}>Later: {mediumDay(next)}</Link>}</span>
      </nav>
    </main>
  )
}
