import { LEVEL_NAMES, LEVEL_RANGE, type Level } from '@/lib/rank'

// A level of impact as every page draws it: four cells, as many filled as the
// level is high, in the level's colour, with its name beneath. The name is
// what says it; the cells let it be seen before it is read.
export function LevelBlock({ level }: { level: Level }) {
  return (
    <span className="level" data-level={level}>
      <span className="cells" aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
      </span>
      <span className="level-name">
        {LEVEL_NAMES[level]}
        <span className="sr-only"> impact</span>
      </span>
    </span>
  )
}

const ASCENDING: Level[] = ['minor', 'notable', 'major', 'field-changing']

// The key to the code, in the frame of every page that shows levels.
export function LevelKey() {
  return (
    <ul className="key" aria-label="The four levels of impact">
      {ASCENDING.map((level, index) => (
        <li key={level}>
          <LevelBlock level={level} />
          <span className="range">
            {index === 0 && 'impact '}
            {LEVEL_RANGE[level]}
          </span>
        </li>
      ))}
    </ul>
  )
}
