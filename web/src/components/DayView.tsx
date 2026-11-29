import Link from 'next/link'
import type { DayPage } from '@/lib/data'
import { berlinOffset, clock, count, counted, longDay, mediumDay, numericDay, weekday } from '@/lib/format'
import { RUN_TIME } from '@/lib/site'
import { Band } from './Band'
import { LevelKey } from './LevelBlock'
import { StoryList } from './StoryList'
import { Summary } from './Summary'

// The direction a step between days goes in.
function StepArrow({ to }: { to: 'left' | 'right' }) {
  return (
    <svg className="step-arrow" data-to={to} viewBox="0 0 12 12" aria-hidden="true" focusable="false">
      <path d="M2 6h8M6 2l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="square" />
    </svg>
  )
}

// A day. In the frame: the date, what the day's run did, and the key to the
// levels. Then the headline and the summary, then directly every story in
// ranked order (StoryList sets the list beside them on a wide screen).
// `stale` is set on the front page when the newest digest is older than it
// should be.
export function DayView({ page, stale }: { page: DayPage; stale?: boolean }) {
  const { day, digest, stories, run, previous, next } = page

  return (
    <main>
      <Band aside={<LevelKey />}>
        {/* After a run the worker waits for this element with the new day in it (worker/src/site.ts). */}
        <p className="band-title">
          <time dateTime={day}>
            <span aria-hidden="true">{numericDay(day)}</span>
            <span className="sr-only">{longDay(day)}</span>
          </time>
        </p>
        <ul className="band-facts">
          <li aria-hidden="true">{weekday(day)}</li>
          {run && (
            <>
              <li>
                Issued {clock(run.finished_at)} Berlin ({berlinOffset(run.finished_at)})
              </li>
              <li>
                {counted(run.sources_read, 'source', 'sources')} read{run.sources_failed > 0 && `, ${count(run.sources_failed)} failed`}
              </li>
              {run.entries_seen !== null && <li>{counted(run.entries_seen, 'entry', 'entries')} seen</li>}
              {run.entries_new !== null && <li>{count(run.entries_new)} new</li>}
            </>
          )}
          <li>{counted(stories.length, 'story', 'stories')}</li>
        </ul>
      </Band>

      <StoryList stories={stories}>
        {stale && (
          <p className="notice mb-6">
            The newest digest is from {longDay(day)}. A new one is written every morning at {RUN_TIME}; today&rsquo;s is not here yet.
          </p>
        )}
        {digest ? (
          <>
            <h1 id="briefing" className="headline">
              {digest.headline}
            </h1>
            <Summary summary={digest.summary} overview={digest.overview} stories={stories} />
          </>
        ) : (
          <>
            <h1 id="briefing" className="headline">
              {counted(stories.length, 'story', 'stories')}
            </h1>
            <p className="notice mt-5">No briefing was written for this day. The stories are in the list.</p>
          </>
        )}
      </StoryList>

      <div className="sheet">
        <nav className="step" aria-label="Other days">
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
      </div>
    </main>
  )
}
