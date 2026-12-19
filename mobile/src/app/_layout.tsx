import { QueryClient, QueryClientProvider, focusManager } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { supabase } from '@/lib/supabase';
import { SessionProvider } from '@/auth/account';
import { InboxEvents } from '@/inbox/InboxEvents';
import { PreferencesProvider } from '@/marketplace/preferences';
import { color, fonts } from '@/theme';

const queryClient = new QueryClient();

export default function RootLayout() {
  const [loaded, error] = useFonts(fonts);
  useEffect(() => {
    if (Platform.OS === 'web') return;

    function onStateChange(state: string) {
      const active = state === 'active';
      focusManager.setFocused(active);
      if (active) {
        void supabase.auth.startAutoRefresh();
      } else {
        void supabase.auth.stopAutoRefresh();
      }
    }

    onStateChange(AppState.currentState ?? 'active');
    const subscription = AppState.addEventListener('change', onStateChange);
    return () => {
      subscription.remove();
      void supabase.auth.stopAutoRefresh();
    };
  }, []);

  if (!loaded && !error) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <QueryClientProvider client={queryClient}>
        <StatusBar style="dark" />
        <SessionProvider>
          <PreferencesProvider>
            <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.paper } }}>
              <Stack.Screen name="(tabs)" />
              <Stack.Screen name="location" options={{ presentation: 'modal' }} />
            </Stack>
            <InboxEvents />
          </PreferencesProvider>
        </SessionProvider>
      </QueryClientProvider>
    </GestureHandlerRootView>
  );
}
