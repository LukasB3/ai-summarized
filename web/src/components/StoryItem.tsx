import type { CSSProperties } from 'react'
import { linkTarget, outletsOf, safeHref } from '@/lib/format'
import { headlineWeight, LEVEL_NAMES, type Ranked } from '@/lib/rank'
import { CATEGORY_NAMES } from '@/lib/types'
import { ExternalLink } from './ExternalLink'
import { Meter } from './Meter'

const MAX_OUTLETS = 8

// One story: the headline, its numbers, what happened, why it matters, and who
// reported it. The headline and the outlets lead to the sources.
//   showDay  adds the date, for lists that span days
//   uniform  sets every headline in one size, for lists that are not ordered by
//            importance; the weight still follows impact
//   rest     marks a story beyond the first ones of a long day (see StoryList)
// No hooks here: the day's list renders this in the browser, the week and the
// search on the server.
export function StoryItem({ ranked, showDay, uniform, rest }: { ranked: Ranked; showDay?: string; uniform?: boolean; rest?: boolean }) {
  const { story, rank, level } = ranked
  const primary = safeHref(story.links[0]?.url ?? '')
  const named = outletsOf(story.links)
  const outlets = named.slice(0, MAX_OUTLETS)
  const more = named.length - outlets.length
  const style = { '--weight': headlineWeight(story.impact), '--rank': rank } as CSSProperties

  return (
    <li id={`s-${story.id}`} className="story" data-level={level} data-uniform={uniform ? '' : undefined} data-rest={rest ? '' : undefined} style={style}>
      <span className="rank" aria-label={`Rank ${rank}`}>
        {rank}
      </span>
      <h3 className="headline">{primary ? <ExternalLink href={primary}>{story.title}</ExternalLink> : story.title}</h3>
      <div className="facts">
        <span className="category">{CATEGORY_NAMES[story.category]}</span>
        {/* The impact as a word, set as a tag so it is seen before the numbers are read. */}
        <span className="level" data-level={level}>
          {LEVEL_NAMES[level]}
          <span className="sr-only"> impact</span>
        </span>
        <Meter label="Impact" value={story.impact} kind="impact" />
        <Meter label="Fit" value={story.fit} kind="fit" />
        <span>
          Score <b>{story.score}</b>
        </span>
        {showDay && <span>{showDay}</span>}
      </div>
      <p className="summary">{story.summary}</p>
      {story.why_it_matters && (
        <p className="why">
          <b>Why it matters.</b> {story.why_it_matters}
        </p>
      )}
      {outlets.length > 0 && (
        <p className="reported">
          Reported by{' '}
          {outlets.map((link, index) => {
            const href = safeHref(linkTarget(link, story.links))
            const separator = index === 0 ? '' : index === outlets.length - 1 && more === 0 ? ' and ' : ', '
            return (
              <span key={`${link.source}-${link.url}`}>
                {separator}
                {href ? <ExternalLink href={href}>{link.name}</ExternalLink> : link.name}
              </span>
            )
          })}
          {more > 0 && ` and ${more} more`}
        </p>
      )}
    </li>
  )
}
