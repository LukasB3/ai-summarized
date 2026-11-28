import type { Config } from './config.js'
import type { RunResult } from './daily.js'
import type { Store } from './db.js'
import { BudgetExceeded, type Llm } from './llm.js'
import { requestPages, siteGet } from './site.js'
import { writeBriefing } from './stages/briefing.js'

// Writes the briefing of one day again from the stories already stored, for a
// changed prompt or to look at a new format. Nothing is collected, triaged or
// summarised, so it costs one briefing call. The day keeps its stories and the
// counts under its briefing; a day without a briefing is left to the daily run,
// which knows how many entries it chose from.

export interface BriefOutside {
  log: (line: string) => void
  // Asks the site for the pages that show this briefing.
  request: (paths: string[]) => Promise<void>
}

export async function runBrief(cfg: Config, db: Store, llm: Llm, day: string, outside: Partial<BriefOutside> = {}): Promise<RunResult> {
  const { log = console.log } = outside
  const request = outside.request ?? ((paths: string[]) => requestPages(cfg.SITE_URL, paths, siteGet(cfg.USER_AGENT)))
  // Kept with the daily runs, which is where a day's cost is looked up; `only` tells them apart.
  const runId = await db.startRun('daily', day)
  let status: RunResult['status'] = 'ok'
  let error: string | null = null
  let outcome = 'skipped'
  let site = 'not asked'
  let storyCount = 0

  try {
    const stories = await db.storiesBetween(day, day, 200)
    storyCount = stories.length
    if (stories.length === 0) {
      outcome = 'no stories'
      status = 'failed'
      error = `no stories on ${day}`
    } else {
      const briefing = await writeBriefing(llm.ask, cfg.BRIEFING_MODEL, stories)
      if (!briefing) {
        outcome = 'no answer'
        status = 'failed'
        error = 'the briefing was not written'
      } else if (await db.updateDigestText(day, briefing, cfg.BRIEFING_MODEL)) {
        outcome = 'written'
        if (cfg.SITE_URL) {
          await request(['/', `/d/${day}`, '/archive'])
          site = 'asked'
        }
      } else {
        outcome = 'no briefing to rewrite'
        status = 'failed'
        error = `${day} has no briefing yet; the daily run writes the first one`
      }
    }
  } catch (problem) {
    status = problem instanceof BudgetExceeded ? 'capped' : 'failed'
    error = problem instanceof Error ? problem.message.slice(0, 500) : 'unknown error'
  }

  const stats = { day, only: 'briefing', briefing: outcome, stories: storyCount, site, llm: llm.stages }
  await db.finishRun(runId, { status, stats, input_tokens: llm.inputTokens, output_tokens: llm.outputTokens, cost_usd: Number(llm.spentUsd.toFixed(4)), error })
  log(`brief ${day} briefing=${outcome} site="${site}" stories=${storyCount} status=${status} cost=$${llm.spentUsd.toFixed(4)}${error ? ` error="${error}"` : ''}`)
  return { status, error, stats }
}
