import { describe, it, expect, vi, afterEach } from 'vitest';
import { tokenHex } from './theme';

// Pretend the page has these CSS variables set
function withTokens(tokens: Record<string, string>) {
  vi.stubGlobal('getComputedStyle', () => ({ getPropertyValue: (name: string) => tokens[name] ?? '' }));
}
const el = {} as Element;

describe('tokenHex', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('turns an "R G B" token into a hex code', () => {
    withTokens({ '--sign': ' 246 196 0 ' });
    expect(tokenHex('sign', '#000000', el)).toBe('#f6c400');
  });

  it('pads single-digit channels', () => {
    withTokens({ '--tar': '1 2 3' });
    expect(tokenHex('tar', '#000000', el)).toBe('#010203');
  });

  it('handles the 0 and 255 boundaries', () => {
    withTokens({ '--edge': '0 255 0' });
    expect(tokenHex('edge', '#000000', el)).toBe('#00ff00');
  });

  it('falls back when the token is missing or empty', () => {
    withTokens({});
    expect(tokenHex('nope', '#abcdef', el)).toBe('#abcdef');
  });

  it('falls back when the token is not three whole numbers in range', () => {
    withTokens({ '--a': '1 2', '--b': '1 2 300', '--c': 'red', '--d': '1.5 2 3' });
    for (const name of ['a', 'b', 'c', 'd']) expect(tokenHex(name, '#123456', el)).toBe('#123456');
  });
});
