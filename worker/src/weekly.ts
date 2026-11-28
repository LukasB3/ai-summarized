import type { Config } from './config.js'
import { berlinDay, isoWeek } from './day.js'
import type { RunResult } from './daily.js'
import type { Store } from './db.js'
import { BudgetExceeded, type Llm } from './llm.js'
import { refreshSite, siteGet, weeklyRefresh } from './site.js'
import { MAX_STORIES_IN_REVIEW, writeReview } from './stages/briefing.js'

// The weekly review: one text about a week (Monday to Sunday), written from
// that week's highest-ranked stories. The week is the one that contains today,
// or the one that contains `day` when the review of another week is wanted.
// Any week with a story gets a review: a quiet week is still a week.

export interface WeeklyOutside {
  now: Date
  day: string
  log: (line: string) => void
  refresh: (week: string) => Promise<boolean>
}

export async function runWeekly(cfg: Config, db: Store, llm: Llm, outside: Partial<WeeklyOutside> = {}): Promise<RunResult> {
  const { now = new Date(), log = console.log } = outside
  const refresh = outside.refresh ?? ((week: string) => refreshSite(cfg.SITE_URL, weeklyRefresh(week), siteGet(cfg.USER_AGENT)))
  const today = berlinDay(now)
  const week = isoWeek(outside.day ?? today)
  const runId = await db.startRun('weekly', today)
  let status: RunResult['status'] = 'ok'
  let error: string | null = null
  let outcome = 'skipped'
  let site = 'not asked'
  let storyCount = 0

  try {
    const stories = await db.storiesBetween(week.start, week.end, MAX_STORIES_IN_REVIEW)
    storyCount = stories.length
    if (stories.length === 0) {
      outcome = 'no stories'
    } else {
      const review = await writeReview(llm.ask, cfg.BRIEFING_MODEL, stories)
      if (review) {
        await db.saveReview(week, review, stories.length, cfg.BRIEFING_MODEL)
        outcome = 'written'
        if (cfg.SITE_URL) site = (await refresh(week.week)) ? 'shows the week' : 'not confirmed'
      } else {
        outcome = 'no answer'
        status = 'failed'
        error = 'the review was not written'
      }
    }
  } catch (problem) {
    status = problem instanceof BudgetExceeded ? 'capped' : 'failed'
    error = problem instanceof Error ? problem.message.slice(0, 500) : 'unknown error'
  }

  const stats = { week: week.week, stories: storyCount, review: outcome, site, llm: llm.stages }
  await db.finishRun(runId, { status, stats, input_tokens: llm.inputTokens, output_tokens: llm.outputTokens, cost_usd: Number(llm.spentUsd.toFixed(4)), error })
  log(`weekly ${week.week} review=${outcome} site="${site}" stories=${storyCount} status=${status} cost=$${llm.spentUsd.toFixed(4)}${error ? ` error="${error}"` : ''}`)
  return { status, error, stats }
}
