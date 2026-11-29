import { Fragment } from 'react'
import { firstSource } from '@/lib/format'
import type { Piece, Story } from '@/lib/types'
import { ExternalLink } from './ExternalLink'

// The text on top of a day or a week. The words that name a development lead
// to the source of its story. A text written before summaries had links is
// shown from its plain form.
export function Summary({ summary, overview, stories }: { summary: Piece[][]; overview: string; stories: Story[] }) {
  if (summary.length === 0) return <p className="briefing-overview">{overview}</p>
  const byId = new Map(stories.map((story) => [story.id, story]))
  return summary.map((paragraph, index) => (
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
}
