import { useQuery, useQueryClient } from '@tanstack/react-query';
import Constants from 'expo-constants';
import { randomUUID } from 'expo-crypto';
import * as Biometrics from 'expo-local-authentication';
import { useIsFocused } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { Fingerprint } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, AppState, Platform, Switch, View } from 'react-native';
import { Art } from '@/components/Visuals';
import { Field, Form, Submit, useAction } from '@/auth/forms';
import { Button, Copy, shared, Tap } from '@/components/ui';
import { supabase } from '@/lib/supabase';

type Grant = { ticket: string; lock: () => void };
type Access = { setup?: boolean; bio?: boolean; until?: string; remaining?: number; ticket?: string; expired?: boolean };

async function access(action: string, secret?: string, enroll?: string) {
  const { data, error } = await supabase.rpc('wallet_access', {
    p_action: action, p_secret: secret ?? null, p_enroll: enroll ?? null,
  });
  if (error) throw new Error(action === 'reset' ? 'Password verification expired. Sign in again.' : 'Wallet unavailable. Please try again.');
  return data as Access;
}

const native = Platform.OS !== 'web' && Constants.executionEnvironment !== 'storeClient';
const options = {
  requireAuthentication: true, authenticationPrompt: 'Unlock your I’ll Do It wallet',
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};

export function WalletGate({ user, email, children }: {
  user: string; email?: string; children: (grant: Grant) => ReactNode;
}) {
  const cache = useQueryClient();
  const [ticket, setTicket] = useState('');
  const current = useRef('');
  const visible = useRef(false);
  const focused = useIsFocused();
  const lock = useCallback(() => {
    const active = current.current;
    if (!active) return;
    current.current = '';
    setTicket('');
    cache.removeQueries({ queryKey: ['wallet', user] });
    void access('lock', active).catch(() => undefined);
  }, [cache, user]);

  useEffect(() => {
    visible.current = focused;
    if (!focused) lock();
    const listener = AppState.addEventListener('change', state => {
      visible.current = focused && state !== 'background';
      if (state === 'background') lock();
    });
    return () => { visible.current = false; listener.remove(); };
  }, [focused, lock]);
  useEffect(() => () => lock(), [lock]);
  useEffect(() => {
    if (!ticket) return;
    const timer = setTimeout(lock, 295000);
    return () => clearTimeout(timer);
  }, [ticket, lock]);

  if (!focused) return null;
  return ticket ? children({ ticket, lock }) : <Unlock user={user} email={email} grant={value => {
    if (!visible.current || AppState.currentState === 'background') {
      void access('lock', value).catch(() => undefined);
      return;
    }
    current.current = value;
    setTicket(value);
  }} />;
}

function Unlock({ user, email, grant }: { user: string; email?: string; grant: (value: string) => void }) {
  const status = useQuery({
    queryKey: ['wallet-status', user], queryFn: () => access('status'), retry: 1, gcTime: 0,
  });
  const key = 'wallet.' + user;
  const action = useAction();
  const [pin, setPin] = useState('');
  const [repeat, setRepeat] = useState('');
  const [password, setPassword] = useState('');
  const [reset, setReset] = useState(false);
  const [capable, setCapable] = useState(false);
  const [enroll, setEnroll] = useState(false);
  const [now, setNow] = useState(Date.now());
  const create = reset || status.data?.setup;
  const remaining = Date.parse(status.data?.until ?? '') - now;
  const locked = remaining > 0 && !reset;

  useEffect(() => {
    if (native) void Biometrics.isEnrolledAsync().then(setCapable).catch(() => setCapable(false));
  }, []);
  useEffect(() => {
    if (!locked) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [locked]);

  async function unlock(bio = false) {
    if (!bio && !/^\d{4}$/.test(pin)) throw new Error('Enter a four-digit PIN.');
    if (create && pin !== repeat) throw new Error('The PINs don’t match.');
    if (reset && email) {
      const result = await supabase.auth.signInWithPassword({ email, password });
      setPassword('');
      if (result.error || result.data.user?.id !== user) throw new Error('Check your account password.');
    }
    const device = bio ? await SecureStore.getItemAsync(key, options).catch(() => null) : null;
    if (bio && !device) throw new Error('Biometric unlock unavailable. Enter your PIN.');
    const enrollment = !bio && enroll ? randomUUID() : undefined;
    const method = bio ? 'biometric' : reset ? 'reset' : create ? 'setup' : 'unlock';
    const result = await access(method, device ?? pin, enrollment);
    setPin('');
    setRepeat('');
    if (!result.ticket) {
      await status.refetch();
      if (result.expired) throw new Error('Enter your PIN to enable biometrics again.');
      if (result.until) throw new Error('Too many attempts. Your wallet is locked.');
      throw new Error('Incorrect PIN. Attempts left: ' + result.remaining);
    }
    if (enrollment) {
      try {
        await SecureStore.setItemAsync(key, enrollment, options);
      } catch {
        await access('disable');
        await access('lock', result.ticket);
        setEnroll(false);
        setReset(false);
        await status.refetch();
        throw new Error('Couldn’t enable biometrics. Unlock with your PIN.');
      }
    }
    grant(result.ticket);
  }

  if (status.isPending) return <ActivityIndicator />;
  if (!status.data) return <Button label="Retry wallet connection" onPress={() => void status.refetch()} />;
  return (
    <Form title={reset ? 'Reset PIN' : create ? 'Create a wallet PIN' : 'Unlock your wallet'}
      subtitle={create ? 'Choose four digits to protect your wallet.' : 'Enter your four-digit wallet PIN.'}>
      <Art name="access" width={134}/>
      {locked ? <Copy>Try again in {Math.ceil(remaining / 60000)} min.</Copy> : (
        <>
          {reset && <Field label="Account password" secret value={password} onChangeText={setPassword} autoComplete="current-password" />}
          <Field label={create ? 'New PIN' : 'Wallet PIN'} secret keyboardType="number-pad" maxLength={4}
            autoComplete="off" value={pin} onChangeText={setPin} />
          {create && <Field label="Confirm PIN" secret keyboardType="number-pad" maxLength={4}
            autoComplete="off" value={repeat} onChangeText={setRepeat} />}
          {capable && (!status.data.bio || reset) && (
            <View style={shared.row}>
              <Copy variant="label">Enable biometric unlock</Copy>
              <Switch value={enroll} onValueChange={setEnroll} accessibilityLabel="Enable biometric unlock" />
            </View>
          )}
          <Submit label={create ? 'Save PIN and unlock' : 'Unlock'} busy={action.busy}
            error={action.error} onPress={() => action.run(() => unlock())} />
          {native && status.data.bio && !reset && (
            <>
              <Button label="Use biometrics" icon={Fingerprint} onPress={() => action.run(() => unlock(true))} />
              <Tap disabled={action.busy} onPress={() => action.run(async () => {
                await access('disable');
                await SecureStore.deleteItemAsync(key, options);
                await status.refetch();
              })}><Copy variant="small">Disable biometric unlock</Copy></Tap>
            </>
          )}
        </>
      )}
      {!!email && !status.data.setup && <Tap disabled={action.busy} onPress={() => {
        setReset(!reset); setPassword(''); setPin(''); setRepeat(''); action.clear();
      }}><Copy variant="label">{reset ? 'Back to unlock' : 'Forgot your PIN?'}</Copy></Tap>}
    </Form>
  );
}
