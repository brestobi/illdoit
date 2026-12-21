import { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { color, radius, space } from '@/theme';

function Block({ width, height, round = radius.small }: { width: number | `${number}%`; height: number; round?: number }) {
  return <View style={[styles.block, { width, height, borderRadius: round }]} />;
}

export function LoadingSkeleton() {
  const opacity = useRef(new Animated.Value(0.55)).current;
  useEffect(() => {
    const pulse = Animated.loop(Animated.sequence([
      Animated.timing(opacity, { toValue: 1, duration: 750, useNativeDriver: true }),
      Animated.timing(opacity, { toValue: 0.55, duration: 750, useNativeDriver: true }),
    ]));
    pulse.start();
    return () => pulse.stop();
  }, [opacity]);

  return (
    <Animated.View accessibilityRole="progressbar" accessibilityLabel="Loading IllDOIT" style={[styles.page, { opacity }]}>
      <View style={styles.top}>
        <View style={styles.brand}><Block width={42} height={42} round={14} /><Block width={92} height={19} /></View>
        <Block width={92} height={36} round={18} />
      </View>
      <Block width="100%" height={48} round={16} />
      <View style={styles.section}>
        <Block width={110} height={18} />
        <View style={styles.row}><Block width={95} height={36} round={18} /><Block width={110} height={36} round={18} /><Block width={86} height={36} round={18} /></View>
      </View>
      <View style={styles.section}>
        <Block width={126} height={20} />
        {[0, 1, 2].map((item) => (
          <View key={item} style={styles.card}>
            <View style={styles.row}><Block width={46} height={46} round={14} /><View style={{ flex: 1, gap: 9 }}><Block width="58%" height={14} /><Block width="36%" height={12} /></View></View>
            <Block width="84%" height={19} />
            <View style={styles.row}><Block width={80} height={14} /><Block width={70} height={14} /></View>
          </View>
        ))}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.paper, paddingHorizontal: space.lg, paddingTop: space.section, gap: space.lg },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brand: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  section: { gap: space.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  card: { gap: space.md, padding: space.lg, borderRadius: radius.card, backgroundColor: color.white, borderWidth: 1, borderColor: color.line },
  block: { backgroundColor: color.line },
});
