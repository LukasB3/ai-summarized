import type { CSSProperties } from 'react'
import { linkTarget, outletsOf, safeHref } from '@/lib/format'
import type { Ranked } from '@/lib/rank'
import { CATEGORY_NAMES } from '@/lib/types'
import { ExternalLink } from './ExternalLink'
import { LevelBlock } from './LevelBlock'

const MAX_OUTLETS = 8

// One story as a row: its level as a block, its rank, its title, and one line
// of facts. The title leads to the source. The line of facts opens the rest in
// place: the summary, why it matters, and who reported it. It is a <details>,
// so it opens without scripts.
//   showDay   adds the date, for lists that span days
//   rest      marks a story beyond the first ones of a long day (see StoryList)
//   open      whether the rest is shown
//   onToggle  told when the reader opens or closes it
//   onPoint   told when the pointer enters or leaves the row
// No hooks here, and a handler is only attached when one is given: the day's
// list renders this in the browser, the search on the server.
export function StoryItem({
  ranked,
  showDay,
  rest,
  open,
  onToggle,
  onPoint,
}: {
  ranked: Ranked
  showDay?: string
  rest?: boolean
  open?: boolean
  onToggle?: (open: boolean) => void
  onPoint?: (pointed: boolean) => void
}) {
  const { story, rank, level } = ranked
  const primary = safeHref(story.links[0]?.url ?? '')
  const named = outletsOf(story.links)
  const outlets = named.slice(0, MAX_OUTLETS)
  const more = named.length - outlets.length
  // Each row has a name of its own, so that ranking the list again can move it to its new place.
  const style = { viewTransitionName: `row-${story.id}` } as CSSProperties

  return (
    <li
      id={`s-${story.id}`}
      className="row"
      data-level={level}
      data-rest={rest ? '' : undefined}
      style={style}
      onPointerEnter={onPoint ? () => onPoint(true) : undefined}
      onPointerLeave={onPoint ? () => onPoint(false) : undefined}
    >
      <LevelBlock level={level} />
      <span className="no">
        <span className="sr-only">Rank </span>
        {rank}
      </span>
      <div>
        <h3 className="title">{primary ? <ExternalLink href={primary}>{story.title}</ExternalLink> : story.title}</h3>
        <details className="more" open={open} onToggle={onToggle ? (event) => onToggle(event.currentTarget.open) : undefined}>
          <summary className="facts">
            <span>{CATEGORY_NAMES[story.category]}</span>
            <span>
              Impact <b>{story.impact}</b>
            </span>
            <span>
              Fit <b>{story.fit}</b>
            </span>
            <span>
              Score <b>{story.score}</b>
            </span>
            {named[0] && (
              <span>
                {named[0].name}
                {named.length > 1 && ` +${named.length - 1}`}
              </span>
            )}
            {showDay && <span>{showDay}</span>}
            <span className="state">
              <span className="when-closed">Open</span>
              <span className="when-open">Close</span>
              <span className="sr-only"> the summary</span>
            </span>
          </summary>
          <div className="body">
            <p>{story.summary}</p>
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
          </div>
        </details>
      </div>
    </li>
  )
}
