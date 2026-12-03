import { normalizeStampColor, normalizeStampShape, parseSignaturePaths, type StampShape } from '@/lib/brand';
import { formatRupiahExact } from '@/lib/money';

export type MonthlyReportData = {
  name: string;
  monthLabel: string;
  total: number;
  count: number;
  months: { label: string; total: number }[];
  categories: { label: string; total: number; count: number; color: string }[];
  merchants: { merchant: string; total: number; count: number }[];
  signaturePaths?: string[];
  stampLabel?: string;
  stampShape?: StampShape;
  stampColor?: string;
  stampImageData?: string | null;
};

function esc(value: string | null | undefined): string {
  if (!value) return '';
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function safeHexColor(value: string): string {
  return /^#[0-9a-f]{6}$/i.test(value) ? value : '#0E7C5F';
}

export function buildMonthlyHtml(data: MonthlyReportData): string {
  const maxMonth = Math.max(1, ...data.months.map((row) => row.total));
  const maxCategory = Math.max(1, ...data.categories.map((row) => row.total));
  const signaturePaths = parseSignaturePaths(JSON.stringify(data.signaturePaths ?? []));
  const stampLabel = esc(data.stampLabel?.trim() || 'TUTUP BUKU');
  const stampShape = normalizeStampShape(data.stampShape);
  const stampColor = normalizeStampColor(data.stampColor);
  const stampImage = data.stampImageData && data.stampImageData.length <= 11_000_000 && /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(data.stampImageData)
    ? data.stampImageData
    : null;
  const signature = signaturePaths.map((path) => `<path d="${path}"/>`).join('');

  return `<!DOCTYPE html>
<html lang="id"><head><meta charset="utf-8" />
<style>
  @page { size: A4; margin: 14mm; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: -apple-system, "Segoe UI", Roboto, Arial, sans-serif; color: #13201A; font-size: 10.5pt; }
  .head { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 2px solid #0E7C5F; padding-bottom: 10px; }
  .brand { font-weight: 800; letter-spacing: 0.5px; font-size: 11pt; color: #0E7C5F; }
  .muted { color: #6D7B73; }
  h1 { font-size: 20pt; margin: 18px 0 2px; }
  .total { font-size: 26pt; font-weight: 800; letter-spacing: -0.5px; margin: 4px 0 2px; }
  .chart { display: flex; align-items: flex-end; gap: 10px; height: 120px; margin: 16px 0 4px; }
  .bar { flex: 1; display: flex; flex-direction: column; justify-content: flex-end; align-items: center; gap: 4px; }
  .bar .fill { width: 100%; border-radius: 6px 6px 2px 2px; background: #EFE8DA; }
  .bar .fill.hi { background: #0E7C5F; }
  .bar .lbl { font-size: 8pt; color: #6D7B73; }
  .bar .val { font-size: 7.5pt; color: #6D7B73; }
  h2 { font-size: 12pt; margin: 22px 0 8px; }
  table { width: 100%; border-collapse: collapse; }
  th { text-align: left; font-size: 8.5pt; text-transform: uppercase; letter-spacing: 0.4px; color: #6D7B73; border-bottom: 1px solid #D9D2C4; padding: 6px 4px; }
  td { padding: 7px 4px; border-bottom: 1px solid #EFE8DA; vertical-align: middle; }
  .right { text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
  .dot { display: inline-block; width: 8px; height: 8px; border-radius: 4px; margin-right: 6px; }
  .track { height: 6px; border-radius: 3px; background: #EFE8DA; margin-top: 4px; }
  .barinline { height: 6px; border-radius: 3px; }
  .identity { display: flex; justify-content: space-between; align-items: flex-end; gap: 20px; margin-top: 26px; page-break-inside: avoid; }
  .signature { flex: 1; min-width: 0; }
  .signature svg { width: 150px; height: 58px; display: block; }
  .signature .line { width: 170px; max-width: 100%; border-top: 1px solid #D9D2C4; margin-top: 2px; }
  .signature .signed { color: #6D7B73; font-size: 8pt; margin-top: 4px; }
  .seal { width: 120px; min-height: 66px; padding: 8px; border: 2px solid ${stampColor}; color: ${stampColor}; display: flex; align-items: center; justify-content: center; text-align: center; font-weight: 800; font-size: 9pt; letter-spacing: 1px; transform: rotate(-8deg); overflow: hidden; }
  .seal.oval { border-radius: 999px; }
  .seal.circle { width: 82px; height: 82px; border-radius: 50%; }
  .seal.rectangle { border-radius: 8px; }
  .seal img { width: 100%; height: 100%; max-height: 62px; object-fit: contain; }
  footer { margin-top: 24px; color: #9AA9A1; font-size: 8pt; }
</style></head>
<body>
  <div class="head">
    <div class="brand">NOTAKU</div>
    <div class="muted">${esc(data.name || 'Laporan pengeluaran')}</div>
  </div>

  <h1>${esc(data.monthLabel)}</h1>
  <div class="muted">${data.count} catatan</div>
  <div class="total">${formatRupiahExact(data.total)}</div>

  <div class="chart">
    ${data.months
      .map(
        (row) => `<div class="bar">
          <div class="val">${row.total > 0 ? formatRupiahExact(row.total).replace('Rp ', '') : ''}</div>
          <div class="fill ${row.total >= Math.max(...data.months.map((m) => m.total)) ? 'hi' : ''}" style="height:${Math.max(4, Math.round((row.total / maxMonth) * 92))}px"></div>
          <div class="lbl">${esc(row.label)}</div>
        </div>`,
      )
      .join('')}
  </div>

  <h2>Per kategori</h2>
  <table>
    <thead><tr><th>Kategori</th><th class="right">Catatan</th><th class="right">Total</th></tr></thead>
    <tbody>
      ${data.categories
        .map(
          (row) => `<tr>
            <td><span class="dot" style="background:${safeHexColor(row.color)}"></span>${esc(row.label)}
              <div class="track"><div class="barinline" style="width:${Math.round((row.total / maxCategory) * 100)}%;background:${safeHexColor(row.color)}"></div></div>
            </td>
            <td class="right">${row.count}</td>
            <td class="right">${formatRupiahExact(row.total)}</td>
          </tr>`,
        )
        .join('')}
    </tbody>
  </table>

  ${data.merchants.length > 0 ? `<h2>Tokoh paling sering</h2>
  <table>
    <thead><tr><th>Toko</th><th class="right">Kunjungan</th><th class="right">Total</th></tr></thead>
    <tbody>
      ${data.merchants
        .map(
          (row) => `<tr><td>${esc(row.merchant)}</td><td class="right">${row.count}</td><td class="right">${formatRupiahExact(row.total)}</td></tr>`,
        )
        .join('')}
    </tbody>
  </table>` : ''}

  <div class="identity">
    <div class="signature">
      ${signature ? `<svg viewBox="0 0 320 160" preserveAspectRatio="xMinYMid meet"><g fill="none" stroke="#13201A" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">${signature}</g></svg>` : '<div style="height:58px"></div>'}
      <div class="line"></div>
      <div class="signed">Disetujui · ${esc(data.name || 'Pemilik NotaKu')}</div>
    </div>
    <div class="seal ${stampShape}">${stampImage ? `<img src="${stampImage}" alt="Stempel" />` : stampLabel}</div>
  </div>

  <footer>Dibuat dengan NotaKu · data tersimpan di perangkat</footer>
</body></html>`;
}
