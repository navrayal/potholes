import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  daysOnDisplay, formatAge, formatHits, imageAt, getSizeFromSeverity, getDisplayLocation, fullLocation,
  coordsOf, distanceKm, geocodeQuery, geocodeFallbacks, stateOf, rankStates, loadVotedIds, shareUrl, authorityEmail, authorityMailto, authorityPostUrl,
  formatDate, prefersReducedMotion, sortReports, type Report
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
  it('returns a single part as it is, keeping the casing the user typed', () => {
    expect(getDisplayLocation('Samana ')).toBe('Samana');
    expect(getDisplayLocation({ lat: 1, lng: 2, name: 'Andheri' })).toBe('Andheri');
    expect(getDisplayLocation('dwarahat, uttarakhand')).toBe('dwarahat, Uttarakhand');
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

describe('sortReports', () => {
  const mumbai = { lat: 19.076, lng: 72.8777 };
  it('sorts by most hits first and breaks ties by newer first', () => {
    const list = [
      report({ id: '1', votes: 5, created_at: daysAgo(10) }),
      report({ id: '2', votes: 9, created_at: daysAgo(5) }),
      report({ id: '3', votes: 9, created_at: daysAgo(2) }),
      report({ id: '4', votes: 1, created_at: daysAgo(1) })
    ];
    expect(sortReports(list, 'votes', null).map(r => r.id)).toEqual(['3', '2', '1', '4']);
  });
  it('sorts newest first by default', () => {
    const list = [
      report({ id: '1', created_at: daysAgo(10) }),
      report({ id: '2', created_at: daysAgo(2) })
    ];
    expect(sortReports(list, 'recent', null).map(r => r.id)).toEqual(['2', '1']);
  });
  it('returns an empty list as it is', () => {
    expect(sortReports([], 'votes', null)).toEqual([]);
  });
  it('falls back to newest first for nearest without coordinates', () => {
    const list = [
      report({ id: '1', created_at: daysAgo(10), location: { lat: 19.1, lng: 72.8 } }),
      report({ id: '2', created_at: daysAgo(2), location: { lat: 28.6, lng: 77.2 } })
    ];
    expect(sortReports(list, 'nearest', null).map(r => r.id)).toEqual(['2', '1']);
  });
  it('sorts by distance and puts reports without coordinates last', () => {
    const list = [
      report({ id: 'far', location: { lat: 28.6, lng: 77.2 } }),
      report({ id: 'none', location: 'Goregaon, Mumbai' }),
      report({ id: 'near', location: { lat: 19.2, lng: 72.9 } })
    ];
    expect(sortReports(list, 'nearest', mumbai).map(r => r.id)).toEqual(['near', 'far', 'none']);
  });
  it('returns a new array and does not mutate the input', () => {
    const list = [
      report({ id: '1', votes: 1 }),
      report({ id: '2', votes: 9 })
    ];
    const before = [...list];
    const sorted = sortReports(list, 'votes', null);
    expect(sorted).not.toBe(list);
    expect(sorted.map(r => r.id)).toEqual(['2', '1']);
    expect(list).toEqual(before);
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

describe('authority messages', () => {
  const link = 'https://site.test/?pothole=113';

  it('writes a subject and body with the place, severity, hits, age and link', () => {
    const { subject, body } = authorityEmail(report(), link, NOW);
    expect(subject).toBe('Pothole at Goregaon, Mumbai: 79 people have reported hitting it');
    expect(body).toContain('There is a pothole at Goregaon, Mumbai, Maharashtra 400063, India.');
    expect(body).toContain('moderate (2 of 8)');
    expect(body).toContain('It was reported 280 days ago.');
    expect(body).toContain(link);
    expect(body).not.toMatch(/—/);
  });

  it('uses singular wording and skips a bad date', () => {
    const { subject, body } = authorityEmail(report({ votes: 1, created_at: 'bad' }), link, NOW);
    expect(subject).toContain('1 person has reported hitting it');
    expect(body).not.toContain('It was reported');
  });

  it('falls back to the short name when there is no address', () => {
    const { body } = authorityEmail(report({ location: 'GPS: 19.1, 72.8' }), link, NOW);
    expect(body).toContain('There is a pothole at Somewhere on Earth.');
  });

  it('builds a mailto link that decodes back to the same message', () => {
    const href = authorityMailto(report(), link, NOW);
    const params = new URLSearchParams(href.replace('mailto:?', ''));
    expect(href.startsWith('mailto:?subject=')).toBe(true);
    expect(params.get('subject')).toBe(authorityEmail(report(), link, NOW).subject);
    expect(params.get('body')).toBe(authorityEmail(report(), link, NOW).body);
  });

  it('builds a post link with the text and the pothole link', () => {
    const url = new URL(authorityPostUrl(report(), link));
    expect(url.origin).toBe('https://x.com');
    expect(url.searchParams.get('text')).toBe('79 people have hit this pothole at Goregaon, Mumbai. Still waiting for a fix. #potholes');
    expect(url.searchParams.get('url')).toBe(link);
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

describe('distanceKm', () => {
  it('returns 0 for the same point', () => {
    const p = { lat: 19.076, lng: 72.8777 };
    expect(distanceKm(p, p)).toBe(0);
  });

  it('measures a known short distance roughly', () => {
    // Mumbai to Pune is about 120 km straight-line
    const d = distanceKm({ lat: 19.076, lng: 72.8777 }, { lat: 18.5204, lng: 73.8567 });
    expect(d).toBeGreaterThan(100);
    expect(d).toBeLessThan(140);
  });

  it('is symmetric', () => {
    const a = { lat: 12.9716, lng: 77.5946 };
    const b = { lat: 13.0827, lng: 80.2707 };
    expect(distanceKm(a, b)).toBeCloseTo(distanceKm(b, a), 6);
  });
});
