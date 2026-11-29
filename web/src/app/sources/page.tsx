import type { Metadata } from 'next'
import { Fragment } from 'react'
import { Band } from '@/components/Band'
import { sources } from '@/lib/data'
import { count, counted, dayAndTime, safeHref } from '@/lib/format'
import { IMPACT_LEVELS, LEVEL_RANGE } from '@/lib/rank'
import type { SourceStatus } from '@/lib/types'

export const revalidate = 300

export const metadata: Metadata = { title: 'Sources', description: 'Where the digest reads, and whether each source could be read today.', alternates: { canonical: '/sources' } }

const GROUPS: { category: SourceStatus['category']; title: string; note: string }[] = [
  { category: 'lab', title: 'Labs and vendors', note: 'Their own announcements.' },
  { category: 'press', title: 'Press', note: 'Reporting on the field.' },
  { category: 'research', title: 'Research and safety', note: 'Papers, evaluations, alignment work.' },
  { category: 'people', title: 'People', note: 'Practitioners who write regularly.' },
  { category: 'community', title: 'Community', note: 'What practitioners pass around.' },
  { category: 'releases', title: 'Releases', note: 'New versions of tools many people build on.' },
]

function status(source: SourceStatus): { text: string; failing: boolean } {
  if (source.failures === 0 && source.last_ok_at) return { text: `Read ${dayAndTime(source.last_ok_at)}`, failing: false }
  if (!source.last_ok_at) return { text: source.failures > 0 ? 'Could not be read yet' : 'Not read yet', failing: source.failures > 0 }
  return { text: `Failing; last read ${dayAndTime(source.last_ok_at)}`, failing: true }
}

// "minor below 40, notable from 40, major from 70, field-changing from 90": the steps the key to the levels shows.
const LEVELS = [...IMPACT_LEVELS].reverse().map((level) => `${level.name} ${LEVEL_RANGE[level.name]}`).join(', ')

export default async function Sources() {
  const all = await sources()
  const failing = all.filter((source) => status(source).failing).length

  return (
    <main>
      <Band>
        <h1 className="band-title">Sources</h1>
        {all.length > 0 && (
          <ul className="band-facts">
            <li>{counted(all.length, 'source', 'sources')}</li>
            <li>{failing === 0 ? 'All read on the last run' : `${count(failing)} could not be read on the last run`}</li>
            <li>Times are Central European Time</li>
          </ul>
        )}
      </Band>

      <div className="sheet plain">
        <div className="text-column">
          <p className="prose-text">
            Every morning this site reads these {all.length} sources, through their feeds wherever they have one, merges reports about the same event into one story, and has an LLM
            (Claude) summarise and score each one. Only titles, the summaries created by Claude and links are shown here; the articles stay where they were published.
          </p>
          <p className="prose-text mt-4">
            Claude gives every story two numbers from 0 to 100, each against a written scale. Impact is how much the story changes the field on its own, whoever reads it: {LEVELS}. A
            demonstrated result counts for more than a rumour or a vendor&rsquo;s claim.
          </p>
          {/* The interests are worker/profile.md in short, in Lukas's words. A change to the profile belongs here too. */}
          <p className="prose-text mt-4">
            Fit is how well the story matches my personal interests: new models and releases, developer tools and agents, alignment and AI risk, and research on AI consciousness.
            Funding rounds, executive moves and market commentary score low.
          </p>
          <p className="prose-text mt-4">
            The score is 60 percent impact and 40 percent fit, plus up to 10 points when several independent outlets report the story. Stories are ranked by it, with a field-changing
            story first whatever its fit, unless you choose impact or fit. Summaries are written by a model and can be wrong; the sources are linked under every story.
          </p>
        </div>

        {GROUPS.map((group) => {
          const members = all.filter((source) => source.category === group.category)
          if (members.length === 0) return null
          return (
            <Fragment key={group.category}>
              <h2 className="group-title">{group.title}</h2>
              <p className="quiet group-note">{group.note}</p>
              <ul className="rows">
                {members.map((source) => {
                  const state = status(source)
                  const href = safeHref(source.site_url)
                  return (
                    <li key={source.id}>
                      <span className="what wide">{href ? <a href={href}>{source.name}</a> : source.name}</span>
                      <span className="when status" data-failing={state.failing ? '' : undefined}>
                        {state.text}
                      </span>
                    </li>
                  )
                })}
              </ul>
            </Fragment>
          )
        })}
      </div>
    </main>
  )
}
