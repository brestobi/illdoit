import { supabase } from '@/lib/supabase';
import { callbackUrl } from './links';

export const googleAvailable = true;

export async function googleSignIn() {
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: callbackUrl() },
  });
  if (error) throw error;
}

export async function clearGoogleSession() {
  // Only Android has a Credential Manager session.
}
