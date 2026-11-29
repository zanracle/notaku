import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import { Animated, Modal, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { radii, space, useTheme } from '@/theme';
import { AppButton, Txt } from '@/ui/components';

/* ------------------------------- public API ------------------------------- */

export type DialogButton = {
  text: string;
  style?: 'default' | 'cancel' | 'destructive';
  onPress?: () => void;
};

type DialogRequest = {
  title: string;
  message?: string;
  buttons: DialogButton[];
  onDismiss?: () => void;
};

let showHandler: ((request: DialogRequest) => void) | null = null;
let toastHandler: ((message: string, tone: ToastTone) => void) | null = null;

export type ToastTone = 'default' | 'success' | 'danger';

/** Pengganti Alert.alert dengan tampilan milik aplikasi. */
export function showAlert(
  title: string,
  message?: string,
  buttons?: DialogButton[],
  options?: { onDismiss?: () => void },
): void {
  const list = buttons && buttons.length > 0 ? buttons : [{ text: 'Oke' }];
  if (!showHandler) return;
  showHandler({ title, message, buttons: list, onDismiss: options?.onDismiss });
}

export function showToast(message: string, tone: ToastTone = 'default'): void {
  toastHandler?.(message, tone);
}

/* --------------------------------- host ----------------------------------- */

export function DialogHost() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [request, setRequest] = useState<DialogRequest | null>(null);
  const [toasts, setToasts] = useState<{ id: number; message: string; tone: ToastTone }[]>([]);
  const nextId = useRef(1);

  useEffect(() => {
    showHandler = (next) => setRequest(next);
    toastHandler = (message, tone) => {
      const id = nextId.current++;
      setToasts((prev) => [...prev.slice(-2), { id, message, tone }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, 2600);
    };
    return () => {
      showHandler = null;
      toastHandler = null;
    };
  }, []);

  const close = (button?: DialogButton) => {
    const current = request;
    setRequest(null);
    setTimeout(() => {
      if (button) button.onPress?.();
      else current?.onDismiss?.();
    }, 0);
  };

  const destructive = request?.buttons.some((button) => button.style === 'destructive');

  return (
    <>
      <Modal visible={request !== null} transparent animationType="fade" onRequestClose={() => close()}>
        <View
          style={{
            flex: 1,
            backgroundColor: theme.overlay,
            alignItems: 'center',
            justifyContent: 'center',
            padding: space.xl,
          }}>
          <View
            style={{
              width: '100%',
              maxWidth: 360,
              backgroundColor: theme.card,
              borderRadius: radii.xxl,
              padding: space.xl,
              gap: space.sm,
              borderWidth: 1,
              borderColor: theme.border,
            }}>
            <View style={{ alignItems: 'center', gap: 6, marginBottom: 4 }}>
              <View
                style={{
                  width: 46,
                  height: 46,
                  borderRadius: 16,
                  backgroundColor: destructive ? theme.dangerSoft : theme.mint,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}>
                <Ionicons
                  name={destructive ? 'alert-circle-outline' : 'information-circle-outline'}
                  size={22}
                  color={destructive ? theme.danger : theme.primary}
                />
              </View>
              <Txt variant="section" style={{ textAlign: 'center' }}>
                {request?.title}
              </Txt>
              {request?.message ? (
                <Txt variant="small" color={theme.textMuted} style={{ textAlign: 'center' }}>
                  {request.message}
                </Txt>
              ) : null}
            </View>

            <View style={{ gap: space.sm, marginTop: space.sm }}>
              {request?.buttons.map((button, index) => {
                const isCancel = button.style === 'cancel';
                const isDanger = button.style === 'destructive';
                return (
                  <AppButton
                    key={`${button.text}-${index}`}
                    title={button.text}
                    variant={isCancel || isDanger ? 'secondary' : 'primary'}
                    onPress={() => close(button)}
                    style={
                      isDanger
                        ? { borderColor: theme.dangerSoft, backgroundColor: theme.dangerSoft }
                        : isCancel
                          ? undefined
                          : undefined
                    }
                  />
                );
              })}
            </View>
          </View>
        </View>
      </Modal>

      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          top: insets.top + 8,
          left: space.xl,
          right: space.xl,
          gap: space.sm,
        }}>
        {toasts.map((toast) => (
          <ToastCard key={toast.id} message={toast.message} tone={toast.tone} />
        ))}
      </View>
    </>
  );
}

function ToastCard({ message, tone }: { message: string; tone: ToastTone }) {
  const theme = useTheme();
  const opacity = useRef(new Animated.Value(0)).current;
  const translate = useRef(new Animated.Value(-8)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, { toValue: 1, duration: 180, useNativeDriver: true }),
      Animated.spring(translate, { toValue: 0, damping: 18, stiffness: 220, useNativeDriver: true }),
    ]).start();
  }, [opacity, translate]);

  const palette =
    tone === 'success'
      ? { bg: theme.mint, fg: theme.primary, icon: 'checkmark-circle' as const }
      : tone === 'danger'
        ? { bg: theme.dangerSoft, fg: theme.danger, icon: 'alert-circle' as const }
        : { bg: theme.card, fg: theme.text, icon: 'sparkles' as const };

  return (
    <Animated.View
      style={{
        opacity,
        transform: [{ translateY: translate }],
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        backgroundColor: palette.bg,
        borderWidth: 1,
        borderColor: tone === 'default' ? theme.border : palette.bg,
        borderRadius: radii.lg,
        paddingHorizontal: space.md,
        paddingVertical: 10,
      }}>
      <Ionicons name={palette.icon} size={17} color={palette.fg} />
      <Txt variant="small" color={palette.fg} style={{ flex: 1, fontWeight: '600' }}>
        {message}
      </Txt>
    </Animated.View>
  );
}

/* ------------------------------- custom toggle ----------------------------- */

export function Toggle({
  value,
  onChange,
  label,
}: {
  value: boolean;
  onChange: (next: boolean) => void;
  label?: string;
}) {
  const theme = useTheme();
  const anim = useRef(new Animated.Value(value ? 1 : 0)).current;

  useEffect(() => {
    Animated.spring(anim, { toValue: value ? 1 : 0, damping: 18, stiffness: 240, useNativeDriver: false }).start();
  }, [value, anim]);

  const track = anim.interpolate({ inputRange: [0, 1], outputRange: [theme.cardAlt, theme.primary] });
  const knob = anim.interpolate({ inputRange: [0, 1], outputRange: [2, 24] });
  const border = anim.interpolate({ inputRange: [0, 1], outputRange: [theme.border, theme.primary] });

  return (
    <Pressable
      onPress={() => onChange(!value)}
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      accessibilityLabel={label}
      hitSlop={8}>
      <Animated.View
        style={{
          width: 50,
          height: 30,
          borderRadius: 15,
          backgroundColor: track,
          borderWidth: 1,
          borderColor: border,
          justifyContent: 'center',
          paddingHorizontal: 0,
        }}>
        <Animated.View
          style={{
            width: 24,
            height: 24,
            borderRadius: 12,
            backgroundColor: '#FFFFFF',
            marginLeft: knob,
            shadowColor: '#000',
            shadowOpacity: 0.15,
            shadowRadius: 3,
            shadowOffset: { width: 0, height: 1 },
          }}
        />
      </Animated.View>
    </Pressable>
  );
}
