import Link from 'next/link'
import type { DayPage } from '@/lib/data'
import { longDay, mediumDay } from '@/lib/format'
import { RUN_TIME } from '@/lib/site'
import { StoryList } from './StoryList'
import { Summary } from './Summary'

// The direction a step between days goes in.
function StepArrow({ to }: { to: 'left' | 'right' }) {
  return (
    <svg className="step-arrow" data-to={to} viewBox="0 0 12 12" aria-hidden="true" focusable="false">
      <path d="M2 6h8M6.5 2.5 10 6l-3.5 3.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

// A day: the summary, then directly every story in ranked order. `stale` is
// set on the front page when the newest digest is older than it should be.
export function DayView({ page, stale }: { page: DayPage; stale?: boolean }) {
  const { day, digest, stories, previous, next } = page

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
            <Summary summary={digest.summary} overview={digest.overview} stories={stories} />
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
        {/* Newer days to the left, older ones to the right. */}
        <span>
          {next && (
            <Link href={`/d/${next}`}>
              <StepArrow to="left" />
              Later: {mediumDay(next)}
            </Link>
          )}
        </span>
        <span>
          {previous && (
            <Link href={`/d/${previous}`}>
              Earlier: {mediumDay(previous)}
              <StepArrow to="right" />
            </Link>
          )}
        </span>
      </nav>
    </main>
  )
}
