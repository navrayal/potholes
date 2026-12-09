import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  daysOnDisplay, oldestOpenDays, countSince, pickAwards, formatAge, formatHits, imageAt, getSizeFromSeverity, SIZES, getDisplayLocation, fullLocation,
  coordsOf, geocodeQuery, geocodeFallbacks, stateOf, rankStates, countByState, stateShade, SHADE_LEVELS, countByLevel, pickJoltLine, JOLT_LINES, loadVotedIds, getVoterId, VOTER_ID_PATTERN, shareUrl,
  formatDate, prefersReducedMotion, contrast, badgeText, type Report
} from './stores';

const NOW = new Date('2026-11-30T12:00:00Z');
const daysAgo = (n: number) => new Date(NOW.getTime() - n * 86400000).toISOString();

function report(overrides: Partial<Report> = {}): Report {
  return {
    id: '113',
    image_url: 'https://res.cloudinary.com/demo/image/upload/v1/pothole.jpg',
    location: 'Goregaon, Mumbai, Maharashtra 400063, India',
    severity: 2,
    votes: 79,
    created_at: daysAgo(280),
    ...overrides
  };
}

describe('daysOnDisplay', () => {
  it('counts whole days since the report', () => {
    expect(daysOnDisplay(daysAgo(280), NOW)).toBe(280);
    expect(daysOnDisplay(daysAgo(0.5), NOW)).toBe(0);
  });
  it('never goes below zero for a future date', () => {
    expect(daysOnDisplay(daysAgo(-3), NOW)).toBe(0);
  });
  it('returns null for a missing or invalid date', () => {
    expect(daysOnDisplay('', NOW)).toBeNull();
    expect(daysOnDisplay('not a date', NOW)).toBeNull();
  });
});

describe('oldestOpenDays', () => {
  it('returns the largest age in the list', () => {
    const list = [
      report({ id: '1', created_at: daysAgo(10) }),
      report({ id: '2', created_at: daysAgo(280) }),
      report({ id: '3', created_at: daysAgo(2) })
    ];
    expect(oldestOpenDays(list, NOW)).toBe(280);
  });
  it('returns null for an empty list', () => {
    expect(oldestOpenDays([], NOW)).toBeNull();
  });
  it('returns null when no report has a valid date', () => {
    const list = [report({ created_at: 'garbage' }), report({ id: '2', created_at: '' })];
    expect(oldestOpenDays(list, NOW)).toBeNull();
  });
  it('ignores invalid dates but keeps the valid ones', () => {
    const list = [report({ created_at: 'nope' }), report({ id: '2', created_at: daysAgo(5) })];
    expect(oldestOpenDays(list, NOW)).toBe(5);
  });
  it('treats a future date as zero days', () => {
    expect(oldestOpenDays([report({ created_at: daysAgo(-2) })], NOW)).toBe(0);
  });
});

describe('countSince', () => {
  it('counts the reports from the last days, today included', () => {
    const list = [
      report({ id: '1', created_at: daysAgo(0) }),
      report({ id: '2', created_at: daysAgo(3) }),
      report({ id: '3', created_at: daysAgo(9) })
    ];
    expect(countSince(list, 7, NOW)).toBe(2);
  });
  it('includes the boundary exactly and excludes just past it', () => {
    const justInside = new Date(NOW.getTime() - 7 * 86400000).toISOString();
    const justOutside = new Date(NOW.getTime() - 7 * 86400000 - 1).toISOString();
    expect(countSince([report({ created_at: justInside })], 7, NOW)).toBe(1);
    expect(countSince([report({ created_at: justOutside })], 7, NOW)).toBe(0);
  });
  it('skips reports with an invalid date', () => {
    const list = [report({ created_at: 'bad' }), report({ id: '2', created_at: daysAgo(1) })];
    expect(countSince(list, 7, NOW)).toBe(1);
  });
  it('is zero for an empty list', () => {
    expect(countSince([], 7, NOW)).toBe(0);
  });
});

describe('pickAwards', () => {
  const list = () => [
    report({ id: 'old', created_at: daysAgo(300), severity: 2, votes: 5 }),
    report({ id: 'deep', created_at: daysAgo(10), severity: 8, votes: 1 }),
    report({ id: 'star', created_at: daysAgo(5), severity: 3, votes: 9 }),
    report({ id: 'mid', created_at: daysAgo(50), severity: 5, votes: 40 })
  ];
  it('picks the oldest, deepest and rising star in that order', () => {
    const awards = pickAwards(list(), new Set(), NOW);
    expect(awards.map(a => a.kind)).toEqual(['old', 'deep', 'rising']);
    expect(awards.map(a => a.data.id)).toEqual(['old', 'deep', 'star']);
  });
  it('only counts the last 30 days for the rising star', () => {
    // "mid" has the most hits but is 50 days old
    expect(pickAwards(list(), new Set(), NOW).find(a => a.kind === 'rising')?.data.id).toBe('star');
    const edge = [report({ id: 'edge', created_at: daysAgo(30), votes: 3 }), report({ id: 'past', created_at: daysAgo(31), votes: 99 })];
    expect(pickAwards(edge, new Set(['past']), NOW).find(a => a.kind === 'rising')).toBeUndefined();
    expect(pickAwards([...edge, report({ id: 'x', created_at: daysAgo(400) }), report({ id: 'y', severity: 8, created_at: daysAgo(200) })], new Set(['past']), NOW)
      .find(a => a.kind === 'rising')?.data.id).toBe('edge');
  });
  it('gives no rising star when no recent report has a hit', () => {
    const l = [
      report({ id: 'a', created_at: daysAgo(300) }),
      report({ id: 'b', created_at: daysAgo(200), severity: 8 }),
      report({ id: 'c', created_at: daysAgo(2), votes: 0 })
    ];
    expect(pickAwards(l, new Set(), NOW).map(a => a.kind)).toEqual(['old', 'deep']);
  });
  it('breaks a rising tie by the newer report', () => {
    const l = [
      report({ id: 'a', created_at: daysAgo(300) }),
      report({ id: 'b', created_at: daysAgo(200), severity: 8 }),
      report({ id: 'older', created_at: daysAgo(9), votes: 4 }),
      report({ id: 'newer', created_at: daysAgo(3), votes: 4 })
    ];
    expect(pickAwards(l, new Set(), NOW).find(a => a.kind === 'rising')?.data.id).toBe('newer');
  });
  it('skips the excluded ids', () => {
    const awards = pickAwards(list(), new Set(['old', 'deep', 'star']), NOW);
    expect(awards.map(a => a.kind)).toEqual(['old']);
    expect(awards[0].data.id).toBe('mid');
  });
  it('compares ids as strings', () => {
    const l = [
      report({ id: 42 as unknown as string, created_at: daysAgo(1) }),
      report({ id: '7', created_at: daysAgo(2) })
    ];
    const awards = pickAwards(l, new Set(['42']), NOW);
    expect(awards.map(a => String(a.data.id))).toEqual(['7']);
  });
  it('never gives one report two awards', () => {
    const awards = pickAwards([report({ id: 'one', created_at: daysAgo(3), severity: 8, votes: 99 })], new Set(), NOW);
    expect(awards.map(a => a.kind)).toEqual(['old']);
    expect(awards[0].data.id).toBe('one');
  });
  it('breaks a deep tie by more votes', () => {
    const l = [
      report({ id: 'a', created_at: daysAgo(5), severity: 8, votes: 3 }),
      report({ id: 'b', created_at: daysAgo(4), severity: 8, votes: 7 })
    ];
    const awards = pickAwards(l, new Set(), NOW);
    expect(awards.find(a => a.kind === 'deep')?.data.id).toBe('b');
  });
  it('leaves out awards with no report left for them', () => {
    expect(pickAwards([], new Set(), NOW)).toEqual([]);
    expect(pickAwards([report({ id: '1' })], new Set(), NOW).map(a => a.kind)).toEqual(['old']);
  });
});

describe('formatAge', () => {
  it('describes the age in days', () => {
    expect(formatAge(daysAgo(0), NOW)).toBe('New today');
    expect(formatAge(daysAgo(1), NOW)).toBe('1 day old');
    expect(formatAge(daysAgo(280), NOW)).toBe('280 days old');
    expect(formatAge(daysAgo(1500), NOW)).toBe('1,500 days old');
  });
  it('is empty for a bad date', () => {
    expect(formatAge('garbage', NOW)).toBe('');
  });
});

describe('formatHits', () => {
  it('handles none, one and many', () => {
    expect(formatHits(0)).toBe('Nobody has admitted hitting it yet');
    expect(formatHits(1)).toBe('1 person hit this');
    expect(formatHits(123456)).toBe('1,23,456 people hit this');
  });
});

describe('imageAt', () => {
  it('asks Cloudinary for a resized copy', () => {
    expect(imageAt('https://res.cloudinary.com/x/image/upload/v1/a.jpg', 600, 450))
      .toBe('https://res.cloudinary.com/x/image/upload/w_600,h_450,c_fill,f_auto,q_auto/v1/a.jpg');
  });
  it('leaves other hosts alone', () => {
    expect(imageAt('https://example.com/a.jpg', 600, 450)).toBe('https://example.com/a.jpg');
  });
});

describe('getSizeFromSeverity', () => {
  it('accepts numbers stored as text', () => {
    expect(getSizeFromSeverity('6' as unknown as number).label).toBe('Extreme');
  });
  it('falls back to the mildest level for unknown values', () => {
    expect(getSizeFromSeverity(99).label).toBe('Mild');
    expect(getSizeFromSeverity(NaN).label).toBe('Mild');
  });
  it('gives each depth its nickname, from the first to the last', () => {
    expect(getSizeFromSeverity(1).name).toBe('Coffee Spiller');
    expect(getSizeFromSeverity(4).name).toBe('Rim Reaper');
    expect(getSizeFromSeverity(8).name).toBe('Black Hole');
    expect(getSizeFromSeverity('7' as unknown as number).name).toBe('Pedestrian Abyss');
  });
  it('gives an unknown depth the mildest nickname', () => {
    expect(getSizeFromSeverity(0).name).toBe('Coffee Spiller');
  });
  it('has a different nickname for every depth', () => {
    const names = SIZES.map(s => s.name);
    expect(names).toHaveLength(8);
    expect(new Set(names).size).toBe(8);
    expect(names.every(n => n.trim().length > 0)).toBe(true);
  });
});

describe('getDisplayLocation', () => {
  it('keeps the first and last meaningful parts of an address', () => {
    expect(getDisplayLocation('Virbhadra, Malviya Nagar, Rishikesh, Uttarakhand, India')).toBe('Virbhadra, Rishikesh');
    expect(getDisplayLocation('Tanji Nagar, Kurar Village, Malad East Mumbai, Maharashtra')).toBe('Tanji Nagar, Malad East Mumbai');
    expect(getDisplayLocation('Goregaon, Mumbai, Maharashtra 400063, India')).toBe('Goregaon, Mumbai');
  });
  it('adds the state back when only one part is left', () => {
    expect(getDisplayLocation('Dwarahat, Uttarakhand 263653')).toBe('Dwarahat, Uttarakhand');
    expect(getDisplayLocation({ lat: 1, lng: 2, name: 'Dehradun, Uttarakhand' })).toBe('Dehradun, Uttarakhand');
  });
  it('starts each returned part with a capital letter, keeping the rest as typed', () => {
    expect(getDisplayLocation('bhopal')).toBe('Bhopal');
    expect(getDisplayLocation('malad east, mumbai')).toBe('Malad east, Mumbai');
    expect(getDisplayLocation('dwarahat, uttarakhand')).toBe('Dwarahat, Uttarakhand');
    expect(getDisplayLocation('virbhadra, malviya nagar, rishikesh, uttarakhand, india')).toBe('Virbhadra, Rishikesh');
  });
  it('leaves a part that starts with a non-letter unchanged', () => {
    expect(getDisplayLocation('#5 road, mumbai')).toBe('#5 road, Mumbai');
  });
  it('returns a single part with its first letter capitalised', () => {
    expect(getDisplayLocation('Samana ')).toBe('Samana');
    expect(getDisplayLocation({ lat: 1, lng: 2, name: 'andheri' })).toBe('Andheri');
  });
  it('returns a lone state name, or just the first part when both ends match', () => {
    expect(getDisplayLocation('Goa')).toBe('Goa');
    expect(getDisplayLocation('Delhi, Delhi')).toBe('Delhi');
    expect(getDisplayLocation('Mumbai, Maharashtra, Mumbai')).toBe('Mumbai');
  });
  it('ignores "India" in any case', () => {
    expect(getDisplayLocation('Mumbai, INDIA')).toBe('Mumbai');
    expect(getDisplayLocation('Pune, india')).toBe('Pune');
  });
  it('drops GPS text', () => {
    expect(getDisplayLocation('Andheri, Mumbai (GPS: 19.1, 72.8)')).toBe('Andheri, Mumbai');
    expect(getDisplayLocation('Andheri East (GPS: 19.1, 72.8)')).toBe('Andheri East');
    expect(getDisplayLocation('GPS: 19.1, 72.8')).toBe('Somewhere on Earth');
  });
  it('falls back to Somewhere on Earth when nothing readable is left', () => {
    expect(getDisplayLocation('India')).toBe('Somewhere on Earth');
    expect(getDisplayLocation('400063')).toBe('Somewhere on Earth');
    expect(getDisplayLocation(' , ')).toBe('Somewhere on Earth');
    expect(getDisplayLocation('Unknown Location')).toBe('Somewhere on Earth');
    expect(getDisplayLocation({ lat: 1, lng: 2 })).toBe('Somewhere on Earth');
    expect(getDisplayLocation(null)).toBe('Somewhere on Earth');
    expect(getDisplayLocation('')).toBe('Somewhere on Earth');
  });
});

describe('fullLocation', () => {
  it('keeps the whole address without the GPS suffix', () => {
    expect(fullLocation('Andheri East, Mumbai (GPS: 19.1, 72.8)')).toBe('Andheri East, Mumbai');
    expect(fullLocation({ lat: 1, lng: 2, name: 'Andheri, Mumbai' })).toBe('Andheri, Mumbai');
  });
  it('is empty when there is no address', () => {
    expect(fullLocation('GPS: 19.1, 72.8')).toBe('');
    expect(fullLocation('Unknown Location')).toBe('');
    expect(fullLocation(undefined)).toBe('');
  });
});

describe('coordsOf', () => {
  it('reads stored coordinates', () => {
    expect(coordsOf({ lat: 19.1, lng: 72.8 })).toEqual({ lat: 19.1, lng: 72.8 });
  });
  it('reads GPS text, with or without a name in front', () => {
    expect(coordsOf('GPS: 19.123456, 72.876543')).toEqual({ lat: 19.123456, lng: 72.876543 });
    expect(coordsOf('Darwin (GPS: -12.46, 130.84)')).toEqual({ lat: -12.46, lng: 130.84 });
  });
  it('rejects text without coordinates and impossible values', () => {
    expect(coordsOf('Goregaon, Mumbai')).toBeNull();
    expect(coordsOf('GPS: 95, 72')).toBeNull();
    expect(coordsOf({ lat: NaN, lng: 72 })).toBeNull();
    expect(coordsOf(null)).toBeNull();
  });
});

describe('geocodeQuery', () => {
  it('uses addresses with at least two parts', () => {
    expect(geocodeQuery('Dwarahat, Uttarakhand 263653')).toBe('Dwarahat, Uttarakhand 263653');
    expect(geocodeQuery({ lat: NaN, lng: NaN, name: 'Andheri, Mumbai' })).toBe('Andheri, Mumbai');
  });
  it('uses single names too', () => {
    expect(geocodeQuery('bhopal')).toBe('bhopal');
    expect(geocodeQuery('Samana ')).toBe('Samana');
    expect(geocodeQuery('Samana, ')).toBe('Samana,');
    expect(geocodeQuery({ lat: NaN, lng: NaN, name: 'Malad East' })).toBe('Malad East');
  });
  it('skips blank, GPS-only and missing addresses', () => {
    expect(geocodeQuery('')).toBe('');
    expect(geocodeQuery(' , ')).toBe('');
    expect(geocodeQuery('GPS: 19.1, 72.8')).toBe('');
    expect(geocodeQuery('Unknown Location')).toBe('');
    expect(geocodeQuery(null)).toBe('');
  });
});

describe('geocodeFallbacks', () => {
  it('drops the most specific part each time, keeping two parts', () => {
    expect(geocodeFallbacks('Tanji Nagar, Kurar Village, Malad East Mumbai, Maharashtra')).toEqual([
      'Tanji Nagar, Kurar Village, Malad East Mumbai, Maharashtra',
      'Kurar Village, Malad East Mumbai, Maharashtra',
      'Malad East Mumbai, Maharashtra'
    ]);
  });
  it('respects the limit and cleans up spacing and empty parts', () => {
    expect(geocodeFallbacks('A,  B , ,C, D', 2)).toEqual(['A, B, C, D', 'B, C, D']);
  });
  it('gives one try for two parts and one for a single name', () => {
    expect(geocodeFallbacks('Andheri, Mumbai')).toEqual(['Andheri, Mumbai']);
    expect(geocodeFallbacks('Samana')).toEqual(['Samana']);
    expect(geocodeFallbacks(' Samana , ')).toEqual(['Samana']);
  });
  it('gives no tries for blank input or a zero limit', () => {
    expect(geocodeFallbacks('')).toEqual([]);
    expect(geocodeFallbacks(' , ')).toEqual([]);
    expect(geocodeFallbacks('Samana', 0)).toEqual([]);
  });
});

describe('stateOf', () => {
  it('finds the state in an address', () => {
    expect(stateOf('Goregaon, Mumbai, Maharashtra 400063, India')).toBe('Maharashtra');
    expect(stateOf('Virbhadra, Malviya Nagar, Rishikesh, Uttarakhand, India')).toBe('Uttarakhand');
    expect(stateOf({ lat: 1, lng: 2, name: 'Panjim, Goa' })).toBe('Goa');
  });
  it('prefers the full name of two-word states', () => {
    expect(stateOf('Hazratganj, Lucknow, Uttar Pradesh')).toBe('Uttar Pradesh');
    expect(stateOf('Indore, Madhya Pradesh')).toBe('Madhya Pradesh');
  });
  it('does not match a state name inside another word', () => {
    expect(stateOf('Goan Street, Somewhere')).toBeNull();
  });
  it('returns null when no state is named', () => {
    expect(stateOf('Samana ')).toBeNull();
    expect(stateOf('GPS: 19.1, 72.8')).toBeNull();
    expect(stateOf(null)).toBeNull();
  });
});

describe('rankStates', () => {
  it('adds up hits per state and sorts by hits', () => {
    const list = [
      report({ id: '1', location: 'Goregaon, Mumbai, Maharashtra', votes: 79 }),
      report({ id: '2', location: 'Tanji Nagar, Malad East Mumbai, Maharashtra', votes: 39 }),
      report({ id: '3', location: 'Dwarahat, Uttarakhand 263653', votes: 12 }),
      report({ id: '4', location: 'Virbhadra, Rishikesh, Uttarakhand', votes: 46 }),
      report({ id: '5', location: 'Samana ', votes: 500 })
    ];
    expect(rankStates(list)).toEqual([
      { state: 'Maharashtra', potholes: 2, hits: 118 },
      { state: 'Uttarakhand', potholes: 2, hits: 58 }
    ]);
  });
  it('breaks ties by number of potholes', () => {
    const list = [
      report({ id: '1', location: 'A, Goa', votes: 10 }),
      report({ id: '2', location: 'B, Kerala', votes: 5 }),
      report({ id: '3', location: 'C, Kerala', votes: 5 })
    ];
    expect(rankStates(list).map(r => r.state)).toEqual(['Kerala', 'Goa']);
  });
  it('breaks remaining ties by state name', () => {
    const list = [
      report({ id: '1', location: 'A, Kerala', votes: 10 }),
      report({ id: '2', location: 'B, Goa', votes: 10 })
    ];
    expect(rankStates(list).map(r => r.state)).toEqual(['Goa', 'Kerala']);
  });
  it('leaves out states with zero hits', () => {
    const list = [
      report({ id: '1', location: 'A, Goa', votes: 5 }),
      report({ id: '2', location: 'B, Kerala', votes: 0 }),
      report({ id: '3', location: 'C, Kerala', votes: 0 })
    ];
    expect(rankStates(list)).toEqual([{ state: 'Goa', potholes: 1, hits: 5 }]);
  });
  it('is empty with no reports', () => {
    expect(rankStates([])).toEqual([]);
  });
  it('is empty when every state has zero hits', () => {
    const list = [
      report({ id: '1', location: 'A, Goa', votes: 0 }),
      report({ id: '2', location: 'B, Kerala', votes: 0 })
    ];
    expect(rankStates(list)).toEqual([]);
  });
});

describe('prefersReducedMotion', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });
  it('is true when the system asks for reduced motion', () => {
    vi.stubGlobal('window', { matchMedia: () => ({ matches: true }) });
    expect(prefersReducedMotion()).toBe(true);
  });
  it('is false when the system does not ask for it', () => {
    vi.stubGlobal('window', { matchMedia: () => ({ matches: false }) });
    expect(prefersReducedMotion()).toBe(false);
  });
  it('is false without a window or without matchMedia', () => {
    vi.stubGlobal('window', undefined);
    expect(prefersReducedMotion()).toBe(false);
    vi.stubGlobal('window', {});
    expect(prefersReducedMotion()).toBe(false);
  });
});

describe('loadVotedIds', () => {
  it('merges saved ids with potholes voted under the old count system', () => {
    const ids = loadVotedIds('[116, "115"]', '{"113": 3, "114": 0}');
    expect([...ids].sort()).toEqual(['113', '115', '116']);
  });
  it('survives missing or broken saved data', () => {
    expect(loadVotedIds(null, null).size).toBe(0);
    expect(loadVotedIds('{oops', 'nope').size).toBe(0);
    expect(loadVotedIds('{"not":"a list"}', '[1,2]').size).toBe(0);
  });
});

describe('shareUrl', () => {
  it('links to the pothole and escapes the id', () => {
    expect(shareUrl('https://site.test', '113')).toBe('https://site.test/?pothole=113');
    expect(shareUrl('https://site.test', 'a&b')).toBe('https://site.test/?pothole=a%26b');
  });
});

describe('formatDate', () => {
  it('uses relative times for recent reports', () => {
    expect(formatDate(new Date(NOW.getTime() - 30000).toISOString(), NOW)).toBe('Just now');
    expect(formatDate(new Date(NOW.getTime() - 5 * 60000).toISOString(), NOW)).toBe('5m ago');
    expect(formatDate(new Date(NOW.getTime() - 3 * 3600000).toISOString(), NOW)).toBe('3h ago');
    expect(formatDate(daysAgo(1), NOW)).toBe('Yesterday');
    expect(formatDate(daysAgo(4), NOW)).toBe('4d ago');
  });
  it('adds the year only for other years', () => {
    expect(formatDate('2026-02-23T12:00:00Z', NOW)).toBe('Feb 23');
    expect(formatDate('2025-02-23T12:00:00Z', NOW)).toBe('Feb 23, 2025');
  });
  it('says Unknown for a missing or invalid date', () => {
    expect(formatDate('', NOW)).toBe('Unknown');
    expect(formatDate('not a date', NOW)).toBe('Unknown');
  });
});

describe('getVoterId', () => {
  function memory(initial: Record<string, string> = {}) {
    const data = { ...initial };
    return { data, getItem: (k: string) => data[k] ?? null, setItem: (k: string, v: string) => { data[k] = v; } };
  }
  const uuid = '3f2b8c1e-9a4d-4e6f-8b7a-1c2d3e4f5a6b';

  it('makes, saves and returns a new id the first time', () => {
    const store = memory();
    expect(getVoterId(store, () => uuid)).toBe(uuid);
    expect(store.data.voterId).toBe(uuid);
  });

  it('keeps returning the saved id', () => {
    const store = memory({ voterId: uuid });
    expect(getVoterId(store, () => 'never-used-0000000000')).toBe(uuid);
  });

  it('replaces a saved id the server would refuse', () => {
    for (const bad of ['', 'short', 'has spaces in it here!', 'x'.repeat(65)]) {
      const store = memory({ voterId: bad });
      expect(getVoterId(store, () => uuid)).toBe(uuid);
      expect(store.data.voterId).toBe(uuid);
    }
  });

  it('makes ids the server accepts by default', () => {
    expect(getVoterId(memory())).toMatch(VOTER_ID_PATTERN);
  });
});

describe('countByState', () => {
  it('counts reports per state, including JSON locations with a name', () => {
    const counts = countByState([
      report({ id: '1', location: 'Goregaon, Mumbai, Maharashtra' }),
      report({ id: '2', location: { lat: 19.1, lng: 72.8, name: 'Malad East, Mumbai, Maharashtra' } as any }),
      report({ id: '3', location: 'Rishikesh, Uttarakhand' })
    ]);
    expect(Object.fromEntries(counts)).toEqual({ Maharashtra: 2, Uttarakhand: 1 });
  });

  it('leaves out reports with no known state', () => {
    expect(countByState([report({ location: 'Samana ' }), report({ location: '' })]).size).toBe(0);
  });

  it('is empty for no reports', () => {
    expect(countByState([]).size).toBe(0);
  });
});

describe('stateShade', () => {
  it('gives the busiest state the strongest shade', () => {
    expect(stateShade(40, 40)).toBe(SHADE_LEVELS);
  });

  it('gives any state with reports at least the lightest shade', () => {
    expect(stateShade(1, 1000)).toBe(1);
  });

  it('steps up by the square root, so mid counts are not washed out', () => {
    // a quarter of the top count is half way up the scale
    expect(stateShade(25, 100)).toBe(Math.ceil(SHADE_LEVELS / 2));
    expect(stateShade(10, 100)).toBeLessThan(stateShade(50, 100));
  });

  it('is 0 for no reports, a bad count or no maximum', () => {
    for (const [count, max] of [[0, 10], [-3, 10], [NaN, 10], [5, 0], [5, NaN]]) expect(stateShade(count, max)).toBe(0);
  });

  it('never goes above the top level', () => {
    expect(stateShade(50, 10)).toBe(SHADE_LEVELS);
  });
});

describe('SIZES depth facts', () => {
  it('gives every level a depth, survival odds and a test-drive result', () => {
    for (const s of SIZES) {
      expect(s.depth.length).toBeGreaterThan(0);
      expect(s.drive.length).toBeGreaterThan(0);
      expect(s.survival).toBeGreaterThanOrEqual(0);
      expect(s.survival).toBeLessThanOrEqual(100);
    }
  });

  it('makes deeper levels worse for the car, from 99% down to 0%', () => {
    expect(SIZES[0].survival).toBe(99);
    expect(SIZES[7].survival).toBe(0);
    for (let i = 1; i < SIZES.length; i++) expect(SIZES[i].survival).toBeLessThan(SIZES[i - 1].survival);
  });
});

describe('contrast', () => {
  it('is 21 for black on white and 1 for a colour on itself', () => {
    expect(contrast('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
    expect(contrast('#F4C400', '#F4C400')).toBeCloseTo(1, 5);
  });

  it('gives the same answer in either order', () => {
    expect(contrast('#161615', '#E84A1A')).toBeCloseTo(contrast('#E84A1A', '#161615'), 10);
  });
});

describe('badgeText', () => {
  it('puts ink on light badges and bone on dark ones', () => {
    expect(badgeText('#F4C400')).toBe('#161615');
    expect(badgeText('#7C3AED')).toBe('#FAF8F3');
  });

  it('handles the extremes', () => {
    expect(badgeText('#FFFFFF')).toBe('#161615');
    expect(badgeText('#000000')).toBe('#FAF8F3');
  });

  it('gives every level a badge colour whose label reads at a contrast of at least 4', () => {
    for (const s of SIZES) {
      expect(s.color).toMatch(/^#[0-9A-F]{6}$/);
      expect(contrast(s.color, badgeText(s.color))).toBeGreaterThanOrEqual(4);
    }
  });
});

describe('countByLevel', () => {
  it('counts reports at each of the 8 levels', () => {
    const counts = countByLevel([report({ severity: 1 }), report({ severity: 8 }), report({ severity: '8' as any }), report({ severity: 4 })]);
    expect(counts).toEqual({ 1: 1, 2: 0, 3: 0, 4: 1, 5: 0, 6: 0, 7: 0, 8: 2 });
  });

  it('counts unknown levels as level 1, like the cards do', () => {
    expect(countByLevel([report({ severity: 99 }), report({ severity: NaN })])[1]).toBe(2);
  });

  it('has every level at 0 for no reports', () => {
    expect(Object.values(countByLevel([]))).toEqual([0, 0, 0, 0, 0, 0, 0, 0]);
  });
});

describe('pickJoltLine', () => {
  it('picks lines across the whole list', () => {
    expect(pickJoltLine(() => 0)).toBe(JOLT_LINES[0]);
    expect(pickJoltLine(() => 0.999999)).toBe(JOLT_LINES[JOLT_LINES.length - 1]);
  });

  it('stays in the list for out-of-range random values', () => {
    expect(pickJoltLine(() => 1)).toBe(JOLT_LINES[JOLT_LINES.length - 1]);
    expect(pickJoltLine(() => -0.5)).toBe(JOLT_LINES[0]);
  });

  it('returns a line by default', () => {
    expect(JOLT_LINES).toContain(pickJoltLine());
  });
});
