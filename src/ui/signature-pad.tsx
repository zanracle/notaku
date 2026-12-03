import { useEffect, useMemo, useRef, useState } from 'react';
import { PanResponder, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { radii, useTheme } from '@/theme';

const VIEW_WIDTH = 320;
const VIEW_HEIGHT = 160;
const MAX_STROKES = 12;
const MAX_PATH_LENGTH = 20_000;

export function SignaturePad({
  value,
  onChange,
}: {
  value: string[];
  onChange: (paths: string[]) => void;
}) {
  const theme = useTheme();
  const [paths, setPaths] = useState(value);
  const width = useRef(VIEW_WIDTH);
  const pathsRef = useRef(value);
  const strokeRef = useRef('');
  const onChangeRef = useRef(onChange);

  useEffect(() => {
    pathsRef.current = value;
    setPaths(value);
  }, [value]);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  const point = (locationX: number, locationY: number) => {
    const x = Math.max(0, Math.min(VIEW_WIDTH, (locationX / width.current) * VIEW_WIDTH));
    const y = Math.max(0, Math.min(VIEW_HEIGHT, locationY));
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  };

  const responder = useMemo(
    () => PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (event) => {
        strokeRef.current = '';
        if (pathsRef.current.length >= MAX_STROKES) return;
        strokeRef.current = `M${point(event.nativeEvent.locationX, event.nativeEvent.locationY)}`;
        const next = [...pathsRef.current, strokeRef.current];
        pathsRef.current = next;
        setPaths(next);
      },
      onPanResponderMove: (event) => {
        if (!strokeRef.current || strokeRef.current.length >= MAX_PATH_LENGTH) return;
        strokeRef.current += ` L${point(event.nativeEvent.locationX, event.nativeEvent.locationY)}`;
        const next = [...pathsRef.current.slice(0, -1), strokeRef.current];
        pathsRef.current = next;
        setPaths(next);
      },
      onPanResponderRelease: () => {
        strokeRef.current = '';
        onChangeRef.current(pathsRef.current);
      },
      onPanResponderTerminate: () => {
        strokeRef.current = '';
        onChangeRef.current(pathsRef.current);
      },
    }),
    [],
  );

  const onLayout = (event: LayoutChangeEvent) => {
    width.current = Math.max(1, event.nativeEvent.layout.width);
  };

  return (
    <View
      onLayout={onLayout}
      {...responder.panHandlers}
      accessibilityRole="image"
      accessibilityLabel="Area gambar tanda tangan. Geser jari untuk menulis."
      style={{
        height: VIEW_HEIGHT,
        borderRadius: radii.lg,
        backgroundColor: theme.card,
        borderWidth: 1,
        borderColor: theme.border,
        overflow: 'hidden',
      }}>
      <Svg width="100%" height={VIEW_HEIGHT} viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}>
        <Path d="M16 130 L304 130" stroke={theme.border} strokeWidth={1} strokeDasharray="4 5" />
        {paths.map((path, index) => (
          <Path
            key={`${index}-${path.length}`}
            d={path}
            stroke={theme.text}
            strokeWidth={3}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        ))}
      </Svg>
    </View>
  );
}
