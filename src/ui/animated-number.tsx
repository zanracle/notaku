import { useEffect, useRef, useState } from 'react';
import { Animated } from 'react-native';

import { formatRupiah } from '@/lib/money';
import { Txt } from '@/ui/components';

/** Angka uang yang berputar halus saat nilainya berubah. */
export function AnimatedMoney({
  value,
  style,
  color,
}: {
  value: number;
  style?: object;
  color?: string;
}) {
  const anim = useRef(new Animated.Value(value)).current;
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    const id = anim.addListener(({ value: next }) => setDisplay(next));
    Animated.timing(anim, {
      toValue: value,
      duration: 520,
      useNativeDriver: false,
    }).start();
    return () => anim.removeListener(id);
  }, [value, anim]);

  return (
    <Txt style={style} color={color}>
      {formatRupiah(Math.round(display))}
    </Txt>
  );
}
