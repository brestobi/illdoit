import { Art, Reveal } from './Visuals';
import type { scenes } from './artwork';
import { router } from 'expo-router';
import { ArrowLeft, ArrowUpRight, ChevronDown, MapPin, type LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type PressableProps,
  type StyleProp,
  type TextProps,
  type ViewStyle,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { usePreferences } from '@/marketplace/preferences';
import { color, motion, radius, space, type } from '@/theme';

export function Copy({
  variant = 'body',
  muted,
  style,
  ...props
}: TextProps & {
  variant?: keyof typeof type;
  muted?: boolean;
}) {
  return <Text {...props} style={[type[variant], { color: muted ? color.muted : color.ink }, style]} />;
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export function Tap({ style, ...props }: Omit<PressableProps, 'style'> & { style?: StyleProp<ViewStyle> }) {
  const reduced = useReducedMotion();
  const scale = useSharedValue(1);
  const feedback = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <AnimatedPressable
      accessibilityRole="button"
      onPressIn={() => {
        if (!reduced) scale.value = withTiming(0.98, { duration: motion.press });
      }}
      onPressOut={() => {
        if (!reduced) scale.value = withTiming(1, { duration: motion.release });
      }}
      style={[style, props.disabled && !props.accessibilityState?.busy && { opacity: 0.82 }, feedback]}
      {...props}
    />
  );
}

export function Button({
  label,
  onPress,
  icon: Icon = ArrowUpRight,
}: {
  label: string;
  onPress: () => void;
  icon?: LucideIcon;
}) {
  return (
    <Tap style={styles.button} onPress={onPress}>
      <Copy variant="small" style={{ color: color.white, fontFamily: 'Bold', flexShrink: 1 }}>
        {label}
      </Copy>
      <Icon size={17} color={color.white} strokeWidth={2.4} />
    </Tap>
  );
}

export function Page({ children, detail = false }: { children: ReactNode; detail?: boolean }) {
  return (
    <SafeAreaView style={styles.safe} edges={detail ? undefined : ['top', 'left', 'right']}>
      <ScrollView
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={styles.page}
        showsVerticalScrollIndicator={false}
      >
        {detail && (
          <Tap
            accessibilityLabel="Go back"
            style={styles.round}
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
          >
            <ArrowLeft color={color.ink} size={22} />
          </Tap>
        )}
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

export function Location() {
  const { city } = usePreferences();
  return (
    <Tap
      onPress={() => router.push('/location')}
      style={styles.location}
      accessibilityLabel={'Change city, currently ' + city}
    >
      <MapPin size={17} color={color.ink} fill={color.gold} />
      <Copy numberOfLines={1} style={{ maxWidth: 150 }} variant="small">
        {city}
      </Copy>
      <ChevronDown size={15} color={color.ink} />
    </Tap>
  );
}

export function Empty({
  title,
  body,
  icon: Icon,
  art,
  children,
}: {
  title: string;
  body: string;
  icon: LucideIcon;
  art?: keyof typeof scenes;
  children?: ReactNode;
}) {
  return (
    <Reveal style={styles.empty}>
      {art ? (
        <Art name={art} />
      ) : (
        <View style={styles.badge}>
          <Icon color={color.ink} size={30} />
        </View>
      )}
      <Copy variant="heading" style={styles.center}>
        {title}
      </Copy>
      <Copy muted style={[styles.center, { maxWidth: 340, marginBottom: space.sm }]}>
        {body}
      </Copy>
      {children && <View style={{ alignItems: 'center' }}>{children}</View>}
    </Reveal>
  );
}

export const shared = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    alignContent: 'center',
    justifyContent: 'space-between',
    gap: space.sm,
    flexWrap: 'wrap',
  },
  group: { gap: space.md },
  card: { backgroundColor: color.white, borderWidth: 1, borderColor: color.line, borderRadius: radius.card },
});

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: color.paper },
  page: {
    width: '100%',
    maxWidth: 960,
    paddingHorizontal: space.gutter,
    paddingTop: space.lg,
    alignSelf: 'center',
    paddingBottom: 36,
    gap: space.section,
  },
  round: {
    ...shared.card,
    borderRadius: radius.pill,
    height: 44,
    width: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  location: { ...shared.row, gap: space.xs, minHeight: 44, flexWrap: 'nowrap' },
  button: {
    ...shared.row,
    flexWrap: 'nowrap',
    paddingHorizontal: 18,
    minHeight: 46,
    borderRadius: radius.pill,
    backgroundColor: color.ink,
    justifyContent: 'center',
    alignSelf: 'auto',
  },
  empty: { paddingVertical: 22, gap: space.md, alignItems: 'center' },
  center: { textAlign: 'center' },
  badge: {
    width: 66,
    height: 66,
    backgroundColor: color.gold,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
  },
});
