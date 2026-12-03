import { MAX_AMOUNT } from './defaults';

export type TemplateItem = { name: string; qty: number; price: number };
export type BackupTemplate = {
  id: string;
  name: string;
  merchant: string;
  amount: number;
  subtotal: number | null;
  tax: number;
  taxRate: number;
  category: string;
  walletId: string;
  paymentMethod: string | null;
  note: string | null;
  items: TemplateItem[];
  sortOrder: number;
  createdAt: string | null;
};

const MAX_ITEMS = 40;
const MAX_NAME_LENGTH = 120;
const MAX_PRICE = 50_000_000;
const MAX_QUANTITY = 9999;

export function parseTemplateItems(raw: string | null | undefined): TemplateItem[] {
  if (!raw) return [];
  try {
    return normalizeTemplateItems(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function normalizeTemplateItems(value: unknown): TemplateItem[] {
  if (!Array.isArray(value)) return [];
  return value
    .slice(0, MAX_ITEMS)
    .flatMap((item): TemplateItem[] => {
      if (!item || typeof item !== 'object') return [];
      const row = item as Record<string, unknown>;
      const name = typeof row.name === 'string' ? row.name.trim().slice(0, MAX_NAME_LENGTH) : '';
      const qty = typeof row.qty === 'number' && Number.isFinite(row.qty) ? row.qty : 1;
      const price = typeof row.price === 'number' && Number.isFinite(row.price) ? Math.round(row.price) : -1;
      if (!name || qty <= 0 || qty > MAX_QUANTITY || price < 0 || price > MAX_PRICE) return [];
      return [{ name, qty, price }];
    });
}

export function calculateTemplateTotals(
  items: TemplateItem[],
  taxRate: number,
): { subtotal: number; tax: number; amount: number } {
  const subtotal = Math.round(items.reduce((sum, item) => sum + item.qty * item.price, 0));
  const rate = taxRate === 10 || taxRate === 12 ? taxRate : 0;
  const tax = Math.round((subtotal * rate) / 100);
  return { subtotal, tax, amount: subtotal + tax };
}

export function normalizeBackupTemplate(value: unknown): BackupTemplate | null {
  if (!value || typeof value !== 'object') return null;
  const row = value as Record<string, unknown>;
  const id = typeof row.id === 'string' ? row.id.trim().slice(0, 80) : '';
  const name = typeof row.name === 'string' ? row.name.trim().slice(0, 80) : '';
  const walletId = typeof row.walletId === 'string' ? row.walletId.trim().slice(0, 80) : '';
  const amount = typeof row.amount === 'number' && Number.isFinite(row.amount) ? Math.round(row.amount) : 0;
  if (!id || !name || !walletId || amount < 1 || amount > MAX_AMOUNT) return null;

  const tax = typeof row.tax === 'number' && Number.isFinite(row.tax)
    ? Math.max(0, Math.min(MAX_AMOUNT, Math.round(row.tax)))
    : 0;
  const subtotal = typeof row.subtotal === 'number' && Number.isFinite(row.subtotal)
    ? Math.max(0, Math.min(MAX_AMOUNT, Math.round(row.subtotal)))
    : Math.max(0, amount - tax);
  const taxRate = row.taxRate === 10 || row.taxRate === 12 ? row.taxRate : 0;
  const merchant = typeof row.merchant === 'string' && row.merchant.trim()
    ? row.merchant.trim().slice(0, 120)
    : name;
  const category = typeof row.category === 'string' && row.category.trim()
    ? row.category.trim().slice(0, 60)
    : 'Lain-lain';
  const paymentMethod = typeof row.paymentMethod === 'string' ? row.paymentMethod.trim().slice(0, 50) || null : null;
  const note = typeof row.note === 'string' ? row.note.trim().slice(0, 500) || null : null;
  const sortOrder = typeof row.sortOrder === 'number' && Number.isFinite(row.sortOrder)
    ? Math.max(0, Math.floor(row.sortOrder))
    : 0;
  const createdAt = typeof row.createdAt === 'string' && row.createdAt.length <= 40 ? row.createdAt : null;

  return {
    id,
    name,
    merchant,
    amount,
    subtotal,
    tax,
    taxRate,
    category,
    walletId,
    paymentMethod,
    note,
    items: normalizeTemplateItems(row.items),
    sortOrder,
    createdAt,
  };
}
