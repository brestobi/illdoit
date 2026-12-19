import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';
import { supabase } from '@/lib/supabase';

export const callbackUrl = () => Linking.createURL('auth-callback');

export async function googleSignIn() {
  const redirectTo = callbackUrl();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo, skipBrowserRedirect: Platform.OS !== 'web' },
  });
  if (error) throw error;
  if (Platform.OS === 'web') return;

  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (result.type !== 'success') return;
  const params = new URL(result.url).searchParams;
  const code = params.get('code');
  if (!code) throw new Error('Google sign-in was cancelled or expired.');
  router.replace({
    pathname: '/auth-callback',
    params: { code, sb_flow_id: params.get('sb_flow_id') ?? '' },
  });
}

// Android can deliver the same callback to the router and the browser session.
let exchange: { code: string; result: Promise<boolean> } | undefined;

export function finishSignIn(code: string, flowId?: string) {
  if (exchange?.code === code) return exchange.result;
  const result = supabase.auth.exchangeCodeForSession(code, flowId ? { flowId } : undefined)
    .then(({ error, data }) => {
      if (error) throw error;
      return 'redirectType' in data && data.redirectType === 'recovery';
    });
  exchange = { code, result };
  return result;
}
