import type { PageLoad } from './$types';

import { SUPABASE_URL, SUPABASE_ANON_KEY } from '$lib/stores';
import { normalizeRow } from '$lib/api';

// For a shared link (?pothole=id), look the pothole up before the page is sent,
// so link previews on WhatsApp, X and others show its photo
export const load: PageLoad = async ({ url, fetch }) => {
  const origin = url.origin;
  const id = url.searchParams.get('pothole') || url.searchParams.get('id');
  if (!id || !SUPABASE_URL || !SUPABASE_ANON_KEY) return { origin, shared: null };

  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/potholes?id=eq.${encodeURIComponent(id)}&select=id,location,votes,image_url,created_at,severity`,
      { headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` } }
    );
    if (!res.ok) return { origin, shared: null };
    const [row] = await res.json();
    if (!row) return { origin, shared: null };
    return { origin, shared: normalizeRow(row) };
  } catch {
    return { origin, shared: null };
  }
};
