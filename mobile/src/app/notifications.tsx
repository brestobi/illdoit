import { router } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { Bell, BriefcaseBusiness, MessageCircle, Wallet, Package, ShieldCheck, Scale } from 'lucide-react-native';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { AccountGate } from '@/auth/AccountGate';
import { useAction } from '@/auth/forms';
import { Choices } from '@/components/Choices';
import { Button, Copy, Empty, Page, shared, Tap } from '@/components/ui';
import { markRead, openNotice } from '@/inbox/alerts';
import { clockLabel, useHistory, useInboxUser, useUnread, type Notice } from '@/inbox/data';
import { PushControl } from '@/inbox/InboxEvents';
import { color, radius, space } from '@/theme';

export default function Notifications() {
  const user = useInboxUser();
  return (
    <AccountGate>
      {user ? <Feed key={user} user={user} /> :
        <Page detail><Button label="Sign in" onPress={() => router.push('/sign-in')} /></Page>}
    </AccountGate>
  );
}

function Feed({ user }: { user: string }) {
  const [filter, setFilter] = useState<'All' | 'Unread'>('All');
  const [expanded, setExpanded] = useState('');
  const count = useUnread().data ?? 0;
  const action = useAction();
  const cache = useQueryClient();
  const feed = useHistory<Notice>(user, undefined, filter === 'Unread');

  async function acknowledge(item?: Notice) {
    if (!item?.is_read) {
      await markRead(user, item?.id);
      void cache.invalidateQueries({ queryKey: ['inbox', user] });
    }
    if (item && !openNotice(item)) setExpanded(item.id === expanded ? '' : item.id);
  }

  return (
    <Page detail>
      <View style={shared.row}>
        <Copy variant="title">Notifications</Copy>
        {count > 0 && (
          <Tap disabled={action.busy} hitSlop={10} onPress={() => action.run(() => acknowledge())}>
            <Copy variant="small">Mark all as read</Copy>
          </Tap>
        )}
      </View>
      <PushControl user={user} />
      <Choices options={['All', 'Unread'] as const} value={filter} select={setFilter} />
      {!!action.error && <Copy accessibilityRole="alert">{action.error}</Copy>}
      {feed.isPending && <ActivityIndicator />}
      {feed.isError && <Button label="Retry loading alerts" onPress={() => void feed.refetch()} />}
      {feed.isSuccess && !feed.items.length && (
        <Empty art="messages" icon={Bell} title="All caught up" body="New messages and updates about your work will appear here." />
      )}
      <View style={shared.group}>
        {feed.items.map(item => {
          const Icon = item.type === 'chat' ? MessageCircle : item.type === 'job_application'
            ? BriefcaseBusiness : ['payment','withdrawal'].includes(item.type) ? Wallet
            : item.type === 'order' ? Package : item.type === 'verification' ? ShieldCheck : item.type === 'dispute' ? Scale : Bell;
          return (
            <Tap key={item.id} style={[styles.card, !item.is_read && styles.unread]}
              disabled={action.busy} onPress={() => action.run(() => acknowledge(item))}>
              <View style={styles.icon}><Icon size={20} color={color.ink} /></View>
              <View style={styles.content}>
                <View style={shared.row}>
                  <Copy variant="label" style={{ flex: 1 }}>{item.title}</Copy>
                  <Copy variant="caption" muted>{clockLabel(item.created_at)}</Copy>
                </View>
                <Copy muted variant="small" numberOfLines={expanded === item.id || !item.data?.job_id ? undefined : 3}>
                  {item.body}
                </Copy>
                {!item.is_read && <Copy variant="caption">Unread</Copy>}
              </View>
            </Tap>
          );
        })}
        {feed.hasNextPage && (feed.isFetchingNextPage ? <ActivityIndicator /> :
          <Button label="Earlier notifications" onPress={() => void feed.fetchNextPage()} />)}
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  card: { ...shared.card, padding: space.lg, flexDirection: 'row', gap: space.md },
  unread: { backgroundColor: '#FFF5D5', borderColor: color.gold },
  icon: { backgroundColor: color.white, borderRadius: radius.pill, padding: space.sm, alignSelf: 'flex-start' },
  content: { flex: 1, gap: space.xs },
});
