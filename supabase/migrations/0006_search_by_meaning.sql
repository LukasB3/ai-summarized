-- Search by meaning joins search by words.
--
-- The site may now send the question as a vector too (made by the embed
-- function, like the stories' vectors in 0005_embeddings.sql). Then:
--   * stories found by their words keep their order, except that among stories
--     that contain only some of the words and cover the question equally, the
--     one closer in meaning comes first;
--   * after them come up to five stories found by meaning alone, marked
--     by_meaning, for a question that uses other words than the stories do.
-- Without a vector the function answers exactly as before, so a site that
-- sends none, or cannot get one in time, loses nothing.
--
-- The argument list grows, so the old function is dropped at the end: two
-- functions that differ only in an optional argument cannot be told apart by a
-- caller. It goes last, so that a mistake in the new one leaves the old one
-- in place.
--
-- The rest of the function is as in 0004_search_unknown_words.sql.

create function public.search_stories(q text, max_results integer default 30, skip integer default 0, q_embedding extensions.vector default null)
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
  -- Found by its words. A story that contains every word keeps the old order
  -- among its like: the words in its title, then the newest. Among stories
  -- that contain only some of the words and cover the question equally, the
  -- one closer in meaning comes first; there the missing word is usually the
  -- one that mattered ("models that run on a laptop").
  worded as (
    select c.id, false as by_meaning, c.is_strict, c.cover, c.headline, m.sim
    from candidates c left join meaning m on m.id = c.id
    where c.is_strict or (c.cover >= 0.25 and c.cover >= 0.6 * (select max(x.cover) from candidates x))
  ),
  -- Found by its meaning alone: a few stories that say it in other words. They
  -- must be close to the question (0.82) and nearly as close as the closest
  -- story (within 0.03); between those lines sit stories that only share a
  -- field with the question.
  related as (
    select m.id, true as by_meaning, false as is_strict, 0::numeric as cover, 0::numeric as headline, m.sim
    from meaning m
    where m.id not in (select w.id from worded w)
      and m.sim >= 0.82
      and m.sim >= (select max(x.sim) from meaning x) - 0.03
    order by m.sim desc
    limit 5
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
  order by f.by_meaning, f.is_strict desc, f.cover desc, (case when f.is_strict then null else f.sim end) desc nulls last, f.headline desc, s.day desc, s.score desc, s.id
  limit least(greatest(search_stories.max_results, 1), 50)
  offset greatest(search_stories.skip, 0)
$$;

revoke all on function public.search_stories(text, integer, integer, extensions.vector) from public;
grant execute on function public.search_stories(text, integer, integer, extensions.vector) to anon, authenticated, service_role;

drop function public.search_stories(text, integer, integer);
