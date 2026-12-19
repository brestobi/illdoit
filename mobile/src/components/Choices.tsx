import { StyleSheet, View } from 'react-native';
import { Copy, Tap } from './ui';
import { color, radius, space } from '@/theme';

export function Choices<T extends string>({ options, value, select }: {
  options: readonly T[]; value: T; select: (choice: T) => void;
}) {
  return (
    <View style={styles.list}>
      {options.map(option => (
        <Tap key={option} onPress={() => select(option)} accessibilityState={{ selected: option === value }}
          style={[styles.choice, option === value && styles.active]}>
          <Copy variant="small" style={option === value && styles.selectedText}>{option}</Copy>
        </Tap>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' },
  choice: {
    minHeight: 44, justifyContent: 'center', paddingHorizontal: space.lg, backgroundColor: color.white,
    borderColor: color.line, borderWidth: 1, borderRadius: radius.pill,
  },
  active: { backgroundColor: color.ink, borderColor: color.ink },
  selectedText: { color: color.white, fontFamily: 'Bold' },
});
