import { describe, expect, it } from 'vitest';

import { normalizeStampColor, normalizeStampShape, parseSignaturePaths } from './brand';

describe('custom identity data', () => {
  it('accepts only safe signature vector paths from local or restored data', () => {
    expect(parseSignaturePaths('["M1,2 L3,4 Q5,6 7,8"]')).toEqual(['M1,2 L3,4 Q5,6 7,8']);
    expect(parseSignaturePaths('["M1,2 \"><script>"]')).toEqual([]);
    expect(parseSignaturePaths('not json')).toEqual([]);
  });

  it('uses allowlisted stamp shape and ink colors', () => {
    expect(normalizeStampShape('circle')).toBe('circle');
    expect(normalizeStampShape('script')).toBe('rectangle');
    expect(normalizeStampColor('#78C4A0')).toBe('#78C4A0');
    expect(normalizeStampColor('red;display:none')).toBe('#D98A45');
  });
});
