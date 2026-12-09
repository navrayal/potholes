// Helpers for vote-pothole. Plain TypeScript with no Deno imports, so the
// site's test runner can check them too.

// The pothole id from the request body: a positive whole number, sent as a number or digits
export function parseVoteId(body: any): number | null {
  const raw = body?.id;
  const id = typeof raw === 'number' ? raw : typeof raw === 'string' && /^\d+$/.test(raw) ? Number(raw) : NaN;
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

// Hits one network may give one pothole per day, so clearing the browser can't stack up votes
export const DAILY_NETWORK_CAP = 20;

// The browser's own random id (same pattern the site makes), or null when missing or malformed
export function parseVoterId(body: any): string | null {
  const v = body?.voter;
  return typeof v === 'string' && /^[A-Za-z0-9-]{16,64}$/.test(v) ? v : null;
}

// The caller's IP: the first address Supabase's proxy passes along
export function clientIp(headers: Headers): string {
  return (headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || 'unknown';
}

// Who voted, as a scrambled code: the same IP always gives the same code,
// but the IP can't be read back from it without the secret
export async function voterKey(ip: string, secret: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(ip));
  return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, '0')).join('');
}

// What cast_vote returned, as an HTTP status: null means no such pothole,
// -1 means this voter already counted, -2 means the network's daily cap is reached,
// anything else is the new total
export function voteStatus(result: number | null): 200 | 404 | 409 | 429 {
  if (result === null) return 404;
  if (result === -1) return 409;
  if (result === -2) return 429;
  return 200;
}
