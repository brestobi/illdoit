import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useAccount } from '@/auth/account';
import { supabase } from '@/lib/supabase';

export type Thread = {
  job_id: string;
  job_title: string;
  job_type: string;
  other_user_id: string;
  other_user_name: string;
  other_user_avatar: string | null;
  last_message: string;
  last_message_at: string | null;
  unread_count: number;
};

export type Message = {
  id: string;
  sender_id: string;
  receiver_id: string;
  content: string;
  message_type: string;
  metadata: { progress_percent?: number; latitude?: number; longitude?: number } | null;
  image_url: string | null;
  created_at: string;
  is_read: boolean;
};

export type Notice = {
  id: string;
  type: string;
  title: string;
  body: string;
  data: { job_id?: string; service_id?: string } | null;
  is_read: boolean;
  created_at: string;
};

export function useInboxUser() {
  const { profile } = useAccount();
  return profile?.account_status === 'active' && profile.is_onboarding_completed ? profile.id : undefined;
}

export function useThreads() {
  const id = useInboxUser();
  return useQuery({
    queryKey: ['inbox', id, 'threads'], enabled: !!id,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_job_conversations', { p_user_id: id });
      if (error) throw error;
      if (!Array.isArray(data)) throw new Error('Invalid conversation list.');
      return data as Thread[];
    },
    staleTime: 10_000, refetchInterval: 60_000, retry: 1,
  });
}

export function useUnread() {
  const id = useInboxUser();
  return useQuery({
    queryKey: ['inbox', id, 'count'], enabled: !!id,
    queryFn: async () => {
      const { count, error } = await supabase.from('notifications').select('id', { head: true, count: 'exact' })
        .eq('user_id', id!).eq('is_read', false);
      if (error) throw error;
      return count ?? 0;
    },
    staleTime: 15_000, refetchInterval: 60_000, retry: 1,
  });
}

// A single subscription per user. Refresh from RLS-filtered queries on reconnect as well.
export function useInboxSync(id?: string) {
  const cache = useQueryClient();
  useEffect(() => {
    if (!id) return;
    let timer: ReturnType<typeof setTimeout>;
    function refresh() {
      clearTimeout(timer);
      timer = setTimeout(() => void cache.invalidateQueries({ queryKey: ['inbox', id] }), 150);
    }
    const channel = supabase.channel('inbox:' + id);
    for (const [table, column] of [
      ['messages', 'receiver_id'], ['messages', 'sender_id'], ['notifications', 'user_id'],
      ['jobs', 'client_id'], ['jobs', 'worker_id'],
    ]) {
      channel.on('postgres_changes', {
        event: '*', schema: 'public', table, filter: column + '=eq.' + id,
      }, refresh);
    }
    channel.subscribe(state => { if (state === 'SUBSCRIBED') refresh(); });
    return () => {
      clearTimeout(timer);
      void supabase.removeChannel(channel);
    };
  }, [id, cache]);
}

type Cursor = { created_at: string; id: string } | null;
const pageSize = 40;

export function useHistory<T extends Message | Notice>(userId: string, jobId?: string, unreadOnly = false) {
  const query = useInfiniteQuery({
    queryKey: ['inbox', userId, jobId ? 'messages' : 'notices', jobId, unreadOnly],
    initialPageParam: null as Cursor,
    queryFn: async ({ pageParam, signal }) => {
      let request = jobId
        ? supabase.from('messages').select('id,sender_id,receiver_id,content,message_type,metadata,image_url,created_at,is_read')
          .eq('job_id', jobId).or('sender_id.eq.' + userId + ',receiver_id.eq.' + userId)
        : supabase.from('notifications').select('id,title,body,type,data,created_at,is_read').eq('user_id', userId);
      if (unreadOnly) request = request.eq('is_read', false);
      if (pageParam) {
        const { created_at, id } = pageParam;
        request = request.or('created_at.lt.' + created_at + ',and(created_at.eq.' + created_at + ',id.lt.' + id + ')');
      }
      const { data, error } = await request.order('created_at', { ascending: false }).order('id', { ascending: false })
        .limit(pageSize + 1).abortSignal(signal).returns<T[]>();
      if (error) throw error;
      const rows = data.slice(0, pageSize);
      const last = rows.at(-1);
      return { rows, next: data.length > pageSize && last ? { id: last.id, created_at: last.created_at } : undefined };
    },
    getNextPageParam: page => page.next, retry: 1, refetchInterval: 45_000,
  });
  return { ...query, items: query.data?.pages.flatMap(page => page.rows) ?? [] };
}

export function clockLabel(timestamp: string) {
  const date = new Date(timestamp);
  return date.toDateString() === new Date().toDateString()
    ? date.toLocaleTimeString('en-ZA', { hour: '2-digit', minute: '2-digit' })
    : date.toLocaleDateString('en-ZA', { day: 'numeric', month: 'short' });
}

export function withinHours(thread: Thread) {
  const hour = (new Date().getUTCHours() + 2) % 24;
  return thread.job_type !== 'physical' || (hour >= 7 && hour < 16);
}
