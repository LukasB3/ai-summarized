import { LEVEL_NAMES, levelCounts } from '@/lib/rank'

// How heavy a day or a week was, from the impact of its stories, in the tags
// the stories carry themselves.
//   top     only the highest level that occurred: "Major"
//   counts  every level that occurred with its number of stories: "Major 4"
export function Levels({ impacts, show }: { impacts: number[]; show: 'top' | 'counts' }) {
  const counts = levelCounts(impacts)
  const shown = show === 'top' ? counts.slice(0, 1) : counts
  if (shown.length === 0) return null
  return (
    <span className="levels">
      {show === 'top' && <span className="sr-only">Highest impact: </span>}
      {shown.map(({ level, count }) => (
        <span key={level} className="level" data-level={level}>
          {LEVEL_NAMES[level]}
          {show === 'counts' && (
            <>
              {' '}
              <span className="count">{count}</span>
              <span className="sr-only"> {count === 1 ? 'story' : 'stories'}, </span>
            </>
          )}
        </span>
      ))}
    </span>
  )
}
