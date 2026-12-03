import { describe, expect, it } from 'vitest';

import { calculateTemplateTotals, normalizeBackupTemplate, parseTemplateItems } from './templates';

describe('template item data', () => {
  it('calculates subtotal, tax and total from reusable receipt items', () => {
    expect(calculateTemplateTotals([{ name: 'Kopi', qty: 2, price: 25000 }], 10)).toEqual({
      subtotal: 50000,
      tax: 5000,
      amount: 55000,
    });
  });

  it('ignores malformed items and limits imported item count', () => {
    expect(parseTemplateItems('[{"name":" ","qty":1,"price":2},{"name":"Valid","qty":1,"price":500}]')).toEqual([
      { name: 'Valid', qty: 1, price: 500 },
    ]);
    expect(parseTemplateItems('{bad json')).toEqual([]);
    expect(parseTemplateItems(JSON.stringify(Array.from({ length: 60 }, (_, i) => ({ name: `Item ${i}`, qty: 1, price: 1 })))).length).toBe(40);
  });

  it('rejects malformed backup records and clamps accepted fields to the local template shape', () => {
    expect(normalizeBackupTemplate({ name: 7, amount: 100, walletId: 'w1' })).toBeNull();
    expect(normalizeBackupTemplate({
      id: 'template_1', name: ' Kopi ', merchant: 9, amount: 25000, walletId: 'w1',
      taxRate: 999, items: [{ name: 'Latte', qty: 1, price: 25000 }], note: '<script>',
    })).toEqual({
      id: 'template_1', name: 'Kopi', merchant: 'Kopi', amount: 25000, subtotal: 25000, tax: 0,
      taxRate: 0, category: 'Lain-lain', walletId: 'w1', paymentMethod: null, note: '<script>',
      items: [{ name: 'Latte', qty: 1, price: 25000 }], sortOrder: 0, createdAt: null,
    });
  });
});
