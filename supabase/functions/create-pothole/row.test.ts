import { describe, it, expect } from 'vitest';
import { buildRow, isOwnCloudinaryUrl, CLOUDINARY_PREFIX, START_VOTES } from './row.ts';

const photo = `${CLOUDINARY_PREFIX}v1/potholes/abc.jpg`;
const now = new Date('2026-12-09T10:00:00.000Z');

describe('isOwnCloudinaryUrl', () => {
  it('accepts a photo from the site account', () => {
    expect(isOwnCloudinaryUrl(photo)).toBe(true);
  });

  it('rejects other hosts, other Cloudinary accounts and look-alikes', () => {
    for (const url of [
      'https://example.com/a.jpg',
      'https://res.cloudinary.com/someone-else/image/upload/v1/a.jpg',
      'http://res.cloudinary.com/ds6namwt8/image/upload/v1/a.jpg',
      'https://res.cloudinary.com.evil.com/ds6namwt8/image/upload/v1/a.jpg'
    ]) expect(isOwnCloudinaryUrl(url)).toBe(false);
  });

  it('rejects the bare prefix, empty strings and non-strings', () => {
    for (const url of [CLOUDINARY_PREFIX, '', null, undefined, 42, {}]) expect(isOwnCloudinaryUrl(url)).toBe(false);
  });
});

describe('buildRow', () => {
  it('starts every report at one vote with the server time, whatever was sent', () => {
    const built = buildRow({ image_url: photo, location: 'Pune', severity: '5', votes: 999, created_at: '2020-01-01T00:00:00Z' }, now);
    expect(built).toEqual({
      row: { image_url: photo, location: 'Pune', severity: '5', votes: START_VOTES, created_at: now.toISOString() }
    });
    expect(START_VOTES).toBe(1);
  });

  it('stores an object location as JSON text', () => {
    const loc = { lat: 18.5, lng: 73.8, name: 'Pune' };
    const built = buildRow({ image_url: photo, location: loc, severity: 3 }, now);
    expect('row' in built && built.row.location).toBe(JSON.stringify(loc));
  });

  it('keeps severity 0 (only a missing severity is refused)', () => {
    const built = buildRow({ image_url: photo, location: 'Pune', severity: 0 }, now);
    expect('row' in built && built.row.severity).toBe(0);
  });

  it('refuses missing fields and an empty body', () => {
    for (const body of [{}, null, undefined, { image_url: photo, location: 'Pune' }, { image_url: photo, severity: 1 }, { location: 'Pune', severity: 1 }]) {
      expect(buildRow(body, now)).toEqual({ error: 'Missing required fields: image_url, location, severity' });
    }
  });

  it('refuses a photo that was not uploaded through the site', () => {
    expect(buildRow({ image_url: 'https://example.com/a.jpg', location: 'Pune', severity: 1 }, now)).toEqual({
      error: 'The photo must be uploaded through the site.'
    });
  });
});
