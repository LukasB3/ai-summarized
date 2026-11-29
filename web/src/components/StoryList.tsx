'use client'

import { type CSSProperties, type FocusEvent, type ReactNode, useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { mediumDay } from '@/lib/format'
import { HOLD_GAP, heldAt } from '@/lib/hold'
import { LEVEL_NAMES, levelCounts, levelOf, opensAtFirst, RANK_KEYS, RANK_NAMES, rankBy, shownAtFirst, type RankKey } from '@/lib/rank'
import { CATEGORIES, CATEGORY_NAMES, type Category, type Story } from '@/lib/types'
import { StoryItem } from './StoryItem'

const storyInAddress = (): number => Number(/^#s-(\d+)$/.exec(window.location.hash)?.[1])

// A change of order, shown as one step: rows and cells travel to their new
// places. Where the browser cannot do that, or the reader asked for no
// motion, the change simply happens.
function inOneStep(change: () => void): void {
  if (typeof document.startViewTransition !== 'function' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    change()
    return
  }
  // A second change before the first has finished skips the first one's motion; that is no error.
  document.startViewTransition(() => flushSync(change)).ready.catch(() => undefined)
}

// A day, or the top stories of a week: the strip, the briefing, and beside it
// the ranked list, with what a reader can change: what the stories are ranked
// by, which category is shown, and which stories are open (each opens by its
// own line of facts).
//
// The strip is the list in small: one cell per story in the order of the
// list, coloured by level. A cell leads to its story. It follows every change
// to the list, which is why the strip, the briefing and the list share this
// component; the briefing itself comes in as children, rendered on the server.
//
// The server renders this as the browser first does: by score, every
// category, folded, stories of major impact or more open. So the page stays a
// stored page and all stories are in its HTML. The choices live in this
// component only; nothing is kept on the device.
//   title     the heading of the list
//   showDays  adds each story's date, for a list that spans days
//   children  the briefing: headline and summary
export function StoryList({ stories, title = 'Ranked stories', showDays, children }: { stories: Story[]; title?: string; showDays?: boolean; children?: ReactNode }) {
  const [key, setKey] = useState<RankKey>('score')
  const [category, setCategory] = useState<Category | 'all'>('all')
  const [unfolded, setUnfolded] = useState(false)
  const [opened, setOpened] = useState<ReadonlySet<number>>(() => new Set(stories.filter((story) => opensAtFirst(levelOf(story.impact))).map((story) => story.id)))
  const [wanted, setWanted] = useState<number | null>(null)
  // The two directions are kept apart: a pointed cell names its story and marks its row; a pointed or focused row only marks its cell.
  const [pointedCell, setPointedCell] = useState<number | null>(null)
  const [pointedRow, setPointedRow] = useState<number | null>(null)
  // On a wide screen the briefing stays beside the list while the list runs.
  // `held` is where: its distance from the top of the window, null before it
  // is measured (lib/hold.ts decides, the style sheet holds).
  const bar = useRef<HTMLDivElement>(null)
  const brief = useRef<HTMLElement>(null)
  const list = useRef<HTMLElement>(null)
  const [held, setHeld] = useState<number | null>(null)

  useEffect(() => {
    const element = brief.current
    const strip = bar.current
    if (!element || !strip) return
    const measure = () => {
      const top = element.getBoundingClientRect().top
      const from = (part: Element) => part.getBoundingClientRect().top - top
      const summary = element.querySelector('.headline')?.nextElementSibling
      // Where each line of the summary begins: its paragraphs are plain text of one line height.
      const lines: number[] = []
      for (const paragraph of element.querySelectorAll('.briefing-overview')) {
        const line = parseFloat(getComputedStyle(paragraph).lineHeight)
        const count = Math.round(paragraph.getBoundingClientRect().height / line)
        for (let at = 0; at < count; at++) lines.push(from(paragraph) + at * line)
      }
      setHeld(heldAt({ room: window.innerHeight, bar: strip.offsetHeight, height: element.offsetHeight, lead: summary ? from(summary) : null, lines }))
    }
    measure()
    const watcher = new ResizeObserver(measure)
    watcher.observe(element)
    watcher.observe(strip)
    window.addEventListener('resize', measure)
    return () => {
      watcher.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [])

  // A link of the briefing can be reached by keyboard while its line is held
  // under the strip. Held, the briefing does not follow the page, so the
  // browser cannot bring the link into view by itself: go back to where the
  // briefing stands free and the link is under the strip's edge.
  const uncover = ({ target, currentTarget }: FocusEvent<HTMLElement>) => {
    if (!bar.current || !list.current || getComputedStyle(currentTarget).position !== 'sticky') return
    const edge = bar.current.getBoundingClientRect().bottom
    const { top } = target.getBoundingClientRect()
    if (top >= edge) return
    // The list begins where the briefing does when nothing holds it.
    const free = list.current.getBoundingClientRect().top + window.scrollY
    window.scrollTo({ top: free + (top - currentTarget.getBoundingClientRect().top) - edge - HOLD_GAP })
  }

  const setOne = (id: number, isOpen: boolean) =>
    setOpened((before) => {
      if (before.has(id) === isOpen) return before
      const next = new Set(before)
      if (isOpen) next.add(id)
      else next.delete(id)
      return next
    })

  // A story that is asked for must be found, whatever is folded or filtered
  // away, and is shown open.
  const show = (id: number) => {
    setCategory('all')
    setUnfolded(true)
    setOne(id, true)
    setWanted(id)
  }

  // A link to one story (#s-133). On a fresh page the style sheet has already
  // opened the fold for it and the browser has scrolled there; this covers a
  // link followed inside the site.
  useEffect(() => {
    const reveal = () => {
      const id = storyInAddress()
      if (stories.some((story) => story.id === id)) show(id)
    }
    reveal()
    window.addEventListener('hashchange', reveal)
    return () => window.removeEventListener('hashchange', reveal)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stories])

  useEffect(() => {
    if (wanted === null) return
    document.getElementById(`s-${wanted}`)?.scrollIntoView()
    setWanted(null)
  }, [wanted])

  const counts = new Map<Category, number>()
  for (const story of stories) counts.set(story.category, (counts.get(story.category) ?? 0) + 1)
  const present = CATEGORIES.filter((entry) => counts.has(entry))

  // The strip shows every story; the list shows the chosen category.
  const all = rankBy(stories, key)
  const ranked = category === 'all' ? all : rankBy(stories.filter((story) => story.category === category), key)
  // A category is short enough to be shown whole.
  const first = category === 'all' && !unfolded ? shownAtFirst(ranked.length) : ranked.length
  const folded = first < ranked.length

  // The place a story has in the list as it is shown; with a category chosen that is not its place among all.
  const pointedEntry = pointedCell === null ? undefined : ranked.find((entry) => entry.story.id === pointedCell) ?? all.find((entry) => entry.story.id === pointedCell)
  const pointedListed = pointedEntry !== undefined && ranked.includes(pointedEntry)

  const levels = levelCounts(stories.map((story) => story.impact))
    .map(({ level, count }) => `${count} ${LEVEL_NAMES[level].toLowerCase()}`)
    .join(', ')

  return (
    <>
      <div ref={bar} className="strip-bar">
        <div className="sheet">
        {/* Shown as a picture with a description: the list below holds the same stories for keyboard and screen reader. */}
        <div className="strip" role="img" aria-label={`${stories.length} ${stories.length === 1 ? 'story' : 'stories'} in the order of the list: ${levels}`}>
          {all.map(({ story, rank, level }) => (
            <a
              key={story.id}
              href={`#s-${story.id}`}
              tabIndex={-1}
              aria-hidden="true"
              title={`${rank}. ${story.title}`}
              data-level={level}
              data-off={category !== 'all' && story.category !== category ? '' : undefined}
              data-active={pointedCell === story.id || pointedRow === story.id ? '' : undefined}
              style={{ viewTransitionName: `cell-${story.id}` } as CSSProperties}
              onClick={() => show(story.id)}
              onPointerEnter={() => setPointedCell(story.id)}
              onPointerLeave={() => setPointedCell(null)}
            />
          ))}
        </div>
        {/* What the pointed cell stands for, for those who point; the list says the same to everyone else. */}
        {pointedEntry && (
          <p className="readout" aria-hidden="true">
            {pointedListed && <b>{pointedEntry.rank} </b>}
            {pointedEntry.story.title}
          </p>
        )}
        </div>
      </div>

      <div className="sheet day">
        <section
          ref={brief}
          className="brief"
          data-held={held === null ? undefined : ''}
          style={held === null ? undefined : ({ '--held-at': `${held}px` } as CSSProperties)}
          aria-labelledby="briefing"
          onFocus={uncover}
        >
          {children}
        </section>

        <section ref={list} className="list" aria-labelledby="stories">
          <div className="list-head">
            <h2 id="stories" className="list-title">
              {title}
            </h2>
            <div className="choice" role="radiogroup" aria-labelledby="rank-by">
              <span id="rank-by">Rank by</span>
              <span className="choice-set">
                {RANK_KEYS.map((option) => (
                  <span key={option} className="contents">
                    <input type="radio" name="rank" id={`rank-${option}`} checked={key === option} onChange={() => inOneStep(() => setKey(option))} />
                    <label htmlFor={`rank-${option}`}>{RANK_NAMES[option]}</label>
                  </span>
                ))}
              </span>
            </div>
            {present.length > 1 && (
              <fieldset className="filter choice">
                <legend className="sr-only">Show a category</legend>
                <input type="radio" name="category" id="filter-all" checked={category === 'all'} onChange={() => inOneStep(() => setCategory('all'))} />
                <label htmlFor="filter-all">
                  All <span className="count">{stories.length}</span>
                </label>
                {present.map((entry) => (
                  <span key={entry} className="contents">
                    <input type="radio" name="category" id={`filter-${entry}`} checked={category === entry} onChange={() => inOneStep(() => setCategory(entry))} />
                    <label htmlFor={`filter-${entry}`}>
                      {CATEGORY_NAMES[entry]} <span className="count">{counts.get(entry)}</span>
                    </label>
                  </span>
                ))}
              </fieldset>
            )}
          </div>

          <ol className="stories" data-folded={folded ? '' : undefined}>
            {ranked.map((entry, index) => (
              <StoryItem
                key={entry.story.id}
                ranked={entry}
                rest={folded && index >= first}
                showDay={showDays ? mediumDay(entry.story.day) : undefined}
                open={opened.has(entry.story.id)}
                by={key}
                active={pointedCell === entry.story.id}
                onToggle={(isOpen) => setOne(entry.story.id, isOpen)}
                onPoint={(isPointed) => setPointedRow(isPointed ? entry.story.id : null)}
              />
            ))}
          </ol>

          {folded && (
            <p className="fold">
              <button type="button" className="press" onClick={() => setUnfolded(true)}>
                Show all {ranked.length} stories
              </button>
            </p>
          )}

          {/* Without scripts the controls cannot be operated: show every story and hide them. Each story still opens by itself. */}
          <noscript>
            <style>{'.stories[data-folded] > .row[data-rest] { display: grid !important } .choice, .filter, .fold { display: none !important }'}</style>
          </noscript>
        </section>
      </div>
    </>
  )
}
