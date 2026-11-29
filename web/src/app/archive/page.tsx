import type { Metadata } from 'next'
import Link from 'next/link'
import { Fragment } from 'react'
import { Band } from '@/components/Band'
import { LevelKey } from '@/components/LevelBlock'
import { Weight } from '@/components/Levels'
import { days } from '@/lib/data'
import { counted, mediumDay, monthOf } from '@/lib/format'
import type { DayEntry } from '@/lib/types'

export const revalidate = 300

export const metadata: Metadata = { title: 'Archive', description: 'Every daily digest, newest first.', alternates: { canonical: '/archive' } }

export default async function Archive() {
  const all = await days()
  const months = new Map<string, DayEntry[]>()
  for (const entry of all) {
    const month = monthOf(entry.day)
    months.set(month, [...(months.get(month) ?? []), entry])
  }
  const stories = all.reduce((sum, entry) => sum + entry.story_count, 0)

  return (
    <main>
      <Band aside={<LevelKey />}>
        <h1 className="band-title">Archive</h1>
        <ul className="band-facts">
          <li>{counted(all.length, 'day', 'days')}</li>
          <li>{counted(stories, 'story', 'stories')}</li>
        </ul>
      </Band>

      <div className="sheet plain">
        {all.length === 0 && <p className="prose-text">No digest has been written yet.</p>}
        {[...months].map(([month, entries]) => (
          <Fragment key={month}>
            <h2 className="group-title">{month}</h2>
            <ul className="rows">
              {entries.map((entry) => (
                <li key={entry.day}>
                  <time className="when" dateTime={entry.day}>
                    {mediumDay(entry.day)}
                  </time>
                  <span className="what">
                    <Link href={`/d/${entry.day}`}>{entry.headline ?? counted(entry.story_count, 'story', 'stories')}</Link>
                  </span>
                  <Weight impacts={entry.impacts} />
                </li>
              ))}
            </ul>
          </Fragment>
        ))}
      </div>
    </main>
  )
}
