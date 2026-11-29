'use client'

import { useEffect, useState } from 'react'
import { RANK_KEYS, RANK_NAMES, rankBy, shownAtFirst, type RankKey } from '@/lib/rank'
import { mediumDay } from '@/lib/format'
import { CATEGORIES, CATEGORY_NAMES, type Category, type Story } from '@/lib/types'
import { StoryItem } from './StoryItem'

const storyInAddress = (): number => Number(/^#s-(\d+)$/.exec(window.location.hash)?.[1])

// The stories of a day, or the top stories of a week, with the two things a reader can change: what they are
// ranked by, and which category is shown. A long day shows its first stories
// and opens the rest on request.
//
// The server renders this as the browser first does: by score, every category,
// folded. So the page stays a stored page and all stories are in its HTML. The
// choice lives in this component only; nothing is kept on the device.
//   title     the heading of the list
//   showDays  adds each story's date, for a list that spans days
export function StoryList({ stories, title = 'Ranked stories', showDays }: { stories: Story[]; title?: string; showDays?: boolean }) {
  const [key, setKey] = useState<RankKey>('score')
  const [category, setCategory] = useState<Category | 'all'>('all')
  const [open, setOpen] = useState(false)
  // Set by the first change. Until then the bars grow in once; after it they stand still.
  const [touched, setTouched] = useState(false)
  const [wanted, setWanted] = useState<number | null>(null)

  // A link to one story (#s-133) must find it, whatever is folded or filtered
  // away. On a fresh page the style sheet has already opened the fold for it
  // and the browser has scrolled there; this covers a link followed inside
  // the site and a click on a point of the briefing.
  useEffect(() => {
    const reveal = () => {
      const id = storyInAddress()
      if (!stories.some((story) => story.id === id)) return
      setCategory('all')
      setOpen(true)
      setTouched(true)
      setWanted(id)
    }
    reveal()
    window.addEventListener('hashchange', reveal)
    return () => window.removeEventListener('hashchange', reveal)
  }, [stories])

  useEffect(() => {
    if (wanted === null) return
    document.getElementById(`s-${wanted}`)?.scrollIntoView()
    setWanted(null)
  }, [wanted])

  const counts = new Map<Category, number>()
  for (const story of stories) counts.set(story.category, (counts.get(story.category) ?? 0) + 1)
  const present = CATEGORIES.filter((entry) => counts.has(entry))

  const ranked = rankBy(category === 'all' ? stories : stories.filter((story) => story.category === category), key)
  // A category is short enough to be shown whole.
  const first = category === 'all' && !open ? shownAtFirst(ranked.length) : ranked.length
  const folded = first < ranked.length

  const change = (apply: () => void) => () => {
    setTouched(true)
    apply()
  }

  return (
    <>
      <div className="list-head">
        <h2 id="stories" className="section-title">
          {title}
        </h2>
        <div className="switch" role="radiogroup" aria-labelledby="rank-by">
          <span id="rank-by">Rank by</span>
          <span className="switch-options">
            {RANK_KEYS.map((option) => (
              <span key={option} className="contents">
                <input type="radio" name="rank" id={`rank-${option}`} checked={key === option} onChange={change(() => setKey(option))} />
                <label htmlFor={`rank-${option}`}>{RANK_NAMES[option]}</label>
              </span>
            ))}
          </span>
        </div>
        {present.length > 1 && (
          <fieldset className="filter">
            <legend className="sr-only">Show a category</legend>
            <input type="radio" name="category" id="filter-all" checked={category === 'all'} onChange={change(() => setCategory('all'))} />
            <label htmlFor="filter-all">
              All <span className="count">{stories.length}</span>
            </label>
            {present.map((entry) => (
              <span key={entry} className="contents">
                <input type="radio" name="category" id={`filter-${entry}`} checked={category === entry} onChange={change(() => setCategory(entry))} />
                <label htmlFor={`filter-${entry}`}>
                  {CATEGORY_NAMES[entry]} <span className="count">{counts.get(entry)}</span>
                </label>
              </span>
            ))}
          </fieldset>
        )}
      </div>

      <ol className="stories" data-folded={folded ? '' : undefined} data-touched={touched ? '' : undefined}>
        {ranked.map((entry, index) => (
          <StoryItem key={entry.story.id} ranked={entry} rest={folded && index >= first} showDay={showDays ? mediumDay(entry.story.day) : undefined} />
        ))}
      </ol>

      {folded && (
        <p className="more">
          <button type="button" onClick={change(() => setOpen(true))}>
            Show all {ranked.length} stories
          </button>
        </p>
      )}

      {/* Without scripts nothing above can be operated: show every story and hide the controls. */}
      <noscript>
        <style>{'.stories[data-folded] > .story[data-rest] { display: list-item !important } .switch, .filter, .more { display: none }'}</style>
      </noscript>
    </>
  )
}
