import type { Digest, Review, SourceStatus, Story, StoryLink } from './types'

// Invented data for the development server when no database is configured.
// Every company, model and paper here is made up; nothing below is news.

const link = (source: string, name: string, url: string, extra: Partial<StoryLink> = {}): StoryLink => ({ source, name, title: 'Sample report', url, ...extra })

const story = (id: number, day: string, fields: Omit<Story, 'id' | 'day' | 'source_count'>): Story => ({
  id, day, ...fields, source_count: new Set(fields.links.map((entry) => entry.source)).size,
})

// Short entries that make the day long enough to fold: the list shows twelve stories and keeps the rest behind a button.
const brief = (id: number, title: string, category: Story['category'], impact: number, fit: number, score: number, links: StoryLink[]): Story =>
  story(id, TODAY, {
    title,
    summary: 'A short sample entry. It stands for the smaller news of a day: a point release, a benchmark, a comment that adds one fact.',
    why_it_matters: 'Mostly it does not, yet; it is here so the list is as long as a real day.',
    category, tags: ['sample'], impact, fit, coverage: 0, score, links,
  })

const TODAY = '2026-11-22'
const YESTERDAY = '2026-11-21'

export const SAMPLE_STORIES: Story[] = [
  story(1, TODAY, {
    title: 'Northwind Labs releases Atlas, a new model family with a two-million-token context',
    summary: 'Northwind Labs released Atlas in three sizes, its first new model family in two years. The largest reads two million tokens at once and scores 14 points above the previous version on the lab’s agentic coding benchmark. All three are available through the API today.',
    why_it_matters: 'A new generation from a major lab resets what long-running agents can hold in view, and competitors usually answer within weeks.',
    category: 'models', tags: ['northwind labs', 'atlas', 'context window'], impact: 92, fit: 95, coverage: 9, score: 100,
    links: [
      link('lab', 'Northwind Labs', 'https://example.com/atlas'),
      link('press-a', 'The Ledger', 'https://example.com/ledger-atlas'),
      link('press-b', 'Circuit', 'https://example.com/circuit-atlas'),
      link('hn', 'Hacker News', 'https://example.com/atlas', { discussion: 'https://example.com/hn/1', points: 1240 }),
    ],
  }),
  story(2, TODAY, {
    title: 'Interpretability team traces a planning circuit across forty layers',
    summary: 'Researchers at the Meridian Institute mapped how a production model plans several steps ahead, following one circuit through forty layers. Disabling it removed multi-step planning while leaving single-step answers intact.',
    why_it_matters: 'It is the most complete account so far of where planning lives inside a deployed model, which safety evaluations could target directly.',
    category: 'safety', tags: ['interpretability', 'meridian institute'], impact: 86, fit: 88, coverage: 3, score: 90,
    links: [link('research', 'Meridian Institute', 'https://example.com/planning'), link('press-a', 'The Ledger', 'https://example.com/ledger-planning')],
  }),
  story(3, TODAY, {
    title: 'Coding agent Harbor adds parallel sessions and a review mode',
    summary: 'Version 3 of the Harbor coding agent runs several sessions on one repository at once and adds a mode that reviews its own diff before proposing it. The release is free for existing users.',
    why_it_matters: 'Parallel sessions change how much one developer can delegate at a time; review mode targets the most common complaint about agent output.',
    category: 'tools', tags: ['harbor', 'coding agents'], impact: 62, fit: 90, coverage: 5, score: 78,
    links: [link('lab', 'Harbor', 'https://example.com/harbor-3'), link('people', 'Field Notes', 'https://example.com/notes-harbor'), link('hn', 'Hacker News', 'https://example.com/harbor-3', { discussion: 'https://example.com/hn/2', points: 410 })],
  }),
  story(4, TODAY, {
    title: 'Study finds models report internal states more accurately than chance',
    summary: 'A preprint from two universities tested whether models can describe their own activations. Reports matched measured states in 71 percent of cases, against a 50 percent baseline, and fell sharply when the question was rephrased.',
    why_it_matters: 'The result bears on whether self-reports can count as evidence in model welfare research; the authors caution it does not show experience.',
    category: 'research', tags: ['introspection', 'model welfare'], impact: 58, fit: 86, coverage: 0, score: 69,
    links: [link('papers', 'Daily Papers', 'https://example.com/introspection', { points: 96 })],
  }),
  story(5, TODAY, {
    title: 'Regulators publish final guidance on general-purpose model obligations',
    summary: 'The final guidance sets out what providers of general-purpose models must document from next August, including training data summaries and incident reporting within fifteen days.',
    why_it_matters: 'It turns a law into concrete duties with a date, and applies to every provider that offers models in the region.',
    category: 'policy', tags: ['regulation', 'compliance'], impact: 72, fit: 45, coverage: 3, score: 64,
    links: [link('press-b', 'Circuit', 'https://example.com/guidance'), link('press-c', 'Policy Wire', 'https://example.com/wire-guidance')],
  }),
  story(6, TODAY, {
    title: 'Open-weights model Tern 4 matches closed models on multilingual benchmarks',
    summary: 'The Tern project released version 4 under a permissive licence. On twelve multilingual benchmarks it lands within two points of the leading closed models and runs on a single consumer graphics card.',
    why_it_matters: 'A capable model that anyone can run locally widens what small teams can build without an API contract.',
    category: 'models', tags: ['tern', 'open weights'], impact: 66, fit: 80, coverage: 0, score: 72,
    links: [link('lab', 'Tern Project', 'https://example.com/tern-4')],
  }),
  story(7, TODAY, {
    title: 'Evaluation group measures a doubling of autonomous task length in seven months',
    summary: 'A new report tracks the length of software tasks that models complete without help. The median has doubled in seven months and now stands at about nine hours of human work.',
    why_it_matters: 'Task length is the clearest public trend line for what agents can be trusted with, and it is still rising.',
    category: 'safety', tags: ['evaluations', 'autonomy'], impact: 70, fit: 82, coverage: 3, score: 78,
    links: [link('research', 'Lantern Evals', 'https://example.com/task-length'), link('people', 'Field Notes', 'https://example.com/notes-task-length')],
  }),
  story(8, TODAY, {
    title: 'Inference startup raises a large round to build regional data centres',
    summary: 'The company raised new funding to build inference capacity in three regions. It did not name customers or a timeline.',
    why_it_matters: 'More regional capacity may lower latency and cost eventually; for now it is a financing announcement.',
    category: 'business', tags: ['funding', 'inference'], impact: 38, fit: 18, coverage: 3, score: 33,
    links: [link('press-a', 'The Ledger', 'https://example.com/round'), link('press-b', 'Circuit', 'https://example.com/circuit-round')],
  }),
  story(9, TODAY, {
    title: 'Library update adds streaming tool results to an agent framework',
    summary: 'A point release of the Quay framework lets tools stream partial results back to the model. The change is backwards compatible.',
    why_it_matters: 'A small quality-of-life improvement for people who already use the framework.',
    category: 'tools', tags: ['quay', 'agent frameworks'], impact: 24, fit: 62, coverage: 0, score: 39,
    links: [link('releases', 'Quay releases', 'https://example.com/quay-2-4')],
  }),
  brief(11, 'Agent framework Quay documents a pattern for handing work between agents', 'tools', 36, 74, 51, [link('hn', 'Hacker News', 'https://docs.example.org/quay/handoff', { discussion: 'https://example.com/hn/3', points: 180 })]),
  brief(12, 'Small lab publishes a distilled vision model for phones', 'models', 34, 60, 44, [link('papers', 'Daily Papers', 'https://example.com/distilled-vision', { points: 61 })]),
  brief(13, 'Survey of 400 engineering teams finds review time is the new bottleneck', 'research', 42, 66, 52, [link('press-b', 'Circuit', 'https://example.com/circuit-survey')]),
  brief(14, 'Meridian Institute opens applications for interpretability fellowships', 'safety', 18, 52, 32, [link('research', 'Meridian Institute', 'https://example.com/fellowships')]),
  brief(15, 'Chip maker reports record quarter on accelerator demand', 'business', 30, 14, 24, [link('press-a', 'The Ledger', 'https://example.com/ledger-quarter')]),
  brief(16, 'City council pauses a pilot of automated permit reviews', 'policy', 22, 20, 21, [link('press-c', 'Policy Wire', 'https://example.com/wire-permits')]),
  brief(17, 'Harbor fixes a regression in long-running sessions', 'tools', 14, 58, 32, [link('releases', 'Harbor releases', 'https://example.com/harbor-3-0-1')]),
  brief(18, 'Essay argues evaluation suites should be versioned like software', 'other', 26, 48, 35, [link('people', 'Field Notes', 'https://example.com/notes-versioned')]),
  story(10, YESTERDAY, {
    title: 'Benchmark maintainers retire a saturated coding test',
    summary: 'The maintainers of a widely cited coding benchmark retired it after the top five models all scored above 96 percent, and announced a harder successor for January.',
    why_it_matters: 'Scores on the old test no longer separate models; expect comparisons to move to the successor.',
    category: 'research', tags: ['benchmarks'], impact: 55, fit: 70, coverage: 3, score: 64,
    links: [link('research', 'Lantern Evals', 'https://example.com/retired'), link('press-b', 'Circuit', 'https://example.com/circuit-retired')],
  }),
]

// A summary as the worker stores it: text, and links written as [words](story id).
const pieces = (text: string) =>
  text.split(/(\[[^\]]+\]\(\d+\))/).filter(Boolean).map((part) => {
    const link = /^\[([^\]]+)\]\((\d+)\)$/.exec(part)
    return link ? { text: link[1] as string, story_id: Number(link[2]) } : { text: part }
  })

const digest = (day: string, headline: string, updated_at: string, paragraphs: string[]): Digest => {
  const summary = paragraphs.map(pieces)
  return { day, headline, updated_at, summary, overview: summary.map((paragraph) => paragraph.map((piece) => piece.text).join('')).join(' ') }
}

export const SAMPLE_DIGESTS: Digest[] = [
  digest(TODAY, 'A new model family, and a clearer look inside one', '2026-11-22T04:41:00Z', [
    'Northwind Labs released [Atlas](1), its first new model generation in two years, in three sizes and with a context window of two million tokens; the largest scores 14 points above its predecessor on agentic coding. Separately, researchers at the Meridian Institute [traced a planning circuit](2) across forty layers of a deployed model, the most complete account so far of where multi-step planning lives.',
    'The rest of the day was quieter. An evaluation group measured a [doubling of autonomous task length](7) in seven months, the [Harbor coding agent](3) now runs sessions in parallel and reviews its own diffs, [Tern 4](6) brought near-frontier multilingual quality to a single graphics card, and regulators published [final guidance](5) on what providers of general-purpose models must document from next August.',
  ]),
  // A digest from before summaries had links: one plain paragraph.
  { day: YESTERDAY, headline: 'A quiet Saturday with one retired benchmark', updated_at: '2026-11-21T04:38:00Z', summary: [], overview: 'Little happened. The maintainers of a widely cited coding benchmark retired it as saturated and announced a successor.' },
]

export const SAMPLE_REVIEW: Review = {
  week: '2026-W47',
  week_start: '2026-11-16',
  week_end: '2026-11-22',
  headline: 'A new generation lands while the tools to inspect it catch up',
  overview: 'The week ended with Atlas, the first new model family from Northwind Labs in two years. It began with slower news that matters as much: evaluators showed autonomous task length still doubling, and interpretability researchers located planning inside a deployed model. Together they describe a field where capability and the means to examine it are both moving, at different speeds.',
  themes: [
    { title: 'Capability took a step', text: 'Atlas raises the context window to two million tokens and Tern 4 brings near-frontier multilingual quality to a single graphics card. Both shift what can be built this month.', story_ids: [1, 6] },
    { title: 'Looking inside got more concrete', text: 'A planning circuit traced across forty layers and a first measurement of how accurately models report their own states give safety work something specific to test.', story_ids: [2, 4] },
    { title: 'Agents were measured, not just marketed', text: 'A doubling of task length in seven months is a trend line; a saturated benchmark was retired because it no longer separated models.', story_ids: [7, 10] },
  ],
  watch: 'Independent evaluations of Atlas are due within days, and competing labs have releases scheduled before the end of the month.',
  story_count: 18,
}

const sourceRow = (id: string, name: string, category: SourceStatus['category'], hoursAgo: number | null, failures = 0): SourceStatus => ({
  id, name, site_url: 'https://example.com', category, enabled: true, failures,
  last_ok_at: hoursAgo === null ? null : new Date(Date.parse('2026-11-22T04:31:00Z') - hoursAgo * 3_600_000).toISOString(),
})

export const SAMPLE_SOURCES: SourceStatus[] = [
  sourceRow('lab', 'Northwind Labs', 'lab', 0),
  sourceRow('tern', 'Tern Project', 'lab', 0),
  sourceRow('press-a', 'The Ledger', 'press', 0),
  sourceRow('press-b', 'Circuit', 'press', 72, 3),
  sourceRow('hn', 'Hacker News', 'community', 0),
  sourceRow('people', 'Field Notes', 'people', 0),
  sourceRow('research', 'Lantern Evals', 'research', 0),
  sourceRow('papers', 'Daily Papers', 'research', null, 1),
  sourceRow('releases', 'Quay releases', 'releases', 0),
]
