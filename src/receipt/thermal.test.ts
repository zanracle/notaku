import { describe, expect, it } from 'vitest';

import { buildReceiptHtml } from './build';
import {
  formatQty,
  formatReceiptTime,
  generateBarcodeBars,
  receiptRefCode,
  sawtoothPoints,
  totalItemCount,
} from './thermal';

describe('thermal receipt helpers', () => {
  it('generates deterministic receipt reference codes', () => {
    const a = receiptRefCode('exp_123', '2026-12-22');
    const b = receiptRefCode('exp_123', '2026-12-22');
    const c = receiptRefCode('exp_999', '2026-12-22');
    expect(a).toBe(b);
    expect(a).toMatch(/^NTK-2612-[0-9A-F]{4}$/);
    expect(c).not.toBe(a);
  });

  it('generates deterministic barcode bars within width bounds', () => {
    const bars = generateBarcodeBars('NTK-2612-A4F9', 180);
    expect(bars.length).toBeGreaterThan(10);
    for (const bar of bars) {
      expect(bar.x).toBeGreaterThanOrEqual(0);
      expect(bar.x + bar.w).toBeLessThanOrEqual(180);
      expect(bar.w).toBeGreaterThan(0);
    }
  });

  it('formats quantities, item counts, times, and sawtooth points cleanly', () => {
    expect(formatQty(2)).toBe('2');
    expect(formatQty(1.5)).toBe('1.5');
    expect(totalItemCount([{ qty: 2 }, { qty: 3 }])).toBe(5);
    expect(totalItemCount([])).toBe(1);
    expect(formatReceiptTime('invalid')).toBeNull();
    expect(formatReceiptTime('2026-12-22T09:05:00Z')).toMatch(/^\d{2}:\d{2}$/);
    expect(sawtoothPoints(300, 10, 5, 'top')).toContain('0,5');
    expect(sawtoothPoints(300, 10, 5, 'bottom')).toContain('0,0');
  });

  it('builds realistic HTML receipt with barcode, LUNAS stamp, and escaped merchant', () => {
    const html = buildReceiptHtml(
      [
        {
          wallet: {
            id: 'w1',
            name: 'Dompet Utama',
            color: '#0E7C5F',
            budget: null,
            createdAt: '2026-12-01T00:00:00Z',
            updatedAt: '2026-12-01T00:00:00Z',
          },
          expense: {
            id: 'exp_1',
            walletId: 'w1',
            merchant: 'Kopi <Kenangan>',
            date: '2026-12-22',
            amount: 33000,
            subtotal: 30000,
            tax: 3000,
            currency: 'IDR',
            rate: null,
            category: 'Makanan',
            note: 'Kopi pagi',
            paymentMethod: 'QRIS',
            receiptPath: null,
            thumbPath: null,
            receiptHash: null,
            ocrText: null,
            aiJson: null,
            source: 'manual',
            confidence: null,
            status: 'siap',
            sentAt: null,
            deletedAt: null,
            createdAt: '2026-12-22T08:15:00Z',
            updatedAt: '2026-12-22T08:15:00Z',
          },
          items: [
            {
              id: 'i1',
              expenseId: 'exp_1',
              name: 'Es Kopi Susu',
              qty: 2,
              price: 15000,
              sortOrder: 0,
            },
          ],
          settings: {},
        },
      ],
      58,
    );

    expect(html).toContain('Kopi &lt;Kenangan&gt;');
    expect(html).toContain('NO. STRUK');
    expect(html).toContain('LUNAS');
    expect(html).toContain('TERIMA KASIH');
    expect(html).toContain('<svg');
    expect(html).toContain('size: 58mm auto');
  });
});
