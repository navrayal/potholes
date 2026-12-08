import { describe, it, expect, vi } from 'vitest';

// The Supabase env vars are empty under test, so give the module test values
// while keeping every real export
vi.mock('$lib/stores', async (importOriginal) => {
  const actual = await importOriginal<typeof import('$lib/stores')>();
  return {
    ...actual,
    SUPABASE_URL: 'https://supabase.test',
    SUPABASE_ANON_KEY: 'test-anon-key'
  };
});

import {
  normalizeRow, fetchAllReports, fetchReportPage, reportPageUrl, sendVote,
  PAGE_SIZE, type PageSort
} from './api';

const BASE = 'https://supabase.test';
const COLUMNS = 'id,location,votes,image_url,created_at,severity';

function row(overrides: Record<string, any> = {}) {
  return {
    id: '1',
    location: 'Goregaon, Mumbai, Maharashtra, India',
    votes: 5,
    image_url: 'https://example.com/a.jpg',
    created_at: '2026-01-01T00:00:00.000Z',
    severity: 3,
    ...overrides
  };
}

function response(body: any, ok = true, status = 200): typeof fetch {
  return (async () => ({ ok, status, json: async () => body }) as Response) as typeof fetch;
}

describe('normalizeRow', () => {
  it('parses a JSON location string', () => {
    const parsed = normalizeRow(row({ location: '{"lat":19.1,"lng":72.8,"name":"Andheri, Mumbai"}' }));
    expect(parsed.location).toEqual({ lat: 19.1, lng: 72.8, name: 'Andheri, Mumbai' });
    expect(parsed.id).toBe('1');
    expect(parsed.votes).toBe(5);
  });
  it('keeps a plain string location as it is', () => {
    expect(normalizeRow(row({ location: 'Goregaon, Mumbai' })).location).toBe('Goregaon, Mumbai');
  });
  it('keeps an object location as it is', () => {
    const loc = { lat: 19.1, lng: 72.8 };
    expect(normalizeRow(row({ location: loc })).location).toEqual(loc);
  });
  it('keeps malformed JSON as a string', () => {
    expect(normalizeRow(row({ location: '{"lat":19.1' })).location).toBe('{"lat":19.1');
  });
  it('keeps a string that does not start with a brace as it is', () => {
    expect(normalizeRow(row({ location: '[1,2]' })).location).toBe('[1,2]');
  });
});

describe('reportPageUrl', () => {
  it('uses PAGE_SIZE as the limit', () => {
    expect(PAGE_SIZE).toBe(9);
  });
  it('maps each sort to its order with a stable tie-break, plus limit and offset', () => {
    const orders: Record<PageSort, string> = {
      recent: 'created_at.desc,id.desc',
      votes: 'votes.desc,created_at.desc,id.desc',
      severity: 'severity.desc,created_at.desc,id.desc',
      oldest: 'created_at.asc,id.asc'
    };
    for (const [sort, order] of Object.entries(orders) as [PageSort, string][]) {
      expect(reportPageUrl(sort, 18)).toBe(
        `${BASE}/rest/v1/potholes?select=${COLUMNS}&order=${order}&limit=9&offset=18`
      );
    }
    expect(reportPageUrl('recent', 0)).toContain('offset=0');
  });
});

describe('fetchReportPage', () => {
  it('fetches the page and normalizes each row', async () => {
    let seenUrl = '';
    let seenInit: any = null;
    const fetchFn = (async (url: any, init: any) => {
      seenUrl = String(url);
      seenInit = init;
      return { ok: true, status: 200, json: async () => [
        row({ id: '7', location: '{"lat":19.1,"lng":72.8}' }),
        row({ id: '8' })
      ] } as Response;
    }) as typeof fetch;

    const page = await fetchReportPage('votes', 9, fetchFn);
    expect(seenUrl).toBe(`${BASE}/rest/v1/potholes?select=${COLUMNS}&order=votes.desc,created_at.desc,id.desc&limit=9&offset=9`);
    expect(seenInit.headers.apikey).toBe('test-anon-key');
    expect(seenInit.headers.Authorization).toBe('Bearer test-anon-key');
    expect(page.map(r => r.id)).toEqual(['7', '8']);
    expect(page[0].location).toEqual({ lat: 19.1, lng: 72.8 });
    expect(page[1].location).toBe('Goregaon, Mumbai, Maharashtra, India');
  });
  it('throws on a non-ok response', async () => {
    const fetchFn = response({}, false, 500);
    await expect(fetchReportPage('recent', 0, fetchFn)).rejects.toThrow();
  });
});

describe('fetchAllReports', () => {
  it('merges the recent 100 and the top 3, de-duplicates by id and sorts newest first', async () => {
    const fetchFn = (async (url: any) => {
      if (String(url).includes('limit=100')) {
        return { ok: true, status: 200, json: async () => [
          row({ id: '3', created_at: '2026-03-01T00:00:00.000Z' }),
          row({ id: '2', created_at: '2026-02-01T00:00:00.000Z' }),
          row({ id: '1', created_at: '2026-01-01T00:00:00.000Z' })
        ] } as Response;
      }
      return { ok: true, status: 200, json: async () => [
        row({ id: '4', votes: 99, created_at: '2026-04-01T00:00:00.000Z' }),
        row({ id: '3', votes: 80, created_at: '2026-03-01T00:00:00.000Z' })
      ] } as Response;
    }) as typeof fetch;

    const all = await fetchAllReports(fetchFn);
    expect(all.map(r => r.id)).toEqual(['4', '3', '2', '1']);
    expect(all.find(r => r.id === '3')?.votes).toBe(5); // the recent copy wins, first one kept
  });
  it('returns [] when either request is non-ok', async () => {
    const okRecent = response([row()]);
    const badTop = response({}, false, 503);
    const fetchFn = (async (url: any) =>
      String(url).includes('limit=100') ? okRecent(url) : badTop(url)) as typeof fetch;
    await expect(fetchAllReports(fetchFn)).resolves.toEqual([]);
  });
});

describe('sendVote', () => {
  it('posts to the vote function and returns true on ok', async () => {
    let seenUrl = '';
    let seenInit: any = null;
    const fetchFn = (async (url: any, init: any) => {
      seenUrl = String(url);
      seenInit = init;
      return { ok: true, status: 200, json: async () => ({}) } as Response;
    }) as typeof fetch;

    await expect(sendVote('42', fetchFn)).resolves.toBe(true);
    expect(seenUrl).toBe(`${BASE}/functions/v1/vote-pothole`);
    expect(seenInit.method).toBe('POST');
    expect(JSON.parse(seenInit.body)).toEqual({ id: '42' });
    expect(seenInit.headers.Authorization).toBe('Bearer test-anon-key');
  });
  it('returns false on a non-ok response', async () => {
    await expect(sendVote('42', response({}, false, 400))).resolves.toBe(false);
  });
  it('returns false when the request throws', async () => {
    const fetchFn = (async () => { throw new Error('network down'); }) as typeof fetch;
    await expect(sendVote('42', fetchFn)).resolves.toBe(false);
  });
});
