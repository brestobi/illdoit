import { useQuery, useQueryClient } from '@tanstack/react-query';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { Platform, Switch, View } from 'react-native';
import { useAction } from '@/auth/forms';
import { Copy, shared } from '@/components/ui';
import { supabase } from '@/lib/supabase';
import { color } from '@/theme';
import { markRead, openNotice } from './alerts';
import { useInboxSync, useInboxUser } from './data';

const projectId = Constants.easConfig?.projectId ?? Constants.expoConfig?.extra?.eas?.projectId;
const supported = Platform.OS !== 'web' && Constants.executionEnvironment !== 'storeClient' && !!projectId;

export function InboxEvents() {
  const id = useInboxUser();
  const cache = useQueryClient();
  useInboxSync(id);
  useEffect(() => {
    if (!id || !supported) return;
    let cancelled = false;
    let subscription: { remove: () => void } | undefined;
    let handled: string | undefined;
    void import('expo-notifications').then(push => {
      if (cancelled) return;
      async function tapped(response: import('expo-notifications').NotificationResponse) {
        const noticeId = response.notification.request.content.data?.notice_id;
        if (typeof noticeId !== 'string' || handled === noticeId) return;
        handled = noticeId;
        push.clearLastNotificationResponse();
        const { data } = await supabase.from('notifications').select('type,data')
          .eq('user_id', id!).eq('id', noticeId).maybeSingle();
        if (cancelled) return;
        if (!data || !openNotice(data)) router.push('/notifications');
        if (data) await markRead(id!, noticeId).catch(() => undefined);
        void cache.invalidateQueries({ queryKey: ['inbox', id] });
      }
      subscription = push.addNotificationResponseReceivedListener(tapped);
      const last = push.getLastNotificationResponse();
      if (last) void tapped(last);
    });
    return () => { cancelled = true; subscription?.remove(); };
  }, [id, cache]);
  return null;
}

export function PushControl({ user }: { user: string }) {
  const action = useAction();
  const cache = useQueryClient();
  const queryKey = ['push', user];
  const status = useQuery({
    queryKey, enabled: supported, retry: 1,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('job_push_enabled');
      if (error) throw error;
      return data === true;
    },
  });

  if (!supported) return null;
  async function toggle(enabled: boolean) {
    let token: string | null = null;
    if (enabled) {
      const push = await import('expo-notifications');
      if (Platform.OS === 'android') {
        await push.setNotificationChannelAsync('jobs', {
          name: 'Job updates', importance: push.AndroidImportance.HIGH,
        });
      }
      const permission = await push.requestPermissionsAsync();
      if (!permission.granted) throw new Error('Allow notifications in your device settings to turn on alerts.');
      token = (await push.getExpoPushTokenAsync({ projectId })).data;
    }
    const { error } = await supabase.rpc('set_job_push', { p_token: token });
    if (error) throw new Error('Couldn’t save your notification preference.');
    cache.setQueryData(queryKey, enabled);
  }

  return (
    <View style={shared.group}>
      <View style={shared.row}>
        <Copy variant="label">Alerts on this device</Copy>
        <Switch accessibilityLabel="Alerts on this device" value={status.data === true}
          disabled={action.busy || !status.isSuccess} trackColor={{ true: color.gold }}
          onValueChange={value => action.run(() => toggle(value))} />
      </View>
      {status.isError && <Copy muted variant="small">Device alerts are unavailable right now.</Copy>}
      {!!action.error && <Copy accessibilityRole="alert" variant="small">{action.error}</Copy>}
    </View>
  );
}
