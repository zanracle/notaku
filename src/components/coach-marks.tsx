import { useEffect, useState, type RefObject } from 'react';
import { Modal, Pressable, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { radii, space, useTheme } from '@/theme';
import { AppButton, Txt } from '@/ui/components';

export type CoachStep = {
  ref?: RefObject<any>;
  title: string;
  body: string;
  padding?: number;
};

type Rect = { x: number; y: number; w: number; h: number };

/**
 * Tur berpanduan yang menyorot UI asli: overlay gelap dengan lubang
 * transparan di elemen yang sedang dijelaskan.
 */
export function CoachMarks({
  visible,
  steps,
  onDone,
}: {
  visible: boolean;
  steps: CoachStep[];
  onDone: () => void;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { height, width } = useWindowDimensions();
  const [index, setIndex] = useState(0);
  const [rect, setRect] = useState<Rect | null>(null);

  const step = steps[index];

  useEffect(() => {
    if (!visible) return;
    setIndex(0);
  }, [visible]);

  useEffect(() => {
    if (!visible || !step) return;
    let alive = true;
    setRect(null);
    if (step.ref?.current) {
      step.ref.current.measureInWindow((x: number, y: number, w: number, h: number) => {
        if (alive) setRect({ x, y, w, h });
      });
    }
    return () => {
      alive = false;
    };
  }, [visible, index, step]);

  if (!visible || !step) return null;

  const pad = step.padding ?? 8;
  const hole = rect
    ? {
        x: Math.max(8, rect.x - pad),
        y: Math.max(8, rect.y - pad),
        w: Math.min(width - 16, rect.w + pad * 2),
        h: rect.h + pad * 2,
      }
    : null;

  const tooltipBelow = !hole || hole.y + hole.h < height * 0.55;
  const tooltipTop = hole ? (tooltipBelow ? hole.y + hole.h + 12 : Math.max(insets.top + 20, hole.y - 190)) : height * 0.3;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onDone} statusBarTranslucent>
      <View style={{ flex: 1 }}>
        {hole ? (
          <>
            <View style={{ position: 'absolute', left: 0, right: 0, top: 0, height: hole.y, backgroundColor: 'rgba(4,14,11,0.82)' }} />
            <View style={{ position: 'absolute', left: 0, width: hole.x, top: hole.y, height: hole.h, backgroundColor: 'rgba(4,14,11,0.82)' }} />
            <View
              style={{
                position: 'absolute',
                left: hole.x + hole.w,
                right: 0,
                top: hole.y,
                height: hole.h,
                backgroundColor: 'rgba(4,14,11,0.82)',
              }}
            />
            <View
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                top: hole.y + hole.h,
                bottom: 0,
                backgroundColor: 'rgba(4,14,11,0.82)',
              }}
            />
            <View
              pointerEvents="none"
              style={{
                position: 'absolute',
                left: hole.x,
                top: hole.y,
                width: hole.w,
                height: hole.h,
                borderRadius: radii.lg,
                borderWidth: 2,
                borderColor: theme.primary,
              }}
            />
          </>
        ) : (
          <View style={{ ...absoluteFill, backgroundColor: 'rgba(4,14,11,0.82)' }} />
        )}

        <Pressable style={absoluteFill} onPress={() => undefined} accessibilityLabel="Tur aplikasi" />

        <View
          style={{
            position: 'absolute',
            left: space.xl,
            right: space.xl,
            top: tooltipTop,
            backgroundColor: theme.card,
            borderRadius: radii.xxl,
            borderWidth: 1,
            borderColor: theme.border,
            padding: space.xl,
            gap: space.sm,
          }}>
          <Txt variant="label" color={theme.primary}>
            Langkah {index + 1} dari {steps.length}
          </Txt>
          <Txt variant="section">{step.title}</Txt>
          <Txt variant="small" color={theme.textMuted}>
            {step.body}
          </Txt>
          <View style={{ flexDirection: 'row', gap: space.sm, marginTop: space.sm }}>
            <AppButton
              title={index === steps.length - 1 ? 'Selesai' : 'Lanjut'}
              onPress={() => {
                if (index === steps.length - 1) onDone();
                else setIndex((value) => value + 1);
              }}
              style={{ flex: 1 }}
            />
            <AppButton title="Lewati" variant="secondary" onPress={onDone} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const absoluteFill = { position: 'absolute' as const, top: 0, left: 0, right: 0, bottom: 0 };
