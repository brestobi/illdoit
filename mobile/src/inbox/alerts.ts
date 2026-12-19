import { router } from 'expo-router';
import { supabase } from '@/lib/supabase';
import type { Notice } from './data';

export async function markRead(user: string, id?: string) {
  let request = supabase.from('notifications').update({ is_read: true }).eq('user_id', user).eq('is_read', false);
  if (id) request = request.eq('id', id);
  const { error } = await request;
  if (error) throw new Error('Couldn’t mark notifications as read. Please try again.');
}

export function openNotice(item: Pick<Notice, 'type' | 'data'>) {
  if (item.type === 'order' && item.data?.service_id) {
    router.push('/orders');
    return true;
  }
  if (item.type === 'verification' || item.type === 'dispute') {
    router.push(item.type === 'verification' ? '/verify' : '/wallet?section=Disputes');
    return true;
  }
  if (item.type === 'withdrawal' || item.type === 'payment') {
    router.push(item.type === 'withdrawal' ? '/wallet?section=Withdrawals' : '/wallet');
    return true;
  }
  const id = item.data?.job_id;
  if (typeof id !== 'string' || !id) return false;
  if (item.type === 'chat') router.push({ pathname: '/chat/[id]', params: { id } });
  else router.push({ pathname: '/job/[id]', params: { id } });
  return true;
}
