import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Band } from '@/components/Band'
import { LevelKey } from '@/components/LevelBlock'
import { StoryList } from '@/components/StoryList'
import { Summary } from '@/components/Summary'
import { weekPage } from '@/lib/data'
import { counted, excerpt, isWeek, weekName, weekRange } from '@/lib/format'

export const revalidate = 300

export const generateStaticParams = async () => []

type Props = { params: Promise<{ week: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { week } = await params
  const page = isWeek(week) ? await weekPage(week) : null
  if (!page) return {}
  return { title: `${page.review.headline} (${weekName(week)})`, description: excerpt(page.review.overview), alternates: { canonical: `/week/${week}` } }
}

// A week, set like a day: the summary, then directly the stories the week is
// remembered for. Everything else of the week is in the archive, day by day.
export default async function WeekReview({ params }: Props) {
  const { week } = await params
  if (!isWeek(week)) notFound()
  const page = await weekPage(week)
  if (!page) notFound()
  const { review, linked, top } = page

  const briefing = (
    <>
      <h1 id="briefing" className="headline">
        {review.headline}
      </h1>
      <Summary summary={review.summary} overview={review.overview} stories={linked} />
    </>
  )

  return (
    <main>
      <Band aside={<LevelKey />}>
        <p className="band-title">{weekName(review.week)}</p>
        <ul className="band-facts">
          <li>{weekRange(review.week_start, review.week_end)}</li>
          {top.length > 0 && <li>{counted(top.length, 'top story', 'top stories')}</li>}
        </ul>
      </Band>

      {top.length > 0 ? (
        <StoryList stories={top} title="Top stories of the week" showDays>
          {briefing}
        </StoryList>
      ) : (
        <div className="sheet day">
          <section className="brief" aria-labelledby="briefing">
            {briefing}
          </section>
        </div>
      )}

      <div className="sheet">
        <p className="closing">
          Every story of a day is in the <Link href="/archive">archive</Link>. <Link href="/weeks">All weekly reviews</Link>
        </p>
      </div>
    </main>
  )
}
