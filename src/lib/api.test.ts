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
  PAGE_SIZE, ALL_BATCH, type PageSort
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
  // A server holding `total` rows (ids total..1, newest first) that pages by limit and offset
  function server(total: number, failAtOffset = -1) {
    const urls: string[] = [];
    const fetchFn = (async (url: any) => {
      urls.push(String(url));
      const params = new URL(String(url)).searchParams;
      const limit = Number(params.get('limit'));
      const offset = Number(params.get('offset'));
      if (offset === failAtOffset) return { ok: false, status: 503, json: async () => ({}) } as Response;
      const ids = Array.from({ length: Math.max(0, Math.min(limit, total - offset)) }, (_, i) => String(total - offset - i));
      return { ok: true, status: 200, json: async () => ids.map(id => row({ id })) } as Response;
    }) as typeof fetch;
    return { fetchFn, urls };
  }

  it('loads every row, past the old 100 limit, in one request when they fit', async () => {
    const { fetchFn, urls } = server(370);
    const all = await fetchAllReports(fetchFn);
    expect(all).toHaveLength(370);
    expect(all[0].id).toBe('370');
    expect(all[369].id).toBe('1');
    expect(urls).toHaveLength(1);
    expect(urls[0]).toBe(`${BASE}/rest/v1/potholes?select=${COLUMNS}&order=created_at.desc,id.desc&limit=${ALL_BATCH}&offset=0`);
  });

  it('keeps asking for the next batch while batches come back full', async () => {
    const { fetchFn, urls } = server(ALL_BATCH * 2 + 5);
    const all = await fetchAllReports(fetchFn);
    expect(all).toHaveLength(ALL_BATCH * 2 + 5);
    expect(new Set(all.map(r => r.id)).size).toBe(all.length);
    expect(urls.map(u => new URL(u).searchParams.get('offset'))).toEqual(['0', String(ALL_BATCH), String(ALL_BATCH * 2)]);
  });

  it('asks once more after an exactly full batch and stops on the empty one', async () => {
    const { fetchFn, urls } = server(ALL_BATCH);
    await expect(fetchAllReports(fetchFn)).resolves.toHaveLength(ALL_BATCH);
    expect(urls).toHaveLength(2);
  });

  it('returns [] when there are no reports', async () => {
    await expect(fetchAllReports(server(0).fetchFn)).resolves.toEqual([]);
  });

  it('parses JSON locations like the other loaders', async () => {
    const fetchFn = response([row({ location: '{"lat":19.1,"lng":72.8}' })]);
    const [first] = await fetchAllReports(fetchFn);
    expect(first.location).toEqual({ lat: 19.1, lng: 72.8 });
  });

  it('returns [] when any batch fails, so half a list is never shown', async () => {
    await expect(fetchAllReports(server(ALL_BATCH + 10, ALL_BATCH).fetchFn)).resolves.toEqual([]);
    await expect(fetchAllReports(response({}, false, 503))).resolves.toEqual([]);
  });

  it('stops after a safe number of batches if the server never runs out', async () => {
    const { fetchFn, urls } = server(Number.MAX_SAFE_INTEGER);
    await fetchAllReports(fetchFn);
    expect(urls.length).toBe(50);
  });
});

describe('sendVote', () => {
  it('posts to the vote function and reports a counted vote on ok', async () => {
    let seenUrl = '';
    let seenInit: any = null;
    const fetchFn = (async (url: any, init: any) => {
      seenUrl = String(url);
      seenInit = init;
      return { ok: true, status: 200, json: async () => ({}) } as Response;
    }) as typeof fetch;

    await expect(sendVote('42', 'voter-0123456789abcdef', fetchFn)).resolves.toBe('counted');
    expect(seenUrl).toBe(`${BASE}/functions/v1/vote-pothole`);
    expect(seenInit.method).toBe('POST');
    expect(JSON.parse(seenInit.body)).toEqual({ id: '42', voter: 'voter-0123456789abcdef' });
    expect(seenInit.headers.Authorization).toBe('Bearer test-anon-key');
  });
  it('reports a repeat when the server says it is already counted (409)', async () => {
    await expect(sendVote('42', 'voter-0123456789abcdef', response({}, false, 409))).resolves.toBe('already');
  });
  it('reports the network limit when the server says too many (429)', async () => {
    await expect(sendVote('42', 'voter-0123456789abcdef', response({}, false, 429))).resolves.toBe('limited');
  });
  it('reports a failure on any other non-ok response', async () => {
    for (const status of [400, 404, 500]) {
      await expect(sendVote('42', 'voter-0123456789abcdef', response({}, false, status))).resolves.toBe('failed');
    }
  });
  it('reports a failure when the request throws', async () => {
    const fetchFn = (async () => { throw new Error('network down'); }) as typeof fetch;
    await expect(sendVote('42', 'voter-0123456789abcdef', fetchFn)).resolves.toBe('failed');
  });
});
