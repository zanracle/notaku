import * as Haptics from 'expo-haptics';
import { useEffect, useRef } from 'react';
import { Animated, View } from 'react-native';

import { radii, space, useTheme } from '@/theme';
import { Txt } from '@/ui/components';
import { useReducedMotion } from '@/ui/motion';

export function StampMark({
  label,
  active = true,
  triggerKey,
  tone = 'accent',
  animated = true,
  haptic = true,
}: {
  label: string;
  active?: boolean;
  triggerKey?: string | number;
  tone?: 'accent' | 'primary';
  animated?: boolean;
  haptic?: boolean;
}) {
  const theme = useTheme();
  const reduceMotion = useReducedMotion();
  const scale = useRef(new Animated.Value(0.72)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  const rotation = useRef(new Animated.Value(0)).current;
  const color = tone === 'primary' ? theme.primary : theme.accent;

  useEffect(() => {
    if (!active) {
      opacity.setValue(0);
      return;
    }
    if (reduceMotion || !animated) {
      scale.setValue(1);
      opacity.setValue(1);
      rotation.setValue(1);
      if (haptic) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
      return;
    }
    scale.setValue(1.55);
    opacity.setValue(0);
    rotation.setValue(0);
    Animated.parallel([
      Animated.timing(opacity, { toValue: 1, duration: 120, useNativeDriver: true }),
      Animated.spring(scale, { toValue: 1, damping: 11, stiffness: 260, mass: 0.7, useNativeDriver: true }),
      Animated.timing(rotation, { toValue: 1, duration: 180, useNativeDriver: true }),
    ]).start();
    if (haptic) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
  }, [active, animated, haptic, opacity, reduceMotion, rotation, scale, triggerKey]);

  if (!active) return null;

  return (
    <Animated.View
      accessible
      accessibilityLabel={label}
      style={{
        alignSelf: 'flex-start',
        borderColor: color,
        borderWidth: 2,
        borderRadius: radii.sm,
        paddingHorizontal: space.md,
        paddingVertical: space.xs,
        opacity,
        transform: [
          { scale },
          { rotate: rotation.interpolate({ inputRange: [0, 1], outputRange: ['-14deg', '-8deg'] }) },
        ],
      }}>
      <View style={{ borderColor: color, borderWidth: 1, borderRadius: 5, paddingHorizontal: 3, paddingVertical: 1 }}>
        <Txt style={{ color, fontSize: 10, fontWeight: '900', letterSpacing: 1.4 }}>{label.toUpperCase()}</Txt>
      </View>
    </Animated.View>
  );
}
