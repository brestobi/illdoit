import { ArrowRight, Eye, EyeOff, LogOut } from 'lucide-react-native';
import { useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Reveal } from '@/components/Visuals';
import { Copy, shared, Tap } from '@/components/ui';
import { color, motion, radius, space, type } from '@/theme';
import { signOut } from './account';

export function useAction() {
  const running = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function run(action: () => Promise<void>) {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong. Please try again.');
    } finally {
      running.current = false;
      setBusy(false);
    }
  }
  return { busy, error, run, clear: () => setError('') };
}

export function Form({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  return (
    <Animated.View entering={FadeInDown.duration(motion.enter)} style={styles.form}>
      <View style={shared.group}>
        <Copy variant="title" accessibilityRole="header">{title}</Copy>
        {subtitle && <Copy muted>{subtitle}</Copy>}
      </View>
      {children}
    </Animated.View>
  );
}

export function Field({ label, secret, ...props }: TextInputProps & { label: string; secret?: boolean }) {
  const [visible, setVisible] = useState(false);
  const [focused, setFocused] = useState(false);
  const Icon = visible ? EyeOff : Eye;
  return (
    <View style={{ gap: space.sm }}>
      <Copy variant="small" style={{ fontFamily: 'Bold' }}>{label}</Copy>
      <View style={[styles.inputRow, focused && { borderColor: color.ink }]}>
        <TextInput autoCapitalize="none" autoCorrect={false} accessibilityLabel={label}
          onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
          secureTextEntry={secret && !visible} placeholderTextColor={color.muted}
          style={[styles.input, props.multiline && { minHeight: 100, textAlignVertical: 'top' }]}
          {...props} />
        {secret && (
          <Tap accessibilityLabel={visible ? 'Hide password' : 'Show password'}
            hitSlop={10} onPress={() => setVisible(!visible)}>
            <Icon size={20} color={color.muted} />
          </Tap>
        )}
      </View>
    </View>
  );
}

export const passwordHint = 'Use at least 8 characters, including an uppercase letter, a lowercase letter and a number.';

export function checkPassword(password: string, confirmation: string) {
  if (password.length < 8 || !/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/\d/.test(password)) {
    throw new Error(passwordHint);
  }
  if (password !== confirmation) throw new Error('The passwords do not match.');
}

export function Submit({ label, busy, onPress, error }: {
  label: string; busy: boolean; onPress: () => void; error: string;
}) {
  return (
    <View style={shared.group}>
      {!!error && <Reveal key={error} style={{backgroundColor:'#FFEAE4',padding:space.md,borderRadius:radius.small}}><Copy accessibilityRole="alert" variant="small" style={{ color: '#8E281C' }}>{error}</Copy></Reveal>}
      <Tap style={styles.submit} onPress={onPress} disabled={busy} accessibilityState={{ busy, disabled: busy }}>
        <Copy variant="label">{label}</Copy>
        {busy ? <ActivityIndicator color={color.ink} /> : <ArrowRight color={color.ink} size={20} />}
      </Tap>
    </View>
  );
}

export function SignOut() {
  const action = useAction();
  return (
    <View>
      <Tap onPress={() => action.run(signOut)} disabled={action.busy} style={styles.logout}>
        <LogOut color={color.ink} size={18} />
        <Copy variant="label">{action.busy ? 'Signing out…' : 'Sign out'}</Copy>
      </Tap>
      {!!action.error && <Copy accessibilityRole="alert">{action.error}</Copy>}
    </View>
  );
}

const styles = StyleSheet.create({
  form: { width: '100%', maxWidth: 480, alignSelf: 'center', gap: space.gutter },
  inputRow: {
    ...shared.card, ...shared.row, flexWrap: 'nowrap', paddingHorizontal: space.lg,
    borderRadius: radius.small,
  },
  input: { ...type.body, flex: 1, minWidth: 0, color: color.ink, minHeight: 52, paddingVertical: 12 },
  submit: {
    ...shared.row, backgroundColor: color.gold, justifyContent: 'center',
    paddingHorizontal: space.lg, borderRadius: radius.pill, minHeight: 54,
  },
  logout: { ...shared.row, justifyContent: 'flex-start', minHeight: 46 },
});
