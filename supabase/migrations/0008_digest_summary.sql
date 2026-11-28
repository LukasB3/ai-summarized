-- The day's summary becomes one text with links in it, instead of a short
-- paragraph followed by separate points.
--
-- summary holds it as paragraphs of pieces:
--   [[{"text": "Google's "}, {"text": "DeepCrossAttention", "story_id": 182}, {"text": " lets ..."}], [...]]
-- A piece with a story_id is the few words that name a development; the site
-- links them to that story's first source. overview keeps the same text as
-- one plain string, for page descriptions and for a site that does not know
-- the new column yet.
--
-- Digests written before this have an empty summary and are shown by their
-- overview. Their points stay stored; the site no longer shows points.
--
-- The numbers 0005 to 0007 belong to the search by meaning, which was applied
-- to the database before this and is merged separately.

alter table public.digests add column summary jsonb not null default '[]';

comment on column public.digests.summary is 'The summary as paragraphs of pieces: [[{text, story_id?}]]. Empty for digests from before 2026-11-29; those are shown by overview.';
