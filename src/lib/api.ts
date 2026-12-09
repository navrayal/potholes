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

// Rows per request when loading everything; Supabase returns at most 1000 rows per request
export const ALL_BATCH = 1000;
// Stop after this many batches, so a broken server can't keep the loop going forever
const MAX_BATCHES = 50;

// Every report, newest first, loaded in batches; [] when any request fails or the config is missing
export async function fetchAllReports(fetchFn: typeof fetch = fetch): Promise<Report[]> {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return [];
  const all: Report[] = [];
  for (let batch = 0; batch < MAX_BATCHES; batch++) {
    const url = `${SUPABASE_URL}/rest/v1/potholes?select=${COLUMNS}&order=${SORT_ORDERS.recent}&limit=${ALL_BATCH}&offset=${batch * ALL_BATCH}`;
    const res = await fetchFn(url, { headers: restHeaders() });
    if (!res.ok) return [];
    const rows = await res.json();
    all.push(...(rows as any[]).map(normalizeRow));
    if (rows.length < ALL_BATCH) break;
  }
  return all;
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

// What happened to a vote: counted, already counted for this browser (409),
// the network's daily limit for this pothole reached (429), or failed
export type VoteResult = 'counted' | 'already' | 'limited' | 'failed';

// One vote per pothole per browser, sent with this browser's id
export async function sendVote(id: string | number, voter: string, fetchFn: typeof fetch = fetch): Promise<VoteResult> {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return 'failed';
  try {
    const res = await fetchFn(`${SUPABASE_URL}/functions/v1/vote-pothole`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ id, voter })
    });
    if (res.ok) return 'counted';
    if (res.status === 409) return 'already';
    return res.status === 429 ? 'limited' : 'failed';
  } catch {
    return 'failed';
  }
}
