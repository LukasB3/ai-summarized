import type { Metadata } from 'next'
import Link from 'next/link'
import { weeks } from '@/lib/data'
import { Levels } from '@/components/Levels'
import { weekName, weekRange } from '@/lib/format'

export const revalidate = 300

export const metadata: Metadata = { title: 'Weekly reviews', description: 'Weekly summary of the most important stories in AI.', alternates: { canonical: '/weeks' } }

export default async function Weeks() {
  const all = await weeks()
  return (
    <main className="page py-10">
      <h1 className="page-title">Weekly reviews</h1>
      <p className="prose-text mt-4 max-w-xl">Weekly summary of the most important stories of each week.</p>
      {all.length === 0 ? (
        <p className="prose-text mt-6">The first review is written on Sunday at 18:00 Central European Time.</p>
      ) : (
        <ul className="rows mt-8">
          {all.map((entry) => (
            <li key={entry.week}>
              <span className="when">{weekName(entry.week)}</span>
              <span>
                <Link href={`/week/${entry.week}`}>{entry.headline}</Link>
                <span className="quiet block">{weekRange(entry.week_start, entry.week_end)}</span>
                <Levels impacts={entry.impacts} show="counts" />
              </span>
            </li>
          ))}
        </ul>
      )}
    </main>
  )
}
