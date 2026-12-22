import type { Expense, ExpenseItem, Wallet } from '@/db/queries';
import { formatDateID } from '@/lib/dates';
import { formatRupiahExact } from '@/lib/money';
import {
  formatQty,
  formatReceiptTime,
  generateBarcodeBars,
  receiptRefCode,
  totalItemCount,
} from './thermal';

export type ReceiptData = {
  wallet: Wallet;
  expense: Expense;
  items: ExpenseItem[];
  settings: Record<string, string>;
};

export type ReceiptWidth = 58 | 80;

function esc(value: string | null | undefined): string {
  if (!value) return '';
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function barcodeSvg(seed: string, width = 180, height = 28): string {
  const bars = generateBarcodeBars(seed, width);
  const rects = bars
    .map((bar) => `<rect x="${bar.x}" y="0" width="${bar.w}" height="${height}" fill="#141414"/>`)
    .join('');
  return `<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${rects}</svg>`;
}

function itemRows(items: ExpenseItem[], expense: Expense): string {
  if (items.length === 0) {
    return `<div class="item">
      <div class="row"><span class="iname">${esc(expense.merchant)}</span><span>${esc(formatRupiahExact(expense.amount))}</span></div>
    </div>`;
  }
  return items
    .map((item) => {
      const qty = item.qty || 1;
      const lineTotal = Math.round(item.price * qty);
      return `<div class="item">
        <div class="iname">${esc(item.name)}</div>
        <div class="row small"><span>&nbsp;&nbsp;${esc(formatQty(qty))} x ${esc(formatRupiahExact(item.price))}</span><span>${esc(formatRupiahExact(lineTotal))}</span></div>
      </div>`;
    })
    .join('');
}

export function receiptFileName(data: ReceiptData): string {
  const safe = data.expense.merchant
    .normalize('NFKD')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .slice(0, 32) || 'Struk';
  return `Struk-${safe}-${data.expense.date}.pdf`;
}

export function buildReceiptHtml(receipts: ReceiptData[], width: ReceiptWidth = 80): string {
  const barcodeWidth = width === 58 ? 148 : 186;
  const body = receipts
    .map((data) => {
      const { expense, items, wallet } = data;
      const subtotal = expense.subtotal ?? items.reduce((sum, item) => sum + item.price * (item.qty || 1), 0);
      const hasItems = items.length > 0;
      const refCode = receiptRefCode(expense.id, expense.date);
      const time = formatReceiptTime(expense.createdAt);
      const dateStr = time ? `${formatDateID(expense.date)} ${time}` : formatDateID(expense.date);
      const payLabel = (expense.paymentMethod || wallet.name || 'Tunai').toUpperCase();
      const itemCount = totalItemCount(items);

      return `<section class="receipt">
        <div class="stars">* * *</div>
        <div class="merchant">${esc(expense.merchant)}</div>
        <div class="center muted sub">${esc(wallet.name.toUpperCase())} · ${esc(expense.category.toUpperCase())}</div>
        <div class="double-rule"></div>
        <div class="row small"><span>NO. STRUK</span><span>${esc(refCode)}</span></div>
        <div class="row small"><span>TANGGAL</span><span>${esc(dateStr)}</span></div>
        <div class="row small"><span>PEMBAYARAN</span><span>${esc(payLabel)}</span></div>
        <div class="rule"></div>
        <div class="row small muted header-row"><span>ITEM</span><span>JUMLAH</span></div>
        <div class="rule"></div>
        ${itemRows(items, expense)}
        <div class="rule"></div>
        ${
          hasItems
            ? `<div class="row small"><span>SUBTOTAL (${esc(formatQty(itemCount))} ITEM)</span><span>${esc(formatRupiahExact(subtotal))}</span></div>`
            : ''
        }
        ${expense.tax > 0 ? `<div class="row small"><span>PAJAK / PPN</span><span>${esc(formatRupiahExact(expense.tax))}</span></div>` : ''}
        <div class="double-rule"></div>
        <div class="row total"><span>TOTAL</span><span>${esc(formatRupiahExact(expense.amount))}</span></div>
        <div class="row small"><span>BAYAR (${esc(payLabel)})</span><span>${esc(formatRupiahExact(expense.amount))}</span></div>
        <div class="row small muted"><span>KEMBALI</span><span>Rp 0</span></div>
        ${expense.note ? `<div class="note">Catatan: ${esc(expense.note)}</div>` : ''}
        <div class="stamp-wrap"><span class="stamp">LUNAS</span></div>
        <div class="barcode">${barcodeSvg(`${expense.id}:${expense.date}:${expense.amount}`, barcodeWidth, 26)}</div>
        <div class="center ref-code">* ${esc(refCode)} *</div>
        <div class="rule"></div>
        <div class="center footer-title">TERIMA KASIH</div>
        <div class="center muted footer">Simpan struk sebagai bukti transaksi<br/>Dicatat &amp; dicetak via NotaKu</div>
      </section>`;
    })
    .join('');

  return `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="utf-8" />
<style>
  @page { size: ${width}mm auto; margin: 3mm; }
  * { box-sizing: border-box; }
  body {
    margin: 0 auto;
    width: ${width === 58 ? '52mm' : '74mm'};
    font-family: ui-monospace, "SF Mono", Menlo, Consolas, "Courier New", monospace;
    font-size: ${width === 58 ? '8.5px' : '9.5px'};
    line-height: 1.38;
    color: #141414;
    background: #ffffff;
  }
  .receipt { padding: 4mm 0 10mm; page-break-after: always; break-after: page; }
  .receipt:last-child { page-break-after: auto; break-after: auto; }
  .stars { text-align: center; font-size: 8px; letter-spacing: 3px; color: #777777; margin-bottom: 2px; }
  .merchant { text-align: center; font-weight: 800; font-size: ${width === 58 ? '11.5px' : '13px'}; text-transform: uppercase; letter-spacing: 0.6px; }
  .sub { font-size: ${width === 58 ? '7.5px' : '8px'}; letter-spacing: 0.4px; margin-top: 1px; }
  .center { text-align: center; }
  .muted { color: #555555; }
  .rule { border-top: 1px dashed #888888; margin: 5px 0; }
  .double-rule { border-top: 2px solid #222222; border-bottom: 1px solid #222222; height: 4px; margin: 5px 0; }
  .header-row { font-weight: 700; letter-spacing: 0.5px; }
  .item { margin: 3px 0 4px; }
  .iname { font-weight: 600; }
  .row { display: flex; justify-content: space-between; gap: 8px; font-variant-numeric: tabular-nums; }
  .row.small { font-size: ${width === 58 ? '8px' : '8.8px'}; color: #333333; }
  .total { font-weight: 800; font-size: ${width === 58 ? '11.5px' : '13px'}; margin: 2px 0; }
  .note { margin-top: 6px; padding-top: 4px; border-top: 1px dotted #bbbbbb; font-style: italic; font-size: 8.5px; color: #444444; }
  .stamp-wrap { display: flex; justify-content: flex-end; margin: 6px 2px 2px; }
  .stamp {
    display: inline-block;
    border: 1.5px solid #0E7C5F;
    color: #0E7C5F;
    font-weight: 900;
    font-size: 8.5px;
    letter-spacing: 1.4px;
    padding: 1px 6px;
    border-radius: 3px;
    transform: rotate(-7deg);
  }
  .barcode { display: flex; justify-content: center; margin-top: 6px; }
  .ref-code { font-size: 7.5px; letter-spacing: 1.6px; color: #444444; margin-top: 2px; }
  .footer-title { font-weight: 700; font-size: ${width === 58 ? '8.5px' : '9.5px'}; letter-spacing: 1px; margin-top: 3px; }
  .footer { margin-top: 2px; font-size: ${width === 58 ? '7px' : '7.5px'}; line-height: 1.35; }
</style>
</head>
<body>${body}</body>
</html>`;
}

export function buildReceiptCsv(receipts: ReceiptData[]): string {
  const cell = (value: string | number | null | undefined) => {
    const text = value == null ? '' : String(value);
    return /[;"\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  const lines = ['Tanggal;Toko;Kategori;Dompet;Item;Subtotal;Pajak;Total;Catatan'];
  for (const { expense, items, wallet } of receipts) {
    const itemText = items.map((item) => `${item.name} x${item.qty}`).join(' | ');
    lines.push(
      [
        expense.date,
        cell(expense.merchant),
        cell(expense.category),
        cell(wallet.name),
        cell(itemText),
        expense.subtotal ?? '',
        expense.tax,
        expense.amount,
        cell(expense.note),
      ].join(';'),
    );
  }
  const total = receipts.reduce((sum, r) => sum + r.expense.amount, 0);
  lines.push(['', '', '', '', '', '', '', total, ''].join(';'));
  return `\ufeff${lines.join('\r\n')}`;
}
