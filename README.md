# ai-summarized

A daily digest of AI news at [ai-summarized.lukasbossert.com](https://ai-summarized.lukasbossert.com).

Every morning a job collects new entries from about fifty feeds, pages and APIs
(labs, press, community, research), merges reports about the same event into
one story, and has Claude summarise and score each story. The site shows a
briefing of the day, the stories ranked by relevance, an archive, a weekly
review and a search.

## How a story is ranked

Each story gets two scores from 0 to 100, both judged against a fixed scale:

- **Impact**: how much it changes the field on its own.
- **Fit**: how well it matches the interest profile in `worker/profile.md`.

The final score is `0.6 × impact + 0.4 × fit`, plus up to 10 points for
coverage by several independent outlets. A company's own channels (its news
page, its blog, its release notes) count as one outlet.

Impact also has a name, at the steps the scoring prompt gives the model: minor
below 40, notable from 40, major from 70, field-changing from 90. A day is
ranked by score, with a field-changing story first whatever its fit; the reader
can rank it by impact alone or by fit alone instead. The steps are defined in
`worker/src/rank.ts` and `web/src/lib/rank.ts` and must agree.

## Layout

| Folder | What it is |
|---|---|
| `worker/` | The daily and weekly job: Node 22, TypeScript, Anthropic SDK |
| `web/` | The site: Next.js on Vercel |
| `supabase/migrations/` | Database schema (Postgres on Supabase) |
| `supabase/functions/embed/` | Edge function that turns text into a vector, for the search by meaning |
| `infra/` | Server setup, deploy script, systemd units |

## The daily run

`worker/src/daily.ts`, every morning at 06:55 Europe/Berlin:

1. **Collect** every source in `worker/src/sources.ts`. A source that fails is recorded and skipped.
2. **Triage** each new entry with a small model: AI news or not, and roughly how relevant.
3. **Cluster** the entries that passed: reports about the same event become one story, and a report that only repeats a published story joins it.
4. **Summarise and score** each new story with a stronger model, from the reports and the text of the main article.
5. **Rank** with the formula above.
6. **Brief**: a headline and one summary of the day, written from the stored stories.
7. **Vectors**: the new stories get their vector for the search by meaning. A failure here does not fail the run.

A run stops asking the model when it has spent its budget (`RUN_BUDGET_USD`, 2 dollars by default) and records that. It can be started again on the same day without writing anything twice. On Sunday evening a second job writes the weekly review from the week's 25 best stories.

A day's briefing is a headline and one summary of 150 to 200 words. The summary is stored as pieces of text, and the words that name a development carry the story they come from; the site makes them links to that story's source. A weekly review is written and stored the same way, in 180 to 240 words.

Text from feeds and articles is untrusted input: the model gets no tools, answers in a fixed schema, and the worker refuses to fetch addresses inside private networks.

## Commands

```bash
cd worker
npm ci
npm test                      # unit tests and whole runs against fakes
npm run typecheck
npx tsx src/main.ts collect   # read all sources and print what they hold; no database, no model, no cost
```

Two more commands write a text again from the stories already stored, each with one model call: `brief <YYYY-MM-DD>` for a day's briefing, `weekly <YYYY-MM-DD>` for the review of that day's week.

On the server (`infra/provision.sh` once, then `infra/deploy.sh <ref>`):

```bash
systemctl start ai-summarized-digest     # run now
journalctl -u ai-summarized-digest -n 50  # what the last run did
```

The two secrets (`ANTHROPIC_API_KEY`, `SUPABASE_SECRET_KEY`) are stored on the server with `ai-summarized-secret <NAME>`, which asks for the value without showing it.

## The site

`web/` is a Next.js app on Vercel. It only reads: pages are rendered on the server from Supabase with the publishable key and rebuilt at most every five minutes. The browser talks to nobody but the site itself: no cookies, no analytics, fonts served from here.

A story is a compact row: a block of one to four cells in the colour of its impact level, its rank, its title and one line of numbers. That line opens the summary, why it matters and the outlets; stories of major impact or more are open from the start. Every title has the same size. Above the list a strip shows the day as one cell per story, in the order of the list, and each cell leads to its story. A long day shows its first twelve stories and opens the rest on request. On a wide screen the list stands beside the briefing, and the briefing stays in view while the list runs: one taller than the window is held with its end in view and its beginning under the strip (`web/src/lib/hold.ts`). Ranking, category filter, the fold and what is open run in the browser and keep nothing on the device; without scripts the page shows every story by score, and each story still opens.

The top of a day says what its run did: when it finished, how many sources it read, and how many entries it saw and how many of them were new. The figures come from `run_facts` (`supabase/migrations/0010_run_facts.sql`), a function that hands out these and nothing else from the private table of runs.

A week's page lists the stories it is remembered for: a score of 70 or more or major impact, at least five, at most ten.

The search (`supabase/migrations/0003_search.sql`, `0004_search_unknown_words.sql`) takes a question as well as keywords: words that say nothing about a topic are left out, a story ranks by how much of the rest it covers, rare words weigh more, and a word that matches nothing is tried as the beginning of a word. A word no story contains counts against every story, and a story must cover a quarter of the question to be listed. Quotes and a minus work as usual. Among stories that answer equally well, the higher score comes first.

The search also finds stories by meaning (`0005_embeddings.sql` to `0007_search_order.sql`). Every story has a vector made by `gte-small`, the embedding model that runs inside Supabase's Edge Functions (`supabase/functions/embed`); no other service is involved. A search has its question turned into a vector by the same function, waits at most 1.5 seconds for it, and otherwise goes on with the words alone. The vector orders the stories that contain only some of the words, and up to four stories that contain none of them but are close in meaning are listed separately as "Related by meaning". Deploy the function with the Supabase MCP or `supabase functions deploy embed --no-verify-jwt`; it checks the project's API key itself.

```bash
cd web
npm ci
npm run dev     # without SUPABASE_URL it shows built-in sample data
npm test
npm run typecheck
```

## What the site shows

Only a story's title, a summary written for this site, and links to the
sources. No article text and no images are copied.
