import Link from 'next/link'
import { Fragment } from 'react'
import type { DayPage } from '@/lib/data'
import { firstSource, longDay, mediumDay } from '@/lib/format'
import { RUN_TIME } from '@/lib/site'
import { ExternalLink } from './ExternalLink'
import { StoryList } from './StoryList'

// A day: the summary, then directly every story in ranked order. `stale` is
// set on the front page when the newest digest is older than it should be.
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
            {digest.summary.length > 0 ? (
              // The words that name a development lead to the source of its story.
              digest.summary.map((paragraph, index) => (
                <p key={index} className="briefing-overview">
                  {paragraph.map((piece, at) => {
                    const story = piece.story_id === undefined ? undefined : byId.get(piece.story_id)
                    const href = story ? firstSource(story) : null
                    return (
                      <Fragment key={at}>
                        {story && href ? (
                          <ExternalLink href={href} about={story.title}>
                            {piece.text}
                          </ExternalLink>
                        ) : (
                          piece.text
                        )}
                      </Fragment>
                    )
                  })}
                </p>
              ))
            ) : (
              <p className="briefing-overview">{digest.overview}</p>
            )}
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
