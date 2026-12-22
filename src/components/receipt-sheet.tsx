import Ionicons from '@expo/vector-icons/Ionicons';
import { useRef, useState } from 'react';
import type { ComponentRef } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { ReceiptData, ReceiptWidth } from '@/receipt/build';
import { captureReceiptImage, printReceipts, shareReceiptPdf } from '@/receipt/export';
import { radii, space, useTheme } from '@/theme';
import { showAlert } from '@/ui/dialog';
import { AppButton, PressableScale, Txt } from '@/ui/components';
import { ReceiptPreview } from './receipt-preview';

export function ReceiptSheet({
  visible,
  receipts,
  walletName,
  onClose,
}: {
  visible: boolean;
  receipts: ReceiptData[];
  walletName: string;
  onClose: () => void;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const ref = useRef<ComponentRef<typeof View>>(null);
  const [busy, setBusy] = useState<'image' | 'pdf' | 'print' | null>(null);
  const [widthMm, setWidthMm] = useState<ReceiptWidth>(80);
  const [showStamp, setShowStamp] = useState(true);

  const run = async (kind: 'image' | 'pdf' | 'print') => {
    setBusy(kind);
    try {
      if (kind === 'image') await captureReceiptImage(ref, receipts, walletName);
      if (kind === 'pdf') await shareReceiptPdf(receipts, walletName, widthMm);
      if (kind === 'print') await printReceipts(receipts, widthMm);
    } catch (error) {
      showAlert('Gagal', (error as Error).message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: '#0D1713', paddingTop: insets.top }}>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: space.md,
            paddingHorizontal: space.xl,
            paddingVertical: space.md,
          }}>
          <Pressable
            onPress={onClose}
            accessibilityLabel="Tutup"
            hitSlop={10}
            style={{
              width: 36,
              height: 36,
              borderRadius: 18,
              backgroundColor: 'rgba(255,255,255,0.08)',
              alignItems: 'center',
              justifyContent: 'center',
            }}>
            <Ionicons name="close" size={20} color="#FFFFFF" />
          </Pressable>
          <View style={{ flex: 1 }}>
            <Txt variant="section" color="#FFFFFF">
              Pratinjau struk
            </Txt>
            <Txt variant="small" color="#9DBDB2" style={{ fontSize: 11 }}>
              Kertas termal {widthMm} mm · siap cetak &amp; bagikan
            </Txt>
          </View>
          {busy ? <ActivityIndicator color={theme.accent} /> : null}
        </View>

        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: space.sm,
            paddingHorizontal: space.xl,
            paddingBottom: space.md,
          }}>
          {([80, 58] as const).map((w) => {
            const active = widthMm === w;
            return (
              <PressableScale
                key={w}
                onPress={() => setWidthMm(w)}
                haptic="selection"
                style={{
                  paddingHorizontal: 14,
                  paddingVertical: 7,
                  borderRadius: radii.pill,
                  backgroundColor: active ? theme.accent : 'rgba(255,255,255,0.08)',
                  borderWidth: 1,
                  borderColor: active ? theme.accent : 'rgba(255,255,255,0.14)',
                }}>
                <Txt
                  variant="small"
                  color={active ? '#07231C' : '#D4E2DC'}
                  style={{ fontWeight: '700', fontSize: 11 }}>
                  {w} mm
                </Txt>
              </PressableScale>
            );
          })}

          <PressableScale
            onPress={() => setShowStamp((prev) => !prev)}
            haptic="selection"
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 5,
              paddingHorizontal: 14,
              paddingVertical: 7,
              borderRadius: radii.pill,
              backgroundColor: showStamp ? 'rgba(120,196,160,0.2)' : 'rgba(255,255,255,0.08)',
              borderWidth: 1,
              borderColor: showStamp ? theme.primary : 'rgba(255,255,255,0.14)',
            }}>
            <Ionicons
              name={showStamp ? 'checkmark-circle' : 'ellipse-outline'}
              size={14}
              color={showStamp ? '#78C4A0' : '#9DBDB2'}
            />
            <Txt
              variant="small"
              color={showStamp ? '#EAF3EF' : '#9DBDB2'}
              style={{ fontWeight: '700', fontSize: 11 }}>
              Stempel LUNAS
            </Txt>
          </PressableScale>
        </View>

        <ScrollView contentContainerStyle={{ padding: space.lg, gap: space.xl, alignItems: 'center' }}>
          <View
            ref={ref}
            collapsable={false}
            style={{
              backgroundColor: '#E5E0D5',
              padding: 16,
              borderRadius: radii.lg,
            }}>
            <ReceiptPreview receipts={receipts} widthMm={widthMm} showStamp={showStamp} />
          </View>
        </ScrollView>

        <View
          style={{
            flexDirection: 'row',
            gap: space.sm,
            padding: space.lg,
            paddingBottom: Math.max(insets.bottom, space.lg),
            borderTopWidth: 1,
            borderTopColor: 'rgba(255,255,255,0.08)',
          }}>
          <AppButton
            title="PDF"
            icon="document-text-outline"
            loading={busy === 'pdf'}
            onPress={() => run('pdf')}
            style={{ flex: 1 }}
          />
          <AppButton
            title="Gambar"
            icon="image-outline"
            variant="secondary"
            loading={busy === 'image'}
            onPress={() => run('image')}
            style={{ flex: 1 }}
          />
          <AppButton
            title="Print"
            icon="print-outline"
            variant="secondary"
            loading={busy === 'print'}
            onPress={() => run('print')}
            style={{ flex: 1 }}
          />
        </View>
      </View>
    </Modal>
  );
}
