import { sourcesOf } from '@/lib/format'
import type { Story } from '@/lib/types'
import { ExternalLink, OutArrow } from './ExternalLink'

// Under a point of the briefing or a theme of the week: where to read what it
// says, one link for each story it rests on.
export function SourceLinks({ ids, stories }: { ids: number[]; stories: Map<number, Story> }) {
  const refs = sourcesOf(ids, stories)
  if (refs.length === 0) return null
  return (
    <p className="sources">
      <span>{refs.length === 1 ? 'Source' : 'Sources'}</span>
      {refs.map((ref) => (
        <ExternalLink key={ref.href} href={ref.href} about={ref.story}>
          {ref.label}
          <OutArrow />
        </ExternalLink>
      ))}
    </p>
  )
}
