import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { StoryList } from '@/components/StoryList'
import { Summary } from '@/components/Summary'
import { weekPage } from '@/lib/data'
import { excerpt, isWeek, weekName, weekRange } from '@/lib/format'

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

  return (
    <main className="page day">
      <section className="pt-8 pb-10" aria-labelledby="briefing">
        <p className="briefing-date">
          {weekName(review.week)}, {weekRange(review.week_start, review.week_end)}
        </p>
        <h1 id="briefing" className="briefing-headline">
          {review.headline}
        </h1>
        <Summary summary={review.summary} overview={review.overview} stories={linked} />
      </section>

      {top.length > 0 && (
        <section aria-labelledby="stories">
          <StoryList stories={top} title="Top stories of the week" showDays />
        </section>
      )}

      <p className="quiet mt-10 border-t border-line pt-5">
        Every story of a day is in the <Link href="/archive">archive</Link>. <Link href="/weeks">All weekly reviews</Link>
      </p>
    </main>
  )
}
