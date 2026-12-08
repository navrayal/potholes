import { SUPABASE_URL, SUPABASE_ANON_KEY, type Report } from '$lib/stores';

// The columns every list view needs; kept in one place so the queries stay in sync
const COLUMNS = 'id,location,votes,image_url,created_at,severity';

// Sorts the register page can ask for; each maps to a PostgREST order with a stable tie-break
export type PageSort = 'recent' | 'votes' | 'severity' | 'oldest';

export const PAGE_SIZE = 9;

const SORT_ORDERS: Record<PageSort, string> = {
  recent: 'created_at.desc,id.desc',
  votes: 'votes.desc,created_at.desc,id.desc',
  severity: 'severity.desc,created_at.desc,id.desc',
  oldest: 'created_at.asc,id.asc'
};

function restHeaders(): Record<string, string> {
  return { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` };
}

// A row straight from PostgREST: the location is parsed when it is a JSON
// string, and kept exactly as it is otherwise (including malformed JSON)
export function normalizeRow(row: any): Report {
  let location = row.location;
  try {
    if (typeof location === 'string' && location.startsWith('{')) location = JSON.parse(location);
  } catch {}
  return { ...row, location } as Report;
}

// The recent 100 plus the top 3 by votes, merged, de-duplicated by id and
// sorted newest first; [] when the request fails or the config is missing
export async function fetchAllReports(fetchFn: typeof fetch = fetch): Promise<Report[]> {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return [];
  const [recentRes, topRes] = await Promise.all([
    fetchFn(`${SUPABASE_URL}/rest/v1/potholes?select=${COLUMNS}&order=created_at.desc&limit=100`, { headers: restHeaders() }),
    fetchFn(`${SUPABASE_URL}/rest/v1/potholes?select=${COLUMNS}&order=votes.desc&limit=3`, { headers: restHeaders() })
  ]);
  if (!recentRes.ok || !topRes.ok) return [];
  const recentData = await recentRes.json();
  const topData = await topRes.json();

  const uniqueMap = new Map<string, Report>();
  for (const item of [...recentData, ...topData]) {
    if (!uniqueMap.has(item.id)) uniqueMap.set(item.id, normalizeRow(item));
  }
  return Array.from(uniqueMap.values()).sort((a, b) =>
    new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );
}

// The URL one page of the register is fetched from
export function reportPageUrl(sort: PageSort, offset: number): string {
  return `${SUPABASE_URL}/rest/v1/potholes?select=${COLUMNS}&order=${SORT_ORDERS[sort]}&limit=${PAGE_SIZE}&offset=${offset}`;
}

// One server-side page of PAGE_SIZE rows; throws on a non-ok response
export async function fetchReportPage(sort: PageSort, offset: number, fetchFn: typeof fetch = fetch): Promise<Report[]> {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return [];
  const res = await fetchFn(reportPageUrl(sort, offset), { headers: restHeaders() });
  if (!res.ok) throw new Error(`Failed to load potholes (${res.status})`);
  const data = await res.json();
  return (data as any[]).map(normalizeRow);
}

// One vote per pothole per browser; false when the vote did not count
export async function sendVote(id: string | number, fetchFn: typeof fetch = fetch): Promise<boolean> {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return false;
  try {
    const res = await fetchFn(`${SUPABASE_URL}/functions/v1/vote-pothole`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ id })
    });
    return res.ok;
  } catch {
    return false;
  }
}
