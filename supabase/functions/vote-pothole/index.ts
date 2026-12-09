import "jsr:@supabase/functions-js/edge-runtime.d.ts"
import { parseVoteId, parseVoterId, clientIp, voterKey, voteStatus, DAILY_NETWORK_CAP } from "./vote.ts"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

function reply(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
}

const MESSAGES = { 404: 'Pothole not found', 409: 'Already counted', 429: 'Too many hits from this network today' } as const

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const body = await req.json().catch(() => null)
    const id = parseVoteId(body)
    if (id === null) return reply(400, { error: 'Missing pothole ID' })

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const serviceKey = (Deno.env.get('SERVICE_ROLE_KEY') ?? '').trim()
    if (!serviceKey) throw new Error('SERVICE_ROLE_KEY is missing')

    // One vote per pothole per browser, and at most DAILY_NETWORK_CAP a day per network.
    // An older page that sends no browser id is treated as one voter per network.
    const network = await voterKey(clientIp(req.headers), serviceKey)
    const browserId = parseVoterId(body)
    const voter = browserId ? `b:${browserId}` : `n:${network}`
    const res = await fetch(`${supabaseUrl}/rest/v1/rpc/cast_vote`, {
      method: 'POST',
      headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_id: id, p_voter: voter, p_network: network, p_cap: DAILY_NETWORK_CAP })
    })
    if (!res.ok) throw new Error(`cast_vote failed (${res.status})`)

    const result = (await res.json()) as number | null
    const status = voteStatus(result)
    return status === 200 ? reply(200, { new_votes: result }) : reply(status, { error: MESSAGES[status] })
  } catch (err) {
    console.error('Vote error:', err)
    return reply(500, { error: 'Internal server error' })
  }
})
