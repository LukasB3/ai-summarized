import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { SourceLinks } from '@/components/SourceLinks'
import { StoryItem } from '@/components/StoryItem'
import { weekPage } from '@/lib/data'
import { excerpt, isWeek, mediumDay, weekName, weekRange } from '@/lib/format'
import { rankBy } from '@/lib/rank'

export const revalidate = 300

export const generateStaticParams = async () => []

type Props = { params: Promise<{ week: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { week } = await params
  const page = isWeek(week) ? await weekPage(week) : null
  if (!page) return {}
  return { title: `${page.review.headline} (${weekName(week)})`, description: excerpt(page.review.overview), alternates: { canonical: `/week/${week}` } }
}

// A week: what it added up to, the few themes that made it, and the stories it
// is remembered for. Everything else of the week is in the archive, day by day.
export default async function WeekReview({ params }: Props) {
  const { week } = await params
  if (!isWeek(week)) notFound()
  const page = await weekPage(week)
  if (!page) notFound()
  const { review, cited, top } = page

  return (
    <main className="page py-10">
      <p className="briefing-date">
        {weekName(review.week)}, {weekRange(review.week_start, review.week_end)}
      </p>
      <h1 className="briefing-headline">{review.headline}</h1>
      <p className="briefing-overview">{review.overview}</p>

      <div className="mt-10">
        {review.themes.map((theme) => (
          <section key={theme.title} className="theme">
            <h2 className="section-title">{theme.title}</h2>
            <p className="prose-text mt-2 max-w-[40rem]">{theme.text}</p>
            <SourceLinks ids={theme.story_ids} stories={cited} />
          </section>
        ))}
        {review.watch && (
          <section className="theme">
            <h2 className="section-title">Next week</h2>
            <p className="prose-text mt-2 max-w-[40rem]">{review.watch}</p>
          </section>
        )}
      </div>

      {top.length > 0 && (
        <section className="mt-4" aria-labelledby="top">
          <div className="list-head">
            <h2 id="top" className="section-title">
              The week&rsquo;s most important stories
            </h2>
          </div>
          <ol className="stories">
            {rankBy(top, 'score').map((entry) => (
              <StoryItem key={entry.story.id} ranked={entry} showDay={mediumDay(entry.story.day)} />
            ))}
          </ol>
        </section>
      )}

      <p className="quiet mt-10 border-t border-line pt-5">
        Written from the {review.story_count === 1 ? 'one story' : `${review.story_count} highest-ranked stories`} of the week. Every story of a day is in the <Link href="/archive">archive</Link>.{' '}
        <Link href="/weeks">All weekly reviews</Link>
      </p>
    </main>
  )
}
