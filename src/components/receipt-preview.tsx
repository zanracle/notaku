import { Platform, StyleSheet, View } from 'react-native';
import Svg, { Polygon, Rect } from 'react-native-svg';

import { formatDateID } from '@/lib/dates';
import { formatRupiahExact } from '@/lib/money';
import type { ReceiptData, ReceiptWidth } from '@/receipt/build';
import {
  formatQty,
  formatReceiptTime,
  generateBarcodeBars,
  receiptRefCode,
  sawtoothPoints,
  totalItemCount,
} from '@/receipt/thermal';
import { space } from '@/theme';
import { Txt } from '@/ui/components';

const mono = Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' });
const PAPER_BG = '#FCFBF7';
const INK = '#161616';
const INK_MUTED = '#57534E';
const RULE_COLOR = '#A8A29E';

function Row({
  label,
  value,
  bold,
  muted,
  large,
}: {
  label: string;
  value: string;
  bold?: boolean;
  muted?: boolean;
  large?: boolean;
}) {
  return (
    <View style={styles.row}>
      <Txt
        style={[
          styles.text,
          muted && styles.muted,
          bold && styles.bold,
          large && styles.totalText,
          { flexShrink: 1 },
        ]}>
        {label}
      </Txt>
      <Txt
        style={[
          styles.text,
          styles.tabular,
          muted && styles.muted,
          bold && styles.bold,
          large && styles.totalText,
        ]}>
        {value}
      </Txt>
    </View>
  );
}

function DoubleRule() {
  return <View style={styles.doubleRule} />;
}

function DashedRule() {
  return <View style={styles.rule} />;
}

function ThermalEdge({ width, edge }: { width: number; edge: 'top' | 'bottom' }) {
  const height = 6;
  return (
    <Svg width={width} height={height} style={{ display: 'flex' }}>
      <Polygon points={sawtoothPoints(width, 9, height, edge)} fill={PAPER_BG} />
    </Svg>
  );
}

function ThermalBarcode({ seed, width }: { seed: string; width: number }) {
  const height = 30;
  const bars = generateBarcodeBars(seed, width);
  return (
    <Svg width={width} height={height}>
      {bars.map((bar, idx) => (
        <Rect key={idx} x={bar.x} y={0} width={bar.w} height={height} fill={INK} />
      ))}
    </Svg>
  );
}

/** Tampilan struk termal 80mm / 58mm. Dipakai untuk pratinjau dan ekspor gambar. */
export function ReceiptPreview({
  receipts,
  widthMm = 80,
  showStamp = true,
}: {
  receipts: ReceiptData[];
  widthMm?: ReceiptWidth;
  showStamp?: boolean;
}) {
  const paperWidth = widthMm === 58 ? 242 : 304;
  const barcodeWidth = widthMm === 58 ? 168 : 204;

  return (
    <View style={{ gap: space.lg, alignItems: 'center' }}>
      {receipts.map(({ expense, items, wallet }) => {
        const subtotal =
          expense.subtotal ?? items.reduce((sum, item) => sum + item.price * (item.qty || 1), 0);
        const refCode = receiptRefCode(expense.id, expense.date);
        const time = formatReceiptTime(expense.createdAt);
        const dateStr = time ? `${formatDateID(expense.date)} · ${time}` : formatDateID(expense.date);
        const payLabel = (expense.paymentMethod || wallet.name || 'Tunai').toUpperCase();
        const itemCount = totalItemCount(items);

        return (
          <View key={expense.id} style={[styles.shadowWrap, { width: paperWidth }]}>
            <ThermalEdge width={paperWidth} edge="top" />

            <View style={[styles.paper, widthMm === 58 && styles.paper58]}>
              <Txt style={styles.stars}>* * *</Txt>
              <Txt style={[styles.merchant, widthMm === 58 && { fontSize: 12.5 }]}>
                {expense.merchant.toUpperCase()}
              </Txt>
              <Txt style={[styles.tiny, styles.center, styles.muted, { letterSpacing: 0.6 }]}>
                {wallet.name.toUpperCase()} · {expense.category.toUpperCase()}
              </Txt>

              <DoubleRule />

              <View style={{ gap: 2 }}>
                <Row label="NO. STRUK" value={refCode} muted />
                <Row label="TANGGAL" value={dateStr} muted />
                <Row label="PEMBAYARAN" value={payLabel} muted />
              </View>

              <DashedRule />

              <View style={styles.row}>
                <Txt style={[styles.tiny, styles.muted, styles.bold, { letterSpacing: 0.6 }]}>ITEM</Txt>
                <Txt style={[styles.tiny, styles.muted, styles.bold, { letterSpacing: 0.6 }]}>JUMLAH</Txt>
              </View>

              <DashedRule />

              {items.length === 0 ? (
                <Row label={expense.merchant} value={formatRupiahExact(expense.amount)} bold />
              ) : (
                items.map((item) => {
                  const qty = item.qty || 1;
                  const lineTotal = Math.round(item.price * qty);
                  return (
                    <View key={item.id} style={{ marginBottom: 4 }}>
                      <Txt style={[styles.text, { fontWeight: '600' }]}>{item.name}</Txt>
                      <View style={styles.row}>
                        <Txt style={[styles.small, styles.muted, styles.tabular]}>
                          {'  '}
                          {formatQty(qty)} x {formatRupiahExact(item.price)}
                        </Txt>
                        <Txt style={[styles.small, styles.tabular]}>
                          {formatRupiahExact(lineTotal)}
                        </Txt>
                      </View>
                    </View>
                  );
                })
              )}

              <DashedRule />

              {items.length > 0 ? (
                <Row label={`SUBTOTAL (${formatQty(itemCount)} ITEM)`} value={formatRupiahExact(subtotal)} />
              ) : null}
              {expense.tax > 0 ? (
                <Row label="PAJAK / PPN" value={formatRupiahExact(expense.tax)} />
              ) : null}

              <DoubleRule />

              <Row label="TOTAL" value={formatRupiahExact(expense.amount)} bold large />
              <Row label={`BAYAR (${payLabel})`} value={formatRupiahExact(expense.amount)} />
              <Row label="KEMBALI" value="Rp 0" muted />

              {expense.note ? (
                <View style={styles.noteBox}>
                  <Txt style={[styles.small, styles.muted, { fontStyle: 'italic' }]}>
                    Catatan: {expense.note}
                  </Txt>
                </View>
              ) : null}

              {showStamp ? (
                <View style={styles.stampRow}>
                  <View style={styles.stampOuter}>
                    <View style={styles.stampInner}>
                      <Txt style={styles.stampText}>LUNAS</Txt>
                    </View>
                  </View>
                </View>
              ) : null}

              <View style={styles.barcodeWrap}>
                <ThermalBarcode seed={`${expense.id}:${expense.date}:${expense.amount}`} width={barcodeWidth} />
                <Txt style={styles.refCodeText}>* {refCode} *</Txt>
              </View>

              <DashedRule />

              <Txt style={[styles.small, styles.bold, styles.center, { letterSpacing: 1.1, marginTop: 2 }]}>
                TERIMA KASIH
              </Txt>
              <Txt style={[styles.tiny, styles.muted, styles.center, { lineHeight: 13 }]}>
                Simpan struk sebagai bukti transaksi{'\n'}Dicatat &amp; dicetak via NotaKu
              </Txt>
            </View>

            <ThermalEdge width={paperWidth} edge="bottom" />
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  shadowWrap: {
    boxShadow: '0 14px 30px rgba(0, 0, 0, 0.24)',
  },
  paper: {
    backgroundColor: PAPER_BG,
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 2,
  },
  paper58: {
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  stars: {
    fontSize: 9,
    letterSpacing: 3,
    color: INK_MUTED,
    textAlign: 'center',
    fontFamily: mono,
    marginBottom: 2,
  },
  merchant: {
    fontSize: 14,
    fontWeight: '800',
    textAlign: 'center',
    letterSpacing: 0.6,
    color: INK,
    fontFamily: mono,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    gap: 8,
  },
  text: { fontSize: 10, color: INK, fontFamily: mono, lineHeight: 14 },
  small: { fontSize: 9, color: INK, fontFamily: mono, lineHeight: 13 },
  tiny: { fontSize: 8, color: INK, fontFamily: mono, lineHeight: 11 },
  totalText: { fontSize: 12.5, color: INK, fontFamily: mono, lineHeight: 17 },
  bold: { fontWeight: '700' },
  tabular: { fontVariant: ['tabular-nums'] },
  muted: { color: INK_MUTED },
  center: { textAlign: 'center' },
  rule: {
    borderTopWidth: 1,
    borderStyle: 'dashed',
    borderColor: RULE_COLOR,
    marginVertical: 5,
  },
  doubleRule: {
    borderTopWidth: 1.5,
    borderBottomWidth: 0.75,
    borderColor: '#292524',
    height: 4,
    marginVertical: 5,
  },
  noteBox: {
    marginTop: 5,
    paddingTop: 4,
    borderTopWidth: 1,
    borderStyle: 'dotted',
    borderColor: '#D6D3D1',
  },
  stampRow: {
    alignItems: 'flex-end',
    marginTop: 6,
    marginBottom: 2,
    paddingRight: 4,
  },
  stampOuter: {
    borderWidth: 1.5,
    borderColor: 'rgba(14, 124, 95, 0.85)',
    borderRadius: 4,
    padding: 1.5,
    transform: [{ rotate: '-7deg' }],
  },
  stampInner: {
    borderWidth: 0.75,
    borderColor: 'rgba(14, 124, 95, 0.85)',
    borderRadius: 2,
    paddingHorizontal: 7,
    paddingVertical: 1.5,
  },
  stampText: {
    color: 'rgba(14, 124, 95, 0.9)',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1.6,
    fontFamily: mono,
  },
  barcodeWrap: {
    alignItems: 'center',
    marginTop: 6,
    marginBottom: 2,
    gap: 3,
  },
  refCodeText: {
    fontSize: 8,
    letterSpacing: 1.8,
    color: INK_MUTED,
    fontFamily: mono,
  },
});
