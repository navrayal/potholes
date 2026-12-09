import "jsr:@supabase/functions-js/edge-runtime.d.ts"
import { buildRow } from "./row.ts"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

Deno.serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const built = buildRow(await req.json())
    if ('error' in built) {
      return new Response(
        JSON.stringify({ error: built.error }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }
    const dbPayload = built.row

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const rawServiceKey = Deno.env.get('SERVICE_ROLE_KEY')!
    const supabaseServiceKey = rawServiceKey ? rawServiceKey.trim() : ''
    
    if (!supabaseServiceKey) {
       throw new Error(`Configuration Error: SERVICE_ROLE_KEY is missing`)
    }

    // Check for duplicate image (prevent spamming the same image)
    const dbUrl = `${supabaseUrl}/rest/v1/potholes`
    
    const duplicateCheck = await fetch(`${dbUrl}?image_url=eq.${encodeURIComponent(dbPayload.image_url)}&select=id`, {
        headers: { 'apikey': supabaseServiceKey, 'Authorization': `Bearer ${supabaseServiceKey}` }
    })
    
    if (duplicateCheck.ok) {
        const dups = await duplicateCheck.json()
        if (dups && dups.length > 0) {
             return new Response(
                JSON.stringify({ error: 'This pothole has already been reported.' }),
                { status: 409, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
            )
        }
    }

    const response = await fetch(dbUrl, {
      method: 'POST',
      headers: {
        'apikey': supabaseServiceKey,
        'Authorization': `Bearer ${supabaseServiceKey}`,
        'Content-Type': 'application/json',
        'Prefer': 'return=representation',
        'x-client-info': 'edge-function-manual'
      },
      body: JSON.stringify(dbPayload)
    })

    if (!response.ok) {
      const errorText = await response.text()
      console.error('DB Insert Error:', response.status, errorText)
      return new Response(
        JSON.stringify({ error: `Database error (V3): ${response.status} - ${errorText}` }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const data = await response.json()

    return new Response(
      JSON.stringify(data),
      { status: 201, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  } catch (err) {
    console.error('Function error:', err)
    return new Response(
      JSON.stringify({ error: 'Internal server error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})
