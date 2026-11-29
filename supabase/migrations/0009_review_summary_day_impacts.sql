-- The week's text becomes one summary with links in it, like the day's
-- (0008), and the lists of days and weeks show how heavy each one was.
--
-- reviews.summary holds the text as paragraphs of pieces:
--   [[{"text": "Google's "}, {"text": "DeepCrossAttention", "story_id": 182}, {"text": " lets ..."}], [...]]
-- overview keeps the same text as one plain string. Reviews written before
-- this have an empty summary and are shown by their overview. Their themes and
-- watch stay stored; the site no longer shows them and new reviews leave them
-- empty.

alter table public.reviews add column summary jsonb not null default '[]';

comment on column public.reviews.summary is 'The summary as paragraphs of pieces: [[{text, story_id?}]]. Empty for reviews from before 2026-11-29; those are shown by overview.';

-- days.impacts: the impact of every story of the day, highest first. The site
-- turns them into levels (minor, notable, major, field-changing), so the steps
-- between the levels stay in the code and are not repeated here. A new column
-- at the end; the site names the columns it selects.

create or replace view public.days with (security_invoker = true) as
  select s.day, count(*)::integer as story_count, d.headline,
         array_agg(s.impact order by s.impact desc) as impacts
  from public.stories s
  left join public.digests d on d.day = s.day
  group by s.day, d.headline;
