import { describe, expect, it } from 'vitest';

import { buildMonthlyHtml } from './monthly-html';

describe('monthly report identity mark', () => {
  it('escapes stamp text and keeps signature paths inside safe SVG markup', () => {
    const html = buildMonthlyHtml({
      name: 'Ayu',
      monthLabel: 'November 2026',
      total: 0,
      count: 0,
      months: [],
      categories: [{ label: 'Kopi', total: 0, count: 1, color: 'red;position:fixed' }],
      merchants: [],
      stampLabel: '<script>alert(1)</script>',
      stampShape: 'circle',
      stampColor: 'red;display:none',
      signaturePaths: ['M1,2 L3,4', 'M0,0"><script>'],
    });

    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).not.toContain('<script>alert(1)</script>');
    expect(html).toContain('<path d="M1,2 L3,4"/>');
    expect(html).not.toContain('M0,0"><script>');
    expect(html).toContain('class="seal circle"');
    expect(html).toContain('border: 2px solid #D98A45');
    expect(html).toContain('style="background:#0E7C5F"');
    expect(html).not.toContain('position:fixed');
  });
});
