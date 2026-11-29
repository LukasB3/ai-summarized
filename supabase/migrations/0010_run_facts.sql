-- The masthead of a day says what its run did: when it finished, how many
-- sources it read and how many entries it went through. runs stays private
-- (it holds cost and token counts); this function hands out five figures of
-- one day and nothing else, with its owner's rights. A function and not a
-- view: a view over a private table would have to run with its owner's
-- rights too, which Supabase's advisor reports as an error. The advisor lists
-- this function under two warnings, "can execute SECURITY DEFINER function",
-- once for anon and once for authenticated. That is what it is for.
--
-- One row: the day's first daily run that read sources and wrote the day
-- (status ok, or capped when the budget ended it early). A briefing written
-- again later (`brief <day>`) is recorded as a daily run too, without
-- sources, and is passed over. No row for a day without such a run; the site
-- then shows the date and the number of stories only.

create function public.run_facts(of_day date)
returns table (finished_at timestamptz, sources_read integer, sources_failed integer, entries_seen integer, entries_new integer)
language sql stable
security definer
set search_path = ''
as $$
  select r.finished_at,
         (r.stats->'sources'->>'ok')::integer,
         case when jsonb_typeof(r.stats->'sources'->'failed') = 'array' then jsonb_array_length(r.stats->'sources'->'failed') else 0 end,
         (r.stats->'items'->>'seen')::integer,
         (r.stats->'items'->>'added')::integer
  from public.runs r
  where r.kind = 'daily'
    and r.day = of_day
    and r.status in ('ok', 'capped')
    and r.finished_at is not null
    and r.stats->'sources'->>'ok' is not null
  order by r.id
  limit 1
$$;

comment on function public.run_facts(date) is 'What the daily run of one day did, for the site''s masthead: finished_at, sources read and failed, entries seen and new. Nothing about cost.';

revoke all on function public.run_facts(date) from public, anon, authenticated;
grant execute on function public.run_facts(date) to anon, authenticated, service_role;
