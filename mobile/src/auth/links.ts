import * as Linking from 'expo-linking';
import { supabase } from '@/lib/supabase';

export const callbackUrl = () => Linking.createURL('auth-callback');

// A deep link can reach the callback route more than once.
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
