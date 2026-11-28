-- Search that copes with a question. Until now every word had to match, so
-- "Was there something about a Riemann Hypothesis" found nothing: no story
-- contains "something".
--
-- Now each word of the question is a term of its own:
--   * Stories that match the old strict query (every word, "phrases", -minus)
--     still come first.
--   * Words that say nothing about a topic (something, news, latest ...) are
--     left out unless the question has no other word.
--   * A term that matches nothing as written is tried as the beginning of a
--     word, so "rieman" finds "riemann". Only then: as a prefix on every
--     term, "open" would bring in every OpenAI story.
--   * A rare term weighs more than a common one. A story's rank is the share
--     of the question it covers; stories below 60 % of the best one are left
--     out, so "anthropic riemann" does not list every Anthropic story.
--
-- What the reader typed only ever goes through phraseto_tsquery and
-- websearch_to_tsquery, which accept any text. The one cast to tsquery is of
-- Postgres' own output for a single lexeme.
--
-- Name and arguments stay, so the site's call does not change. The result no
-- longer carries score_reason and major, which the site has stopped showing.
-- Every column below is qualified on purpose: the names of the result columns
-- are also parameters inside the function, and an unqualified `id` or `day`
-- would mean the (empty) parameter.

drop function public.search_stories(text, integer, integer);

create function public.search_stories(q text, max_results integer default 30, skip integer default 0)
returns table (
  id bigint, day date, title text, summary text, why_it_matters text, category text,
  tags text[], impact smallint, fit smallint, coverage smallint, score smallint,
  links jsonb, source_count smallint, rank real
)
language sql stable
set search_path = ''
as $$
  with input as (
    select left(btrim(coalesce(search_stories.q, '')), 200) as text
  ),
  -- The old behaviour: every word, phrases in quotes, minus excludes.
  strict as (
    select websearch_to_tsquery('english', i.text) as tq from input i
  ),
  -- Words of a question that say nothing about the topic.
  filler as (
    select tsvector_to_array(to_tsvector('english',
      'something anything everything nothing thing things stuff news new latest recent recently lately today yesterday week month tell show find know heard hear happen happened happening going mention mentioned article articles story stories post posts update updates please thanks info information anyone remember look looking read saw seen talk talked discuss regarding related give want need summary summarize explain details')) as stems
  ),
  -- One row per word, "phrase" or -negation. A hyphen before a letter is read
  -- as a space, so "claude-code" is the two words the stories contain.
  raw as (
    select m.ord, m.part[1] = '-' as negative, m.part[2] is not null as quoted,
           regexp_replace(coalesce(m.part[2], m.part[3]), '-(?=[[:alpha:]])', ' ', 'g') as word
    from input i, regexp_matches(i.text, '(-?)(?:"([^"]*)"|([^\s"]+))', 'g') with ordinality as m(part, ord)
  ),
  -- "GPT-6.2" is stored as 'gpt' and '-6.2', so a number also matches its negative form.
  parsed as (
    select r.ord, r.negative, r.quoted, r.word ~ '^\d+(\.\d+)*$' as is_number,
           case when r.word ~ '^\d+(\.\d+)*$'
                then phraseto_tsquery('english', r.word) || phraseto_tsquery('english', '-' || r.word)
                else phraseto_tsquery('english', r.word) end as tq,
           tsvector_to_array(to_tsvector('english', r.word)) as lexemes
    from raw r
  ),
  -- Stop words ("was", "there", "about") produce an empty query and drop out here.
  words as (
    select p.ord, p.negative, p.is_number, p.tq, (not p.quoted and p.lexemes <@ f.stems) as is_filler
    from parsed p cross join filler f
    where numnode(p.tq) > 0
  ),
  -- The terms to look for. Filler counts only when nothing else is left.
  -- ptq is the same lexeme as the beginning of a word, for lexemes of four
  -- letters or more.
  terms as (
    select row_number() over (order by min(w.ord)) as n, w.tq, bool_and(w.is_number) as is_number,
           case when numnode(w.tq) = 1 and length(w.tq::text) >= 6 and w.tq::text !~ '^''[-0-9]'
                then (w.tq::text || ':*')::tsquery end as ptq
    from words w
    where not w.negative
      and (not w.is_filler or not exists (select 1 from words x where not x.negative and not x.is_filler))
    group by w.tq
    order by min(w.ord)
    limit 12
  ),
  exact as (
    select tm.n, s.id, 1.0::float8 as quality, ts_rank('{0,0,0,1}', s.search, tm.tq) > 0 as in_title
    from terms tm join public.stories s on s.search @@ tm.tq
  ),
  -- Only for a term that matched nothing as written.
  prefixed as (
    select tm.n, s.id, 0.8::float8 as quality, ts_rank('{0,0,0,1}', s.search, tm.ptq) > 0 as in_title
    from (select x.n, x.ptq from terms x where x.ptq is not null and x.n not in (select e.n from exact e)) tm
    join public.stories s on s.search @@ tm.ptq
  ),
  hits as (
    select e.n, e.id, e.quality, e.in_title from exact e
    union all
    select p.n, p.id, p.quality, p.in_title from prefixed p
  ),
  -- A rare term weighs more than a common one; a bare number weighs little.
  -- A term that matched no story has no row here and so costs nothing.
  weights as (
    select h.n,
           ln(1 + (select count(*) from public.stories)::float8 / count(*))
             * (select case when tm.is_number then 0.3 else 1 end from terms tm where tm.n = h.n) as w
    from hits h group by h.n
  ),
  -- cover: the share of the question a story matches. headline: the share matched in its title.
  scored as (
    select h.id,
           round((sum(w.w * h.quality) / (select sum(x.w) from weights x))::numeric, 2) as cover,
           round((coalesce(sum(w.w) filter (where h.in_title), 0) / (select sum(x.w) from weights x))::numeric, 2) as headline
    from hits h join weights w on w.n = h.n
    group by h.id
  ),
  candidates as (
    select s.id, s.day, s.title, s.summary, s.why_it_matters, s.category, s.tags, s.impact, s.fit, s.coverage, s.score,
           s.links, s.source_count, c.cover, c.headline,
           (numnode(st.tq) > 0 and s.search @@ st.tq) as is_strict
    from scored c join public.stories s on s.id = c.id cross join strict st
    where not exists (select 1 from words x where x.negative and s.search @@ x.tq)
  )
  select c.id, c.day, c.title, c.summary, c.why_it_matters, c.category, c.tags, c.impact, c.fit, c.coverage, c.score,
         c.links, c.source_count, c.cover::real as rank
  from candidates c
  where c.is_strict or c.cover >= 0.6 * (select max(x.cover) from candidates x)
  order by c.is_strict desc, c.cover desc, c.headline desc, c.day desc, c.score desc, c.id
  limit least(greatest(search_stories.max_results, 1), 50)
  offset greatest(search_stories.skip, 0)
$$;

revoke all on function public.search_stories(text, integer, integer) from public;
grant execute on function public.search_stories(text, integer, integer) to anon, authenticated, service_role;

-- Impact now has four named steps (minor, notable, major, field-changing), kept
-- in worker/src/rank.ts and web/src/lib/rank.ts. This column's "major" (85 and
-- above) is none of them and nothing reads it; it goes in a later migration,
-- once no deployment of the site selects it any more.
comment on column public.stories.major is 'Not read any more. Impact levels are defined in worker/src/rank.ts and web/src/lib/rank.ts.';
