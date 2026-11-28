-- Search by meaning, next to search by words (0003_search.sql).
--
-- Each story gets a vector of 384 numbers that stands for what it says, made
-- by gte-small, the embedding model built into Supabase's Edge Functions
-- (supabase/functions/embed). Two texts about the same thing get vectors that
-- point the same way, whatever words they use, so "AI doing maths" can find a
-- proof of the Riemann Hypothesis.
--
-- The column is empty until the function has filled it; a story without a
-- vector is simply not found by meaning. No index: with tens of thousands of
-- rows, comparing a question with every story takes a few milliseconds.

create extension if not exists vector with schema extensions;

alter table public.stories add column embedding extensions.vector(384);

comment on column public.stories.embedding is 'What the story says, as a gte-small vector (title, summary, why it matters, tags). Written by the embed function; null until then.';
