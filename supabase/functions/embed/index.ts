import 'jsr:@supabase/functions-js/edge-runtime.d.ts'
import { createClient } from 'jsr:@supabase/supabase-js@2'

// Text as a vector of 384 numbers, with gte-small, the embedding model that
// runs inside Supabase's Edge Functions. No other service is involved.
//
//   POST { "input": "a question" }   -> { "embeddings": [[...]] }
//   POST { "input": ["a", "b"] }     -> one vector per text, at most 8
//   POST { "fill": 8 }               -> gives up to 8 stories that have no
//                                       vector yet theirs: { "done", "left" }
//
// The site asks for the vector of a search; the worker asks to fill after a
// run. Filling writes to the database, with the secret key this function gets
// from its environment. That is safe to offer to every caller: what is written
// is the vector of a story's own published text, the same whoever asks, and
// only where there is none.
//
// The platform does not check the project's API keys for functions (they are
// not JWTs, so the function is deployed without the JWT check). So this does:
// a caller must send one of this project's keys in the `apikey` header.

const session = new Supabase.ai.Session('gte-small')

// The model reads 512 tokens; a story is about 150.
const MAX_CHARS = 1500
const MAX_INPUTS = 8
const MAX_FILL = 8

const named = (name: string): string[] => {
  try {
    return Object.values(JSON.parse(Deno.env.get(name) ?? '{}')).filter((value): value is string => typeof value === 'string')
  } catch {
    return []
  }
}

const legacy = (name: string): string[] => {
  const value = Deno.env.get(name)
  return value ? [value] : []
}

const secretKeys = [...named('SUPABASE_SECRET_KEYS'), ...legacy('SUPABASE_SERVICE_ROLE_KEY')]
const callers = new Set([...named('SUPABASE_PUBLISHABLE_KEYS'), ...legacy('SUPABASE_ANON_KEY'), ...secretKeys])

const json = (body: unknown, status = 200): Response => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

const embed = async (text: string): Promise<number[]> => (await session.run(text.slice(0, MAX_CHARS), { mean_pool: true, normalize: true })) as number[]

interface StoryText {
  id: number
  title: string
  summary: string
  why_it_matters: string
  tags: string[]
}

// What a story's vector is made from. Changing this means writing every vector again.
const storyText = (story: StoryText): string => `${story.title}. ${story.summary} ${story.why_it_matters}${story.tags.length > 0 ? ` Topics: ${story.tags.join(', ')}.` : ''}`

async function fill(wanted: number): Promise<Response> {
  const key = secretKeys[0]
  const url = Deno.env.get('SUPABASE_URL')
  if (!key || !url) return json({ error: 'this function has no key to write with' }, 500)
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
  const missing = () => db.from('stories').select('id, title, summary, why_it_matters, tags', { count: 'exact' }).is('embedding', null)

  const { data, error } = await missing().order('id', { ascending: true }).limit(wanted)
  if (error) return json({ error: `could not read the stories: ${error.message}` }, 500)
  let done = 0
  for (const story of (data ?? []) as StoryText[]) {
    const vector = await embed(storyText(story))
    const { error: failed } = await db.from('stories').update({ embedding: JSON.stringify(vector) }).eq('id', story.id)
    if (failed) return json({ error: `could not store a vector: ${failed.message}`, done }, 500)
    done++
  }
  const { count } = await missing().limit(1)
  return json({ done, left: count ?? null })
}

Deno.serve(async (request) => {
  if (request.method !== 'POST') return json({ error: 'POST only' }, 405)
  if (!callers.has(request.headers.get('apikey') ?? '')) return json({ error: 'send one of this project’s keys in the apikey header' }, 401)

  let body: { input?: unknown; fill?: unknown }
  try {
    body = await request.json()
  } catch {
    return json({ error: 'the body is not JSON' }, 400)
  }

  if (body.fill !== undefined) {
    const wanted = Math.floor(Number(body.fill))
    if (!(wanted >= 1 && wanted <= MAX_FILL)) return json({ error: `fill takes a number from 1 to ${MAX_FILL}` }, 400)
    return fill(wanted)
  }

  const input = Array.isArray(body.input) ? body.input : [body.input]
  if (input.length === 0 || input.length > MAX_INPUTS || !input.every((text): text is string => typeof text === 'string' && text.trim() !== '')) {
    return json({ error: `input is a text or a list of 1 to ${MAX_INPUTS} texts` }, 400)
  }
  const started = performance.now()
  const embeddings: number[][] = []
  for (const text of input) embeddings.push(await embed(text))
  // How long the model took, for whoever tunes the search's time limit.
  return json({ embeddings, ms: Math.round(performance.now() - started) })
})
