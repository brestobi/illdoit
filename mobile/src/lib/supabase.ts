import 'react-native-url-polyfill/auto';
import './pkce';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { Platform } from 'react-native';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

if (!url || !key) {
  throw new Error('Set the Supabase URL and public key in mobile/.env.local using .env.example.');
}

// Consult the same project as the Auth client. No user session is required.
export async function authProviders({ signal }: { signal: AbortSignal }) {
  const response = await fetch(url + '/auth/v1/settings', { headers: { apikey: key! }, signal });
  if (!response.ok) throw new Error('Could not load sign-in options.');
  const settings = await response.json();
  return {
    google: settings.external?.google === true,
    phone: settings.external?.phone === true,
    signup: settings.disable_signup !== true,
  };
}

export const supabase = createClient(url, key, {
  auth: {
    ...(Platform.OS !== 'web' && { storage: AsyncStorage }),
    persistSession: true,
    autoRefreshToken: true,
    flowType: 'pkce',
    detectSessionInUrl: false, // The Expo callback route exchanges the code on all platforms.
  },
});
