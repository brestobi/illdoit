import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { isOpen, type Job } from './catalog';

type Application = {
  id: string;
  applicant_id: string;
  cv_id: string | null;
  application_shortlists?: { application_id: string } | null;
  bid_amount: number | null;
  cover_letter: string | null;
  status: string;
  created_at: string;
};

type ApplicantProfile = { id: string; display_name: string; skills: string[] | null; user_type: string };

export async function applicantProfiles(rows: { applicant_id: string }[], signal: AbortSignal) {
  const people = new Map<string, ApplicantProfile>();
  const ids = [...new Set(rows.map((row) => row.applicant_id))];
  if (ids.length) {
    const { data } = await supabase
      .from('public_profiles')
      .select('id,display_name,user_type,skills')
      .in('id', ids)
      .abortSignal(signal)
      .returns<ApplicantProfile[]>();
    data?.forEach((person) => people.set(person.id, person));
  }
  return people;
}

export function useApplications(job: Job, userId: string) {
  const owner = job.client_id === userId;
  return useQuery({
    queryKey: ['jobs', 'applications', job.id, userId],
    queryFn: async ({ signal }) => {
      let query = supabase
        .from('job_applications')
        .select(
          'id,applicant_id,bid_amount,cover_letter,status,created_at,cv_id,application_shortlists(application_id)',
        )
        .eq('job_id', job.id);
      if (!owner) query = query.eq('applicant_id', userId);
      const { data, error } = await query
        .order('created_at', { ascending: false })
        .abortSignal(signal)
        .returns<Application[]>();
      if (error) throw error;
      const profiles = owner ? await applicantProfiles(data, signal) : undefined;
      return data.map((item) => {
        const person = profiles?.get(item.applicant_id);
        return {
          ...item,
          name: person?.display_name ?? 'Private applicant',
          shortlisted: !!item.application_shortlists?.application_id,
          hasWorkProfile: person?.user_type === 'job_seeker',
          skills: person?.user_type === 'job_seeker' ? person.skills : null,
        };
      });
    },
    refetchInterval: 30_000,
    retry: 1,
  });
}

export async function apply(job: Job, applicant: string, bid: number, letter: string, cvId?: string) {
  if (!isOpen(job) || job.client_id === applicant) throw new Error('This job is not accepting applications.');
  if (job.funding_status !== 'reserved') throw new Error('The employer must reserve the job budget first.');
  if (!Number.isFinite(bid) || bid <= 0 || bid > job.budget)
    throw new Error('Your bid must be positive and no higher than the reserved job budget.');
  const { error } = await supabase.from('job_applications').insert({
    job_id: job.id,
    applicant_id: applicant,
    bid_amount: bid,
    cover_letter: letter.trim() || null,
    cv_id: cvId ?? null,
    status: 'pending',
  });
  if (error?.code === '23505') throw new Error('You already applied for this job.');
  if (error) throw new Error('Could not send your application. Check the deadline and your account status.');
}

export async function submitWork(orderId: string) {
  const { error } = await supabase.rpc('wallet_submit_work', { p_order: orderId });
  if (error) throw new Error('Could not submit this work for review. Refresh the job and try again.');
}

export type Decision = 'withdrawn' | 'rejected' | 'accepted';

export async function decide(id: string, decision: Decision, agreedBid: number, ticket?: string) {
  if (decision === 'accepted') {
    if (!ticket) throw new Error('Unlock your wallet to hire.');
    const { error } = await supabase.rpc('wallet_hire', {
      p_ticket: ticket,
      p_application_id: id,
      p_expected_amount: agreedBid,
    });
    if (error?.message.includes('Insufficient funds'))
      throw new Error('Your wallet balance is too low for this bid.');
    if (error?.code === 'PGRST202') throw new Error('Hiring is unavailable. No funds were reserved.');
    if (error)
      throw new Error('Couldn’t confirm the hire. Refresh the job and check your wallet before retrying.');
    return;
  }
  const { error } = await supabase
    .from('job_applications')
    .update({ status: decision, updated_at: new Date().toISOString() })
    .eq('id', id)
    .eq('status', 'pending')
    .select('id')
    .single();
  if (error) throw new Error('Couldn’t change this application. Refresh to see its latest status.');
}

export async function setShortlisted(application: string, enabled: boolean) {
  const table = supabase.from('application_shortlists');
  const { error } = enabled
    ? await table.insert({ application_id: application })
    : await table.delete().eq('application_id', application);
  if (error && !(enabled && error.code === '23505'))
    throw new Error('Could not change the shortlist. Refresh the job and try again.');
}
