import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { isOpen, type Job } from './catalog';

type Application = {
  id: string;
  applicant_id: string;
  bid_amount: number | null;
  cover_letter: string | null;
  status: string;
  created_at: string;
};

export function useApplications(job: Job, userId: string) {
  const owner = job.client_id === userId;
  return useQuery({
    queryKey: ['jobs', 'applications', job.id, userId],
    queryFn: async () => {
      let query = supabase.from('job_applications')
        .select('id,applicant_id,bid_amount,cover_letter,status,created_at')
        .eq('job_id', job.id);
      if (!owner) query = query.eq('applicant_id', userId);
      const { data, error } = await query.order('created_at', { ascending: false }).returns<Application[]>();
      if (error) throw error;
      const names = new Map<string, string>();
      if (owner && data.length) {
        const profiles = await supabase.from('public_profiles').select('id,display_name')
          .in('id', data.map(application => application.applicant_id));
        profiles.data?.forEach(person => names.set(person.id, person.display_name));
      }
      return data.map(item => ({ ...item, name: names.get(item.applicant_id) ?? 'Private applicant' }));
    },
    refetchInterval: 30_000, retry: 1,
  });
}

export async function apply(job: Job, applicant: string, bid: number, letter: string) {
  if (!isOpen(job) || job.client_id === applicant) throw new Error('This job is not accepting applications.');
  const { error } = await supabase.from('job_applications').insert({
    job_id: job.id, applicant_id: applicant, bid_amount: bid,
    cover_letter: letter.trim() || null, status: 'pending',
  });
  if (error?.code === '23505') throw new Error('You already applied for this job.');
  if (error) throw new Error('Could not send your application. Check the deadline and your account status.');
}

export type Decision = 'withdrawn' | 'rejected' | 'accepted';

export async function decide(id: string, decision: Decision, agreedBid: number, ticket?: string) {
  if (decision === 'accepted') {
    if (!ticket) throw new Error('Unlock your wallet to hire.');
    const { error } = await supabase.rpc('wallet_hire', {
      p_ticket: ticket, p_application_id: id, p_expected_amount: agreedBid,
    });
    if (error?.message.includes('Insufficient funds')) throw new Error('Your wallet balance is too low for this bid.');
    if (error?.code === 'PGRST202') throw new Error('Hiring is unavailable. No funds were reserved.');
    if (error) throw new Error('Couldn’t confirm the hire. Refresh the job and check your wallet before retrying.');
    return;
  }
  const { error } = await supabase.from('job_applications')
    .update({ status: decision, updated_at: new Date().toISOString() })
    .eq('id', id).eq('status', 'pending').select('id').single();
  if (error) throw new Error('Couldn’t change this application. Refresh to see its latest status.');
}
