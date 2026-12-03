import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, type ReactNode } from 'react';
import { Animated, Modal, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { radii, space, useTheme } from '@/theme';
import { Txt } from '@/ui/components';
import { useReducedMotion } from '@/ui/motion';

/**
 * Bottom sheet dengan gerak spring dan backdrop bertahap.
 * Dipakai untuk detail grafik, picker, dan konfirmasi.
 */
export function Sheet({
  visible,
  onClose,
  title,
  subtitle,
  children,
  footer,
  heightRatio = 0.72,
  scroll = true,
}: {
  visible: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
  heightRatio?: number;
  scroll?: boolean;
}) {
  const theme = useTheme();
  const reduceMotion = useReducedMotion();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reduceMotion) progress.setValue(visible ? 1 : 0);
    else Animated.spring(progress, {
      toValue: visible ? 1 : 0,
      damping: 22,
      stiffness: 240,
      mass: 0.9,
      useNativeDriver: true,
    }).start();
  }, [visible, progress, reduceMotion]);

  const translateY = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [reduceMotion ? 0 : height * 0.6, 0],
  });
  const backdrop = progress.interpolate({ inputRange: [0, 1], outputRange: [0, 1] });

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <View style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Animated.View
          style={{
            ...StyleSheetAbsoluteFill,
            backgroundColor: theme.overlay,
            opacity: backdrop,
          }}>
          <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityLabel="Tutup" />
        </Animated.View>

        <Animated.View
          style={{
            maxHeight: height * heightRatio,
            backgroundColor: theme.bg,
            borderTopLeftRadius: 28,
            borderTopRightRadius: 28,
            borderWidth: 1,
            borderColor: theme.border,
            paddingBottom: Math.max(insets.bottom, space.lg),
            transform: [{ translateY }],
          }}>
          <View style={{ alignItems: 'center', paddingTop: space.sm }}>
            <View style={{ width: 38, height: 4, borderRadius: 2, backgroundColor: theme.border }} />
          </View>

          {title ? (
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: space.md,
                paddingHorizontal: space.xl,
                paddingTop: space.md,
                paddingBottom: space.sm,
              }}>
              <View style={{ flex: 1 }}>
                <Txt variant="title" style={{ fontSize: 19 }}>
                  {title}
                </Txt>
                {subtitle ? (
                  <Txt variant="small" color={theme.textMuted}>
                    {subtitle}
                  </Txt>
                ) : null}
              </View>
              <Pressable onPress={onClose} hitSlop={10} accessibilityLabel="Tutup">
                <Ionicons name="close" size={20} color={theme.textMuted} />
              </Pressable>
            </View>
          ) : null}

          {scroll ? (
            <ScrollView
              contentContainerStyle={{ padding: space.xl, paddingTop: space.sm, gap: space.md }}
              showsVerticalScrollIndicator={false}>
              {children}
            </ScrollView>
          ) : (
            <View style={{ padding: space.xl, paddingTop: space.sm, gap: space.md }}>{children}</View>
          )}

          {footer ? (
            <View
              style={{
                paddingHorizontal: space.xl,
                paddingTop: space.md,
                borderTopWidth: 1,
                borderTopColor: theme.border,
              }}>
              {footer}
            </View>
          ) : null}
        </Animated.View>
      </View>
    </Modal>
  );
}

export const sheetRadii = radii;

const StyleSheetAbsoluteFill = {
  position: 'absolute' as const,
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
};
