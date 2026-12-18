# AI, summarized

A daily digest of AI news. Every morning a job reads about fifty sources, merges reports about the same event into one story, and has Claude summarise and score each story.

**Live:** [ai-summarized.lukasbossert.com](https://ai-summarized.lukasbossert.com)

![A day on the site: the briefing on the left, the ranked stories on the right](docs/screenshot.webp)

## What it does

- A briefing for every day: a headline and a summary of 150 to 200 words, with links to the sources
- The day's stories in ranked order, each with a summary, why it matters and who reported it
- An archive and a review of every week
- A search that takes keywords or a whole question and also finds stories by meaning
- Only titles, summaries written for this site and links are shown. No article text and no images are copied.

## How it works

```mermaid
flowchart LR
  S[About fifty sources<br/>feeds, pages, APIs] --> C[Collect]
  C --> T[Triage<br/>Haiku]
  T --> K[Cluster<br/>Sonnet]
  K --> U[Summarise and score<br/>Sonnet]
  U --> R[Rank]
  R --> B[Briefing<br/>Opus]
  B --> D[(Postgres)]
  D --> W[Next.js site]
```

The job runs on a small server at 06:55 and writes to Postgres on Supabase. The site only reads.

- A source that fails is recorded and skipped, and the Sources page shows it.
- A run stops calling the model once it has spent its budget (2 dollars by default). It can be started again on the same day without writing anything twice.
- Text from feeds and articles is untrusted input: the model gets no tools and answers in a fixed schema, and the worker refuses to fetch addresses inside private networks.
- For the search by meaning every story gets a vector from `gte-small`, which runs in a Supabase Edge Function, so no other service is involved.

## How a story is ranked

Claude gives every story two numbers from 0 to 100:

- Impact is how much the story changes the field on its own.
- Fit is how well it matches my personal interests: new models and releases, developer tools and agents, alignment and AI risk, and research on AI consciousness. Funding rounds, executive moves and market commentary score low.

```
score = 0.6 × impact + 0.4 × fit + coverage (0 to 10)
```

Coverage rewards a story that several independent outlets report. One outlet gives nothing, and a company's own channels (news page, blog, release notes) count as one outlet, because a company saying something twice is not coverage.

| Impact | Level |
| --- | --- |
| 90 and above | field-changing |
| 70 to 89 | major |
| 40 to 69 | notable |
| below 40 | minor |

A day is ranked by score, with a field-changing story first whatever its fit. On the site you can rank by impact alone or by fit alone instead.

## Stack

TypeScript on Node 22 · Anthropic SDK · Next.js on Vercel · Supabase (Postgres, pgvector, Edge Functions) · systemd timers on a Hetzner server

## Development

```sh
cd worker && npm ci && npm test       # unit tests and whole runs against fakes
npx tsx src/main.ts collect           # reads all sources and prints what they hold: no database, no model, no cost
cd ../web && npm ci && npm run dev    # shows built-in sample data when no database is set
```
