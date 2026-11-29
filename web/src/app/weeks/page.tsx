import type { Metadata } from 'next'
import Link from 'next/link'
import { Band } from '@/components/Band'
import { LevelKey } from '@/components/LevelBlock'
import { Weight } from '@/components/Levels'
import { weeks } from '@/lib/data'
import { weekName, weekRange } from '@/lib/format'

export const revalidate = 300

export const metadata: Metadata = { title: 'Weekly reviews', description: 'Weekly summary of the most important stories in AI.', alternates: { canonical: '/weeks' } }

export default async function Weeks() {
  const all = await weeks()
  return (
    <main>
      <Band aside={<LevelKey />}>
        <h1 className="band-title">Weekly reviews</h1>
        <p className="band-text">Weekly summary of the most important stories of each week.</p>
      </Band>

      <div className="sheet plain">
        {all.length === 0 ? (
          <p className="prose-text">The first review is written on Sunday at 18:00 Central European Time.</p>
        ) : (
          <ul className="rows">
            {all.map((entry) => (
              <li key={entry.week}>
                <span className="when">{weekName(entry.week)}</span>
                <span className="what">
                  <Link href={`/week/${entry.week}`}>{entry.headline}</Link>
                  <span className="quiet block">{weekRange(entry.week_start, entry.week_end)}</span>
                </span>
                <Weight impacts={entry.impacts} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </main>
  )
}
