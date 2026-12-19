import { router } from 'expo-router';
import { MessageCircle } from 'lucide-react-native';
import { useState } from 'react';
import { LoadingCards, Reveal } from '@/components/Visuals';
import { Image, StyleSheet, View } from 'react-native';
import { Choices } from '@/components/Choices';
import { Button, Copy, Empty, Page, shared, Tap } from '@/components/ui';
import { NotificationsButton } from '@/inbox/Badge';
import { clockLabel, useInboxUser, useThreads } from '@/inbox/data';
import { color, radius, space } from '@/theme';

export default function Messages() {
  const id = useInboxUser();
  const threads = useThreads();
  const [filter, setFilter] = useState<'All' | 'Unread'>('All');
  const items = threads.data?.filter((row) => filter === 'All' || row.unread_count > 0) ?? [];
  return (
    <Page>
      <View style={shared.row}>
        <Copy variant="title">Messages</Copy>
        <NotificationsButton />
      </View>
      {!id ? (
        <Empty
          art="messages"
          icon={MessageCircle}
          title="Sign in to Messages"
          body="Your job conversations will appear here."
        >
          <Button label="Sign in" onPress={() => router.push('/sign-in')} />
        </Empty>
      ) : threads.isPending ? (
        <LoadingCards label="Loading conversations" />
      ) : threads.isError ? (
        <Empty
          art="messages"
          icon={MessageCircle}
          title="Inbox unavailable"
          body="We couldn’t load your conversations."
        >
          <Button label="Try again" onPress={() => void threads.refetch()} />
        </Empty>
      ) : (
        <>
          <Choices options={['All', 'Unread'] as const} value={filter} select={setFilter} />
          {!items.length &&
            (filter === 'Unread' ? (
              <Empty
                art="messages"
                icon={MessageCircle}
                title="All caught up"
                body="You have no unread conversations."
              />
            ) : (
              <Empty
                art="messages"
                icon={MessageCircle}
                title="No active chats"
                body="A conversation opens when a client hires someone for a job."
              >
                <Button label="Browse jobs" onPress={() => router.navigate('/jobs')} />
              </Empty>
            ))}
          <View style={shared.group}>
            {items.map((item, index) => (
              <Reveal key={item.job_id} index={index}>
                <Tap
                  style={styles.row}
                  onPress={() => router.push({ pathname: '/chat/[id]', params: { id: item.job_id } })}
                >
                  {item.other_user_avatar ? (
                    <Image source={{ uri: item.other_user_avatar }} style={styles.avatar} />
                  ) : (
                    <View style={styles.avatar}>
                      <Copy variant="heading">{item.other_user_name?.[0]?.toUpperCase() || '?'}</Copy>
                    </View>
                  )}
                  <View style={styles.info}>
                    <View style={shared.row}>
                      <Copy variant="label" numberOfLines={1} style={{ flex: 1 }}>
                        {item.other_user_name}
                      </Copy>
                      {!!item.last_message_at && (
                        <Copy variant="caption" muted>
                          {clockLabel(item.last_message_at)}
                        </Copy>
                      )}
                    </View>
                    <Copy variant="small" numberOfLines={1}>
                      {item.job_title}
                    </Copy>
                    <View style={shared.row}>
                      <Copy numberOfLines={1} style={{ flex: 1 }} variant="small" muted={!item.unread_count}>
                        {item.last_message || 'Start a conversation'}
                      </Copy>
                      {item.unread_count > 0 && (
                        <Copy variant="caption" style={styles.badge}>
                          {item.unread_count}
                        </Copy>
                      )}
                    </View>
                  </View>
                </Tap>
              </Reveal>
            ))}
          </View>
        </>
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  row: { ...shared.row, ...shared.card, flexWrap: 'nowrap', padding: space.lg, gap: space.md },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: color.mint,
  },
  info: { flex: 1, gap: space.xs },
  badge: { backgroundColor: color.gold, paddingHorizontal: 7, paddingVertical: 2, borderRadius: radius.pill },
});
