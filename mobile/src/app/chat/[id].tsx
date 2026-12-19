import { useQueryClient } from '@tanstack/react-query';
import { router, useIsFocused, useLocalSearchParams } from 'expo-router';
import { ArrowLeft, Check, CheckCheck, MessageCircle } from 'lucide-react-native';
import { Progress, SymbolArt } from '@/components/Visuals';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, AppState, FlatList, Image, KeyboardAvoidingView, Linking, Platform, StyleSheet, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AccountGate } from '@/auth/AccountGate';
import { useAccount } from '@/auth/account';
import { Button, Copy, Empty, Page, shared, Tap } from '@/components/ui';
import { Composer } from '@/inbox/Composer';
import { useHistory, useThreads, type Message, type Thread } from '@/inbox/data';
import { supabase } from '@/lib/supabase';
import { color, radius, space } from '@/theme';

export default function ChatRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session } = useAccount();
  const threads = useThreads();
  const thread = threads.data?.find(item => item.job_id === id);
  return (
    <AccountGate>
      {!session ? <Page detail><Button label="Sign in" onPress={() => router.push('/sign-in')} /></Page>
        : threads.isPending ? <ActivityIndicator style={{ flex: 1 }} />
        : thread ? <Chat key={session.user.id + id} user={session.user.id} thread={thread} />
        : <Page detail>
            <Empty title={threads.isError ? 'Chat unavailable' : 'No active conversation'} icon={MessageCircle}
              body="Only the client and hired worker can chat while the job is in progress.">
              <Button label="Refresh" onPress={() => void threads.refetch()} />
            </Empty>
          </Page>}
    </AccountGate>
  );
}

function Chat({ user, thread }: { user: string; thread: Thread }) {
  const history = useHistory<Message>(user, thread.job_id);
  const list = useRef<FlatList<Message>>(null);
  const focused = useIsFocused();
  const [active, setActive] = useState(AppState.currentState === 'active');
  const [atBottom, setAtBottom] = useState(true);
  const [readFailed, setReadFailed] = useState(false);
  const cache = useQueryClient();
  const latest = history.items[0]?.id;

  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => setActive(state === 'active'));
    return () => subscription.remove();
  }, []);

  const unread = thread.unread_count > 0 || history.items.some(item => item.receiver_id === user && !item.is_read);
  useEffect(() => {
    if (!latest || !focused || !active || !atBottom || !unread) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      const { error } = await supabase.rpc('read_job_chat', { p_job_id: thread.job_id, p_through: latest });
      if (cancelled) return;
      setReadFailed(!!error);
      if (!error) void cache.invalidateQueries({ queryKey: ['inbox', user] });
    }, 350);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [latest, thread.job_id, user, unread, focused, active, atBottom, cache]);

  const scroll = () => list.current?.scrollToOffset({ offset: 0, animated: true });
  return (
    <SafeAreaView style={styles.page}>
      <KeyboardAvoidingView style={styles.frame} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.header}>
          <Tap accessibilityLabel="Back to messages" hitSlop={10}
            onPress={() => router.canGoBack() ? router.back() : router.replace('/messages')}>
            <ArrowLeft color={color.ink} size={24} />
          </Tap>
          <Tap style={{ flex: 1 }} onPress={() => router.push({ pathname: '/job/[id]', params: { id: thread.job_id } })}>
            <Copy variant="label" numberOfLines={1}>{thread.other_user_name}</Copy>
            <Copy muted variant="small" numberOfLines={1}>{thread.job_title} ↗</Copy>
          </Tap>
        </View>
        {history.isPending ? <ActivityIndicator style={{ flex: 1 }} /> : history.isError && !history.items.length
          ? <View style={{ flex: 1 }}><Button label="Reload messages" onPress={() => void history.refetch()} /></View>
          : !history.items.length ? (
            <View style={{ flex: 1 }}>
              <Empty title="Start the conversation" icon={MessageCircle}
                body="Agree on a first step, ask a question or share an update about this job." />
            </View>
          ) : (
            <FlatList inverted ref={list} data={history.items} keyExtractor={item => item.id}
              style={{ flex: 1 }} contentContainerStyle={styles.list} keyboardShouldPersistTaps="handled"
              maintainVisibleContentPosition={{ minIndexForVisible: 0, autoscrollToTopThreshold: 60 }}
              onScroll={event => setAtBottom(event.nativeEvent.contentOffset.y < 60)} scrollEventThrottle={100}
              renderItem={({ item, index }) => {
                const day = new Date(item.created_at).toDateString();
                const previous = history.items[index + 1];
                return (
                  <View>
                    {(!previous || new Date(previous.created_at).toDateString() !== day)
                      && <Copy variant="caption" muted style={styles.date}>{day}</Copy>}
                    <Bubble item={item} mine={item.sender_id === user} />
                  </View>
                );
              }}
              ListFooterComponent={history.hasNextPage ? (
                <Tap style={styles.date} disabled={history.isFetchingNextPage} onPress={() => void history.fetchNextPage()}>
                  <Copy variant="small">{history.isFetchingNextPage ? 'Loading…' : 'Load earlier messages'}</Copy>
                </Tap>
              ) : undefined} />
          )}
        {!atBottom && <Tap style={styles.jump} onPress={scroll}><Copy variant="small">Latest messages ↓</Copy></Tap>}
        {readFailed && unread && <Copy muted variant="caption">Couldn’t sync read receipts.</Copy>}
        <Composer thread={thread} user={user} onSent={scroll} />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Bubble({ item, mine }: { item: Message; mine: boolean }) {
  const { latitude, longitude, progress_percent: progress } = item.metadata ?? {};
  const Receipt = item.is_read ? CheckCheck : Check;
  return (
    <View style={[styles.bubble, mine ? styles.mine : styles.theirs]}>
      {item.image_url && <Image source={{ uri: item.image_url }} style={styles.photo} resizeMode="contain" />}
      <Copy selectable>{item.content}</Copy>
      {item.message_type === 'progress_update' && typeof progress === 'number' && progress >= 0 && progress <= 100 &&
        <Progress value={progress/100} label="Job progress"/>}
      {item.message_type === 'location' && Number.isFinite(latitude) && Number.isFinite(longitude) && (
        <Tap onPress={() => void Linking.openURL('https://www.google.com/maps/search/?api=1&query=' + latitude + ',' + longitude)}>
          <View style={shared.row}><SymbolArt name="pin" size={28}/><Copy variant="label">View map ↗</Copy></View>
        </Tap>
      )}
      <View style={styles.stamp}>
        <Copy variant="caption" muted>{new Date(item.created_at).toLocaleTimeString('en-ZA', { hour: '2-digit', minute: '2-digit' })}</Copy>
        {mine && <Receipt accessibilityLabel={item.is_read ? 'Read' : 'Sent'} color={item.is_read ? color.green : color.muted} size={16} />}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.paper },
  frame: { width: '100%', maxWidth: 760, flex: 1, alignSelf: 'center' },
  header: { ...shared.row, padding: space.lg, gap: space.lg, backgroundColor: color.white, borderBottomWidth: 1, borderColor: color.line },
  list: { padding: space.lg, gap: space.sm },
  date: { alignSelf: 'center', paddingVertical: space.md },
  jump: { alignSelf: 'center', backgroundColor: color.mint, padding: space.sm, borderRadius: radius.pill },
  bubble: { maxWidth: '84%', borderRadius: radius.card, paddingHorizontal: 14, paddingVertical: 10, gap: space.xs },
  mine: { backgroundColor: '#FFEDAE', alignSelf: 'flex-end', borderBottomRightRadius: 4 },
  theirs: { ...shared.card, alignSelf: 'flex-start', borderBottomLeftRadius: 4 },
  stamp: { ...shared.row, alignSelf: 'flex-end', gap: space.xs },
  photo: { width: 190, height: 160, borderRadius: radius.small },
});
