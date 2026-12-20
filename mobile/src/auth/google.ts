import { requireOptionalNativeModule } from 'expo';
import * as Crypto from 'expo-crypto';
import { Platform } from 'react-native';
import { supabase } from '@/lib/supabase';

type GoogleModule = {
  getIdToken(webClientId: string, hashedNonce: string): Promise<string | null>;
  clearSession(): Promise<void>;
};

const google = Platform.OS === 'android' ? requireOptionalNativeModule<GoogleModule>('IllDoItGoogle') : null;
const clientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID?.trim();
export const googleAvailable = !!google && !!clientId?.endsWith('.apps.googleusercontent.com');

export async function googleSignIn() {
  if (!google || !clientId || !googleAvailable) {
    throw new Error('Google sign-in is unavailable in this build. Use email to continue.');
  }

  // Google includes the hash in the ID token. Supabase verifies it against the original nonce.
  const bytes = await Crypto.getRandomBytesAsync(32);
  const nonce = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
  const hash = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, nonce);
  let token: string | null;
  try {
    token = await google.getIdToken(clientId, hash);
  } catch (error) {
    if ((error as { code?: string })?.code === 'ERR_GOOGLE_ACCOUNT') {
      throw new Error('Add a Google account in Android settings or sign in with email.');
    }
    throw new Error('Google sign-in couldn’t start. Check Google Play services or sign in with email.');
  }
  if (!token) return; // The account picker was dismissed.
  const { error } = await supabase.auth.signInWithIdToken({ provider: 'google', token, nonce });
  if (error) throw new Error('Couldn’t verify your Google account. Try again or sign in with email.');
}

export async function clearGoogleSession() {
  // A device service error must not turn a completed Supabase sign-out into a failure.
  await google?.clearSession().catch(() => {});
}
