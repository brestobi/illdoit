import { useEffect, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  cancelAnimation,
  FadeInUp,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { SvgXml } from 'react-native-svg';
import { color, radius, space } from '@/theme';
import { scenes, symbols } from './artwork';

export function Reveal({
  children,
  index = 0,
  style,
}: {
  children: ReactNode;
  index?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const reduced = useReducedMotion();
  return (
    <Animated.View
      style={style}
      entering={
        reduced || index > 5
          ? undefined
          : FadeInUp.withInitialValues({ transform: [{ translateY: 6 }] })
              .duration(200)
              .delay(index * 35)
      }
    >
      {children}
    </Animated.View>
  );
}

export function Pop({ children, active = true }: { children: ReactNode; active?: boolean }) {
  const reduced = useReducedMotion();
  const scale = useSharedValue(1);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  useEffect(() => {
    if (active && !reduced)
      scale.value = withSequence(withTiming(1.12, { duration: 95 }), withTiming(1, { duration: 140 }));
    return () => {
      cancelAnimation(scale);
      scale.value = 1;
    };
  }, [active, reduced, scale]);
  return <Animated.View style={style}>{children}</Animated.View>;
}

export function Art({ name, width = 144 }: { name: keyof typeof scenes; width?: number }) {
  return (
    <View accessible={false} pointerEvents="none" style={{ alignSelf: 'center' }}>
      <Pop active={name === 'complete' || name === 'verified'}>
        <SvgXml xml={scenes[name]} width={width} height={width * 0.675} />
      </Pop>
    </View>
  );
}

export function SymbolArt({ name, size = 48 }: { name: keyof typeof symbols; size?: number }) {
  return <SvgXml xml={symbols[name]} width={size} height={size} />;
}

export function LoadingCards({ label = 'Loading' }: { label?: string }) {
  const reduced = useReducedMotion();
  const opacity = useSharedValue(1);
  const style = useAnimatedStyle(() => ({ opacity: opacity.value }));
  useEffect(() => {
    if (!reduced) opacity.value = withRepeat(withTiming(0.4, { duration: 750 }), -1, true);
    return () => cancelAnimation(opacity);
  }, [reduced, opacity]);
  return (
    <Animated.View
      accessible
      accessibilityLabel={label}
      accessibilityState={{ busy: true }}
      style={[style, { gap: space.md }]}
    >
      {[0, 1].map((i) => (
        <View key={i} style={styles.row}>
          <View style={styles.picture} />
          <View style={{ flex: 1, gap: 12 }}>
            <View style={[styles.bar, { width: i ? '80%' : '60%' }]} />
            <View style={[styles.bar, { width: '44%' }]} />
          </View>
        </View>
      ))}
    </Animated.View>
  );
}

export function Progress({ value, label }: { value: number; label: string }) {
  const reduced = useReducedMotion();
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.value = withTiming(value, { duration: reduced ? 0 : 180 });
  }, [progress, value, reduced]);
  const style = useAnimatedStyle(() => ({ width: `${progress.value * 100}%` as const }));
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(value * 100) }}
      style={{ height: 6, overflow: 'hidden', borderRadius: 8, backgroundColor: color.line }}
    >
      <Animated.View style={[{ height: 6, borderRadius: 8, backgroundColor: color.green }, style]} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: space.lg,
    gap: space.lg,
    borderRadius: radius.card,
    backgroundColor: color.white,
  },
  picture: { width: 56, height: 56, borderRadius: 16, backgroundColor: color.line },
  bar: { height: 12, borderRadius: 10, backgroundColor: color.line },
});
