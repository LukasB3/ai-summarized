import { counted } from '@/lib/format'
import { LEVEL_NAMES, levelCounts, levelOf, opensAtFirst } from '@/lib/rank'

// How heavy a day or a week was, in small: one cell per story, the heaviest
// first, in the colours of the levels; beside it the number of stories and,
// when there were any, how many reached major impact or more.
export function Weight({ impacts }: { impacts: number[] }) {
  if (impacts.length === 0) return null
  const sorted = [...impacts].sort((a, b) => b - a)
  const counts = levelCounts(sorted)
  const heavy = counts.filter(({ level }) => opensAtFirst(level)).map(({ level, count }) => `${count} ${LEVEL_NAMES[level]}`)
  const every = counts.map(({ level, count }) => `${count} ${LEVEL_NAMES[level].toLowerCase()}`).join(', ')
  return (
    <span className="weight">
      <span className="mini" role="img" aria-label={`By impact: ${every}`}>
        {sorted.map((impact, index) => (
          <i key={index} data-level={levelOf(impact)} />
        ))}
      </span>
      <span className="quiet label">
        {counted(impacts.length, 'story', 'stories')}
        {heavy.length > 0 && `, ${heavy.join(', ')}`}
      </span>
    </span>
  )
}
