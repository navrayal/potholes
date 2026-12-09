import { describe, it, expect } from 'vitest';
import { parseVoteId, parseVoterId, clientIp, voterKey, voteStatus } from './vote.ts';

describe('parseVoteId', () => {
  it('accepts a positive whole number, as a number or digits', () => {
    expect(parseVoteId({ id: 42 })).toBe(42);
    expect(parseVoteId({ id: '42' })).toBe(42);
    expect(parseVoteId({ id: 1 })).toBe(1);
  });

  it('refuses zero, negatives, decimals, text and huge numbers', () => {
    for (const id of [0, -1, 1.5, '1.5', '-1', 'abc', '', ' 42', '42; drop', '99999999999999999999', Infinity, NaN]) {
      expect(parseVoteId({ id })).toBeNull();
    }
  });

  it('refuses a missing id and an empty or missing body', () => {
    for (const body of [{}, null, undefined, { id: null }, { id: {} }]) expect(parseVoteId(body)).toBeNull();
  });
});

describe('clientIp', () => {
  it('takes the first forwarded address', () => {
    expect(clientIp(new Headers({ 'x-forwarded-for': ' 1.2.3.4 , 10.0.0.1' }))).toBe('1.2.3.4');
  });

  it('falls back to "unknown" when the header is missing or empty', () => {
    expect(clientIp(new Headers())).toBe('unknown');
    expect(clientIp(new Headers({ 'x-forwarded-for': '' }))).toBe('unknown');
  });
});

describe('voterKey', () => {
  it('gives the same 64-character code for the same IP and secret', async () => {
    const a = await voterKey('1.2.3.4', 'secret');
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(await voterKey('1.2.3.4', 'secret')).toBe(a);
  });

  it('never contains the IP, and changes with the IP or the secret', async () => {
    const a = await voterKey('1.2.3.4', 'secret');
    expect(a).not.toContain('1.2.3.4');
    expect(await voterKey('1.2.3.5', 'secret')).not.toBe(a);
    expect(await voterKey('1.2.3.4', 'other')).not.toBe(a);
  });

  it('works for an empty IP', async () => {
    expect(await voterKey('', 'secret')).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe('voteStatus', () => {
  it('maps the database result to a status', () => {
    expect(voteStatus(81)).toBe(200);
    expect(voteStatus(0)).toBe(200);
    expect(voteStatus(null)).toBe(404);
    expect(voteStatus(-1)).toBe(409);
    expect(voteStatus(-2)).toBe(429);
  });
});

describe('parseVoterId', () => {
  it('accepts a browser id the site makes', () => {
    expect(parseVoterId({ voter: '3f2b8c1e-9a4d-4e6f-8b7a-1c2d3e4f5a6b' })).toBe('3f2b8c1e-9a4d-4e6f-8b7a-1c2d3e4f5a6b');
  });

  it('accepts the 16 and 64 character boundaries, refuses 15 and 65', () => {
    expect(parseVoterId({ voter: 'a'.repeat(16) })).toBe('a'.repeat(16));
    expect(parseVoterId({ voter: 'a'.repeat(64) })).toBe('a'.repeat(64));
    expect(parseVoterId({ voter: 'a'.repeat(15) })).toBeNull();
    expect(parseVoterId({ voter: 'a'.repeat(65) })).toBeNull();
  });

  it('refuses other characters, non-strings and a missing body', () => {
    for (const body of [{ voter: 'abcdefghijklmnop!' }, { voter: 'abc def ghi jkl mno' }, { voter: 12345678901234567 }, {}, null, undefined]) {
      expect(parseVoterId(body)).toBeNull();
    }
  });
});
