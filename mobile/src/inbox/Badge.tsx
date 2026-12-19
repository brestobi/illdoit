import { router } from 'expo-router';
import { Bell } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { Copy, Tap } from '@/components/ui';
import { color } from '@/theme';
import { useInboxUser, useUnread } from './data';

export function NotificationsButton() {
  const id = useInboxUser();
  const count = useUnread().data ?? 0;
  if (!id) return null;
  return (
    <Tap accessibilityLabel={'Notifications, ' + count + ' unread'} style={styles.button}
      onPress={() => router.push('/notifications')}>
      <Bell size={22} color={color.ink} />
      {count > 0 && (
        <View style={styles.badge}>
          <Copy variant="caption">{count > 99 ? '99+' : count}</Copy>
        </View>
      )}
    </Tap>
  );
}

const styles = StyleSheet.create({
  button: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  badge: {
    position: 'absolute', top: 0, right: 0, minWidth: 18, borderRadius: 12,
    alignItems: 'center', backgroundColor: color.gold, paddingHorizontal: 4,
  },
});
