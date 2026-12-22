/** Utilitas murni untuk tampilan struk termal (dipakai oleh pratinjau RN dan HTML/PDF). */

export type BarcodeBar = {
  x: number;
  w: number;
};

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Kode referensi struk deterministik, mis. "NTK-2612-A4F9". */
export function receiptRefCode(expenseId: string, date: string): string {
  const ym = (date || '').replace(/\D/g, '').slice(2, 6).padEnd(4, '0');
  const suffix = hashSeed(`${expenseId}:${date}`).toString(16).toUpperCase().padStart(8, '0').slice(0, 4);
  return `NTK-${ym}-${suffix}`;
}

/** Ambil jam lokal HH:mm dari ISO timestamp, atau null jika tidak valid. */
export function formatReceiptTime(createdAt: string | null | undefined): string | null {
  if (!createdAt) return null;
  const parsed = new Date(createdAt);
  if (Number.isNaN(parsed.getTime())) return null;
  const hh = String(parsed.getHours()).padStart(2, '0');
  const mm = String(parsed.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

/** Hitung total jumlah item fisik pada struk. */
export function totalItemCount(items: { qty?: number }[]): number {
  if (items.length === 0) return 1;
  return items.reduce((sum, item) => sum + (item.qty && item.qty > 0 ? item.qty : 1), 0);
}

/** Format qty agar rapi: "2" atau "1.5". */
export function formatQty(qty: number | null | undefined): string {
  const val = qty && qty > 0 ? qty : 1;
  return Number.isInteger(val) ? String(val) : val.toFixed(2).replace(/\.?0+$/, '');
}

/**
 * Hasilkan batang barcode bergaya Code-128 secara deterministik dalam lebar total `width`.
 * Memiliki guard bars di kiri & kanan agar terlihat seperti barcode kasir sungguhan.
 */
export function generateBarcodeBars(seed: string, width = 196): BarcodeBar[] {
  const bars: BarcodeBar[] = [];
  let x = 0;

  // Guard kiri
  bars.push({ x, w: 2 });
  x += 3.5;
  bars.push({ x, w: 1 });
  x += 3;

  let state = hashSeed(seed || 'NOTAKU');
  const rightGuardStart = width - 7;

  while (x < rightGuardStart - 4) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const barW = ((state >>> 24) % 3) + 1; // 1..3 px
    const gapW = ((state >>> 16) % 3) + 1.2; // 1.2..3.2 px
    if (x + barW > rightGuardStart - 1) break;
    bars.push({ x: Number(x.toFixed(2)), w: barW });
    x += barW + gapW;
  }

  // Guard kanan
  bars.push({ x: rightGuardStart, w: 1 });
  bars.push({ x: rightGuardStart + 3, w: 2 });

  return bars;
}

/** Buat titik-titik SVG path untuk tepi bergerigi struk (sawtooth). */
export function sawtoothPoints(width: number, toothWidth = 8, toothHeight = 5, edge: 'top' | 'bottom' = 'top'): string {
  const steps = Math.max(4, Math.floor(width / toothWidth));
  const stepW = width / steps;
  const pts: string[] = [];

  if (edge === 'top') {
    pts.push(`0,${toothHeight}`);
    for (let i = 0; i < steps; i++) {
      const midX = (i + 0.5) * stepW;
      const endX = (i + 1) * stepW;
      pts.push(`${midX.toFixed(1)},0`);
      pts.push(`${endX.toFixed(1)},${toothHeight}`);
    }
    pts.push(`${width},${toothHeight}`);
  } else {
    pts.push(`0,0`);
    for (let i = 0; i < steps; i++) {
      const midX = (i + 0.5) * stepW;
      const endX = (i + 1) * stepW;
      pts.push(`${midX.toFixed(1)},${toothHeight}`);
      pts.push(`${endX.toFixed(1)},0`);
    }
    pts.push(`${width},0`);
  }

  return pts.join(' ');
}
