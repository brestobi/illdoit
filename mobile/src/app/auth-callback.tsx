import { router, useLocalSearchParams } from 'expo-router';
import { MailWarning } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { ActivityIndicator } from 'react-native';
import { checkPassword, Field, Form, passwordHint, Submit, useAction } from '@/auth/forms';
import { finishSignIn } from '@/auth/links';
import { Button, Empty, Page } from '@/components/ui';
import { supabase } from '@/lib/supabase';
import { color } from '@/theme';

export default function AuthCallback() {
  const { code, sb_flow_id } = useLocalSearchParams<{ code?: string; sb_flow_id?: string }>();
  const [state, setState] = useState<'pending' | 'failed' | 'recovery'>('pending');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const action = useAction();

  useEffect(() => {
    let active = true;
    if (!code || typeof code !== 'string') {
      setState('failed');
      return;
    }
    finishSignIn(code, sb_flow_id).then(recovery => {
      if (!active) return;
      if (recovery) setState('recovery');
      else router.replace('/');
    }).catch(() => { if (active) setState('failed'); });
    return () => { active = false; };
  }, [code, sb_flow_id]);

  async function update() {
    checkPassword(password, confirm);
    const { error } = await supabase.auth.updateUser({ password });
    if (error) throw error;
    router.replace('/profile');
  }

  return (
    <Page>
      {state === 'pending' && <ActivityIndicator accessibilityLabel="Signing in" color={color.ink} />}
      {state === 'failed' && (
        <Empty icon={MailWarning} title="That link didn’t work"
          body="Open the latest link on the device and browser where you requested it, or sign in again.">
          <Button label="Return to sign in" onPress={() => router.replace('/sign-in')} />
        </Empty>
      )}
      {state === 'recovery' && (
        <Form title="Choose a new password" subtitle={passwordHint}>
          <Field label="New password" secret autoComplete="new-password" value={password} onChangeText={setPassword} />
          <Field label="Confirm password" secret autoComplete="new-password" value={confirm} onChangeText={setConfirm} />
          <Submit label="Save password" busy={action.busy} error={action.error} onPress={() => action.run(update)} />
        </Form>
      )}
    </Page>
  );
}
