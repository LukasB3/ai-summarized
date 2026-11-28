// After a run, the stories written today get their vectors for the search by
// meaning. The vectors are made and stored by the edge function `embed`
// (supabase/functions/embed), which runs the embedding model; the worker only
// asks it to fill in what is missing, a few stories per request, until none
// is left. A story without a vector is still found by its words.

export interface Filled {
  done: number
  // Stories still without a vector; null when the function could not say.
  left: number | null
}

export type Post = (url: string, key: string, body: unknown) => Promise<{ status: number; json: unknown }>

// One request fills this many stories: the function has two seconds of
// processor time per request.
const PER_REQUEST = 8
// Enough for a full day (MAX_STORIES) and a backlog; the next run takes the rest.
const MAX_REQUESTS = 20

const post: Post = async (url, key, body) => {
  const response = await fetch(url, {
    method: 'POST',
    // The key goes in `apikey`: it is not a JWT, so it must not be sent as a bearer token.
    // The region keeps the texts in Frankfurt, next to the database.
    headers: { apikey: key, 'Content-Type': 'application/json', 'x-region': 'eu-central-1' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(60_000),
  })
  return { status: response.status, json: await response.json().catch(() => null) }
}

export async function fillVectors(supabaseUrl: string, secretKey: string, functionName: string, send: Post = post): Promise<Filled> {
  const url = new URL(`/functions/v1/${functionName}`, supabaseUrl).toString()
  const total: Filled = { done: 0, left: null }
  for (let request = 0; request < MAX_REQUESTS; request++) {
    const { status, json } = await send(url, secretKey, { fill: PER_REQUEST })
    const answer = json as { done?: unknown; left?: unknown; error?: unknown } | null
    if (status !== 200 || typeof answer?.done !== 'number') {
      throw new Error(`the embed function answered ${status}${typeof answer?.error === 'string' ? `: ${answer.error.slice(0, 200)}` : ''}`)
    }
    total.done += answer.done
    total.left = typeof answer.left === 'number' ? answer.left : null
    // Nothing left, or nothing got done although something is left: asking again would not help.
    if (total.left === 0 || answer.done === 0) break
  }
  return total
}
