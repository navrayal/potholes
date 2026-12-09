// Types
export interface Report {
  id: string;
  image_url: string;
  location: string | { lat: number; lng: number; name?: string };
  severity: number;
  votes: number;
  created_at: string;
  isLocal?: boolean;
}

type ReportLocation = Report['location'] | null | undefined;

// Severity configuration
// note: the joke line shown with each pothole
// label: the plain depth word; name: the pothole's nickname at that depth
// depth: how deep that roughly is; survival: the (made up) odds a car drives out fine, in %;
// drive: what happens on the depth scale's test drive; color: the level's badge colour
export const SIZES = [
  { level: 1, color: '#F4C400', label: 'Mild', name: 'Coffee Spiller', note: 'An early, modest work. Rattles teeth, spares tyres.', depth: '2 to 5 cm', survival: 99, drive: 'Made it. Your coffee did not.' },
  { level: 2, color: '#E8A510', label: 'Moderate', name: 'Ankle Breaker', note: 'A favourite among commuters and their spines.', depth: '5 to 10 cm', survival: 95, drive: 'A thud, a wobble, mild regret.' },
  { level: 3, color: '#E87B1A', label: 'Serious', name: 'Spine Adjuster', note: 'Best experienced at speed, and only once.', depth: '10 to 15 cm', survival: 85, drive: 'Every passenger is now 2 cm shorter.' },
  { level: 4, color: '#E84A1A', label: 'Severe', name: 'Rim Reaper', note: 'Has ended the careers of several hubcaps.', depth: '15 to 20 cm', survival: 60, drive: 'Made it. One hubcap stayed behind.' },
  { level: 5, color: '#C92A18', label: 'Critical', name: 'Suspension Assassin', note: 'Visitors are advised to approach on foot.', depth: '20 to 30 cm', survival: 35, drive: 'The springs have filed for retirement.' },
  { level: 6, color: '#2B6E82', label: 'Extreme', name: 'Swimming Pool', note: 'Fills up every monsoon. Swimming lessons included.', depth: '30 to 45 cm', survival: 20, drive: 'Splash. The duck is unharmed.' },
  { level: 7, color: '#7D3A24', label: 'Catastrophic', name: 'Pedestrian Abyss', note: 'Large enough to deserve its own PIN code.', depth: '45 to 75 cm', survival: 5, drive: 'Stuck. Call a crane, and a priest.' },
  { level: 8, color: '#7C3AED', label: 'Apocalyptic', name: 'Black Hole', note: 'Scientists are still looking for the bottom.', depth: 'Unknown', survival: 0, drive: 'Car not found. Search called off.' }
];

const INK = '#161615';
const BONE = '#FAF8F3';

// Relative brightness of a #RRGGBB colour, 0 (black) to 1 (white), as WCAG measures it
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map(i => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

// Contrast between two #RRGGBB colours, 1 to 21
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

// Text colour for a label on a level's badge: ink or bone, whichever reads better
export function badgeText(color: string): string {
  return contrast(color, INK) >= contrast(color, BONE) ? INK : BONE;
}

// Whole days since the report, or null for a missing or invalid date
export function daysOnDisplay(dateStr: string, now: Date = new Date()): number | null {
  const time = new Date(dateStr).getTime();
  if (!dateStr || Number.isNaN(time)) return null;
  return Math.max(0, Math.floor((now.getTime() - time) / 86400000));
}

export function formatHits(votes: number): string {
  if (!votes) return 'Nobody has admitted hitting it yet';
  return votes === 1 ? '1 person hit this' : `${votes.toLocaleString('en-IN')} people hit this`;
}

// The largest age in the list, in whole days; null for an empty list or when no
// report has a valid date
export function oldestOpenDays(list: Report[], now: Date = new Date()): number | null {
  let oldest: number | null = null;
  for (const r of list) {
    const days = daysOnDisplay(r.created_at, now);
    if (days !== null && (oldest === null || days > oldest)) oldest = days;
  }
  return oldest;
}

// How many reports were created within the last `days` days, today included;
// reports with a missing or invalid date are left out
export function countSince(list: Report[], days: number, now: Date = new Date()): number {
  const cutoff = now.getTime() - days * 86400000;
  return list.filter(r => {
    const time = new Date(r.created_at).getTime();
    return !Number.isNaN(time) && time >= cutoff;
  }).length;
}

// Ask Cloudinary for a cropped, compressed copy; other image hosts are used as they are
export function imageAt(url: string, width: number, height: number): string {
  if (!url.includes('res.cloudinary.com')) return url;
  return url.replace('/upload/', `/upload/w_${width},h_${height},c_fill,f_auto,q_auto/`);
}

// Short age of a report, e.g. "280 days old"; empty for a bad date
export function formatAge(dateStr: string, now: Date = new Date()): string {
  const days = daysOnDisplay(dateStr, now);
  if (days === null) return '';
  if (days === 0) return 'New today';
  return `${days.toLocaleString('en-IN')} ${days === 1 ? 'day' : 'days'} old`;
}

export function getSizeFromSeverity(sev: number) {
  return SIZES.find(s => s.level === Number(sev)) || SIZES[0];
}

// Number of reports at each depth level, 1 to 8; unknown levels count as level 1, like getSizeFromSeverity
export function countByLevel(list: Report[]): Record<number, number> {
  const counts: Record<number, number> = Object.fromEntries(SIZES.map(s => [s.level, 0]));
  for (const r of list) counts[getSizeFromSeverity(r.severity).level] += 1;
  return counts;
}

// What pops up over the vote button when someone hits a pothole
export const JOLT_LINES = ['THUD.', 'OOF.', 'Ouch. Logged.', 'Spine adjusted.', 'Rim check!', 'Suspension noted.'];

// A line from JOLT_LINES; random by default, `random` is for tests
export function pickJoltLine(random: () => number = Math.random): string {
  const i = Math.floor(random() * JOLT_LINES.length);
  return JOLT_LINES[Math.min(Math.max(i, 0), JOLT_LINES.length - 1)];
}

// The first letter of a part in upper case, leaving the rest as typed; a part
// starting with a non-letter (e.g. "#5 road") is returned unchanged
const capitalize = (part: string): string => part.charAt(0).toUpperCase() + part.slice(1);

// The short place name shown on a card: the first and last meaningful parts of the
// address, each starting with a capital letter, with "India", state names, PIN codes
// and GPS text left out. When nothing readable remains it falls back to the state,
// or "Somewhere on Earth".
export function getDisplayLocation(loc: ReportLocation): string {
  const text = fullLocation(loc);
  if (!text) return 'Somewhere on Earth';
  let state: string | null = null;
  const parts: string[] = [];
  for (const raw of text.split(',')) {
    const part = raw.trim().replace(/\s\d{6}$/, '').trim();
    if (!part || /^\d+$/.test(part)) continue;
    if (part.toLowerCase() === 'india') continue;
    const named = STATES.find(s => s.toLowerCase() === part.toLowerCase());
    if (named) {
      state ??= named;
      continue;
    }
    parts.push(capitalize(part));
  }
  if (parts.length >= 2) {
    const first = parts[0];
    const last = parts[parts.length - 1];
    return first.toLowerCase() === last.toLowerCase() ? first : `${first}, ${last}`;
  }
  if (parts.length === 1) return state ? `${parts[0]}, ${state}` : parts[0];
  return state ?? 'Somewhere on Earth';
}

// The whole address as typed or found, without any GPS suffix; empty when there is none
export function fullLocation(loc: ReportLocation): string {
  if (!loc) return '';
  const text = typeof loc === 'string' ? loc : loc.name || '';
  if (text.startsWith('GPS:') || text === 'Unknown Location') return '';
  return text.split(' (GPS:')[0].trim();
}

// Map coordinates of a report: stored ones, or the "GPS: lat, lng" text older reports carry
export function coordsOf(loc: ReportLocation): { lat: number; lng: number } | null {
  if (!loc) return null;
  if (typeof loc === 'object') {
    return Number.isFinite(loc.lat) && Number.isFinite(loc.lng) ? { lat: loc.lat, lng: loc.lng } : null;
  }
  const match = loc.match(/GPS:\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/);
  if (!match) return null;
  const lat = Number(match[1]);
  const lng = Number(match[2]);
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  return { lat, lng };
}

// Look up a typed place name once at upload time and store the coordinates
// with the report, so the map never has to guess it later. One request per
// report is within OpenStreetMap's usage policy.
export async function geocodeName(name: string): Promise<{ lat: number; lng: number } | null> {
  const q = name.trim();
  if (!q || q.startsWith('GPS:')) return null;
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=in&q=${encodeURIComponent(q)}`
    );
    if (!res.ok) return null;
    const [hit] = await res.json();
    return hit ? { lat: Number(hit.lat), lng: Number(hit.lon) } : null;
  } catch {
    return null;
  }
}

// The address to look up on the map, or '' when there is none. A single name like "bhopal" is
// looked up too; its pin is only as exact as the town it matches.
export function geocodeQuery(loc: ReportLocation): string {
  const text = fullLocation(loc);
  return text.split(',').some(part => part.trim()) ? text : '';
}

// Addresses to try in turn when the full one finds nothing: drop the most specific part each time,
// keeping at least two parts, e.g. "Tanji Nagar, Kurar Village, Malad East, Mumbai" then "Kurar Village, Malad East, Mumbai".
// A single name gets one try as it is.
export function geocodeFallbacks(query: string, limit = 3): string[] {
  const parts = query.split(',').map(part => part.trim()).filter(Boolean);
  if (parts.length === 1) return limit > 0 ? [parts[0]] : [];
  const tries: string[] = [];
  for (let start = 0; parts.length - start >= 2 && tries.length < limit; start++) {
    tries.push(parts.slice(start).join(', '));
  }
  return tries;
}

// Indian states and union territories, for the leaderboard
export const STATES = [
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Goa', 'Gujarat', 'Haryana',
  'Himachal Pradesh', 'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur',
  'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana',
  'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal', 'Andaman and Nicobar Islands', 'Chandigarh',
  'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Jammu and Kashmir', 'Ladakh', 'Lakshadweep', 'Puducherry'
];

// The state named in an address, or null; longer names are tried first so "Uttar Pradesh" never matches "Pradesh" alone
const STATE_PATTERNS = [...STATES]
  .sort((a, b) => b.length - a.length)
  .map(name => ({ name, pattern: new RegExp(`(^|[^a-z])${name.toLowerCase()}([^a-z]|$)`) }));

export function stateOf(loc: ReportLocation): string | null {
  const text = fullLocation(loc).toLowerCase();
  if (!text) return null;
  return STATE_PATTERNS.find(s => s.pattern.test(text))?.name ?? null;
}

// States ranked by total hits, then by number of potholes, then by name; states with
// zero hits and reports with no known state are left out
export function rankStates(list: Report[]): { state: string; potholes: number; hits: number }[] {
  const totals = new Map<string, { state: string; potholes: number; hits: number }>();
  for (const r of list) {
    const state = stateOf(r.location);
    if (!state) continue;
    const row = totals.get(state) ?? { state, potholes: 0, hits: 0 };
    row.potholes += 1;
    row.hits += Number(r.votes) || 0;
    totals.set(state, row);
  }
  return [...totals.values()]
    .filter(row => row.hits > 0)
    .sort((a, b) => b.hits - a.hits || b.potholes - a.potholes || a.state.localeCompare(b.state));
}

// Number of reports per state; reports with no known state are left out
export function countByState(list: Report[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const r of list) {
    const state = stateOf(r.location);
    if (state) counts.set(state, (counts.get(state) ?? 0) + 1);
  }
  return counts;
}

// How strongly the map shades a state, from 0 (no reports) to SHADE_LEVELS (the most).
// Square-root steps, so one busy state doesn't leave every other state pale.
export const SHADE_LEVELS = 5;

export function stateShade(count: number, max: number): number {
  if (!(count > 0) || !(max > 0)) return 0;
  return Math.min(SHADE_LEVELS, Math.ceil(SHADE_LEVELS * Math.sqrt(count / max)));
}

// One Hall of Fame award: the report it goes to, and which record it celebrates
export type Award = { kind: 'old' | 'deep' | 'rising'; data: Report };

// How far back a pothole still counts as a rising star
const RISING_DAYS = 30;

// The Hall of Fame picks, in order: the earliest report still on display, the deepest
// one (ties broken by more votes) and the rising star: the most hit report from the
// last 30 days (ties go to the newer one; it needs at least one hit). Reports whose id
// is in excludeIds are skipped, no report wins two awards, and an award with no report
// left for it is left out.
export function pickAwards(list: Report[], excludeIds: Set<string>, now: Date = new Date()): Award[] {
  const timeOf = (r: Report) => new Date(r.created_at).getTime();
  const pool = list.filter(r => !excludeIds.has(String(r.id)));
  const used = new Set<string>();
  const risingSince = now.getTime() - RISING_DAYS * 86400000;
  const isRising = (r: Report) => timeOf(r) >= risingSince && r.votes > 0;
  const bestOf = (eligible: (r: Report) => boolean, beats: (a: Report, b: Report) => boolean): Report | null =>
    pool
      .filter(r => !used.has(String(r.id)) && eligible(r))
      .reduce<Report | null>((best, r) => (!best || beats(r, best) ? r : best), null);

  const any = () => true;
  const picks: [Award['kind'], (r: Report) => boolean, (a: Report, b: Report) => boolean][] = [
    ['old', any, (a, b) => timeOf(a) < timeOf(b)],
    ['deep', any, (a, b) => a.severity > b.severity || (a.severity === b.severity && a.votes > b.votes)],
    ['rising', isRising, (a, b) => a.votes > b.votes || (a.votes === b.votes && timeOf(a) > timeOf(b))]
  ];

  const awards: Award[] = [];
  for (const [kind, eligible, beats] of picks) {
    const data = bestOf(eligible, beats);
    if (data) {
      used.add(String(data.id));
      awards.push({ kind, data });
    }
  }
  return awards;
}

// Pothole ids this browser has already voted for. Earlier versions kept a count per pothole
// ("voteCounts"), so any pothole with a count above zero also counts as voted
export function loadVotedIds(savedIds: string | null, savedCounts: string | null): Set<string> {
  const ids = new Set<string>();
  try {
    const list = JSON.parse(savedIds || '[]');
    if (Array.isArray(list)) list.forEach(id => ids.add(String(id)));
  } catch {}
  try {
    const counts = JSON.parse(savedCounts || '{}');
    if (counts && typeof counts === 'object' && !Array.isArray(counts)) {
      for (const [id, n] of Object.entries(counts)) if (Number(n) > 0) ids.add(String(id));
    }
  } catch {}
  return ids;
}

// A random id for this browser, made once and kept, so the server can allow
// one vote per pothole per browser. Same pattern the server accepts.
export const VOTER_ID_PATTERN = /^[A-Za-z0-9-]{16,64}$/;

export function getVoterId(
  storage: Pick<Storage, 'getItem' | 'setItem'>,
  makeId: () => string = () => crypto.randomUUID()
): string {
  const saved = storage.getItem('voterId');
  if (saved && VOTER_ID_PATTERN.test(saved)) return saved;
  const id = makeId();
  storage.setItem('voterId', id);
  return id;
}

export function shareUrl(origin: string, id: string): string {
  return `${origin}/?pothole=${encodeURIComponent(id)}`;
}

export function formatDate(dateStr: string, now: Date = new Date()): string {
  const date = new Date(dateStr);
  if (!dateStr || Number.isNaN(date.getTime())) return 'Unknown';
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays}d ago`;
  // The year only appears once it is not this year, e.g. "Feb 23" or "Feb 23, 2025"
  const sameYear = date.getFullYear() === now.getFullYear();
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: sameYear ? undefined : 'numeric' });
}

// Whether the visitor's system asks for reduced motion; false outside the browser
export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

// Audio
const VOTE_SOUND_B64 = "data:audio/wav;base64,UklGRnoGAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQoGAACA";
let cachedAudio: HTMLAudioElement | null = null;

export function playPopSound(enabled: boolean) {
  if (!enabled) return;
  try {
    if (!cachedAudio) {
      cachedAudio = new Audio(VOTE_SOUND_B64);
      cachedAudio.volume = 0.4;
    }
    cachedAudio.currentTime = 0;
    cachedAudio.play().catch(e => console.warn('Audio play failed', e));
  } catch (e) {
    console.warn('Audio context failed', e);
  }
}

// Environment variables
export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || '';
export const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || '';
export const CLOUDINARY_CLOUD_NAME = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME || '';
