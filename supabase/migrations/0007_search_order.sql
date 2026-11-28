-- Among stories that answer a question equally well, the more important one
-- comes first. Until now the newer one did: "riemann hypothesis" listed a
-- follow-up from Thursday (score 70) above the story that broke the news on
-- Sunday (score 94). The order within equal matches is now the words in the
-- title, then the score, then the day.
--
-- Meaning decides the order only among stories that cover part of the
-- question. Before, it also decided among stories that cover all of it
-- whenever the question had a filler word in it.
--
-- The stories found by meaning alone must be closer to the question than
-- 0006 asked for: at least 0.845 (was 0.82), within 0.015 of the closest
-- story (was 0.03), and at most four (was five). Tried on 18 questions against
-- 193 stories: the looser limits listed about as many unrelated stories as
-- related ones, these about one in five. They will need another look when the
-- archive is many times larger, because the closest story to any question
-- gets closer as there are more stories to choose from.
--
-- The rest of the function is as in 0006_search_by_meaning.sql. Applied to
-- the database in two steps, as `search_order` and `search_meaning_limits`.

create or replace function public.search_stories(q text, max_results integer default 30, skip integer default 0, q_embedding extensions.vector default null)
returns table (
  id bigint, day date, title text, summary text, why_it_matters text, category text,
  tags text[], impact smallint, fit smallint, coverage smallint, score smallint,
  links jsonb, source_count smallint, rank real, by_meaning boolean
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
      'something anything everything nothing thing things stuff news new latest recent recently lately today yesterday week month tell show find know heard hear happen happened happening going mention mentioned article articles story stories post posts update updates please thanks info information anyone remember look looking read saw seen talk talked discuss regarding related give want need summary summarize explain details write wrote written say said says report reported reports cover covered coverage')) as stems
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
  -- A term that no story contains weighs as much as one a single story
  -- contains: it is part of what was asked, and a story without it covers
  -- that much less of the question.
  weights as (
    select tm.n,
           ln(1 + (select count(*) from public.stories)::float8 / greatest((select count(*) from hits h where h.n = tm.n), 1))
             * case when tm.is_number then 0.3 else 1 end as w
    from terms tm
  ),
  -- cover: the share of the question a story matches. headline: the share matched in its title.
  scored as (
    select h.id,
           round((sum(w.w * h.quality) / (select sum(x.w) from weights x))::numeric, 2) as cover,
           round((coalesce(sum(w.w) filter (where h.in_title), 0) / (select sum(x.w) from weights x))::numeric, 2) as headline
    from hits h join weights w on w.n = h.n
    group by h.id
  ),
  -- How close each story's vector is to the question's: 1 is the same direction.
  -- With gte-small, a story about the question's subject reaches about 0.84 to
  -- 0.89 and the best story for a question about something else about 0.77.
  meaning as (
    select s.id, (1 - (s.embedding operator(extensions.<=>) search_stories.q_embedding))::real as sim
    from public.stories s
    where search_stories.q_embedding is not null and s.embedding is not null
  ),
  candidates as (
    select s.id, c.cover, c.headline, (numnode(st.tq) > 0 and s.search @@ st.tq) as is_strict
    from scored c join public.stories s on s.id = c.id cross join strict st
  ),
  -- Found by its words. Stories that cover the whole question are equally on
  -- topic, so among them the order is: the words in the title, then the
  -- higher score, then the newer story. Among stories that cover only part of
  -- it, and equally much, the one closer in meaning comes first; there the
  -- missing word is usually the one that mattered ("models that run on a
  -- laptop").
  worded as (
    select c.id, false as by_meaning, c.is_strict, c.cover, c.headline, m.sim
    from candidates c left join meaning m on m.id = c.id
    where c.is_strict or (c.cover >= 0.25 and c.cover >= 0.6 * (select max(x.cover) from candidates x))
  ),
  -- Found by its meaning alone: a few stories that say it in other words. They
  -- must be close to the question (0.845) and nearly as close as the closest
  -- story (within 0.015); below those lines sit stories that only share a
  -- field with the question.
  related as (
    select m.id, true as by_meaning, false as is_strict, 0::numeric as cover, 0::numeric as headline, m.sim
    from meaning m
    where m.id not in (select w.id from worded w)
      and m.sim >= 0.845
      and m.sim >= (select max(x.sim) from meaning x) - 0.015
    order by m.sim desc
    limit 4
  ),
  found as (
    select w.id, w.by_meaning, w.is_strict, w.cover, w.headline, w.sim from worded w
    union all
    select r.id, r.by_meaning, r.is_strict, r.cover, r.headline, r.sim from related r
  )
  select s.id, s.day, s.title, s.summary, s.why_it_matters, s.category, s.tags, s.impact, s.fit, s.coverage, s.score,
         s.links, s.source_count, (case when f.by_meaning then f.sim else f.cover end)::real as rank, f.by_meaning
  from found f join public.stories s on s.id = f.id
  where not exists (select 1 from words x where x.negative and s.search @@ x.tq)
  order by f.by_meaning, f.is_strict desc, f.cover desc, (case when f.is_strict or f.cover >= 1 then null else f.sim end) desc nulls last, f.headline desc, s.score desc, s.day desc, s.id
  limit least(greatest(search_stories.max_results, 1), 50)
  offset greatest(search_stories.skip, 0)
$$;
