import { describe, it, expect } from 'vitest';
import { mapplsScriptUrl } from './mappls';

describe('mapplsScriptUrl', () => {
  it('points at the Mappls web SDK with the key', () => {
    expect(mapplsScriptUrl('abc123')).toBe('https://sdk.mappls.com/map/sdk/web?v=3.0&access_token=abc123');
  });

  it('escapes characters that would break the address', () => {
    expect(mapplsScriptUrl('a&b=c d')).toBe('https://sdk.mappls.com/map/sdk/web?v=3.0&access_token=a%26b%3Dc%20d');
  });

  it('still builds an address for an empty key (the loader refuses it before this)', () => {
    expect(mapplsScriptUrl('')).toBe('https://sdk.mappls.com/map/sdk/web?v=3.0&access_token=');
  });
});
