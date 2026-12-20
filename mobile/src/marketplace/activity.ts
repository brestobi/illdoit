import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import type { Job } from './catalog';
import { applicantProfiles } from './applications';

export type Direction = 'received' | 'applied';
export const stages = ['all', 'pending', 'accepted', 'rejected', 'withdrawn'] as const;
export type Stage = (typeof stages)[number] | 'shortlisted';

type Entry = {
  id: string;
  applicant_id: string;
  status: string;
  bid_amount: number | null;
  created_at: string;
  jobs: Pick<Job, 'id' | 'title' | 'budget' | 'deadline' | 'status'>;
};

function applications(user: string, direction: Direction, stage: Stage, countOnly = false) {
  const shortlist = stage === 'shortlisted';
  const fields = countOnly
    ? 'id,jobs!inner(id)'
    : 'id,applicant_id,status,bid_amount,created_at,jobs!inner(id,title,budget,deadline,status)' +
      (shortlist ? ',application_shortlists!inner(application_id)' : '');
  let query = supabase
    .from('job_applications')
    .select(fields, countOnly ? { head: true, count: 'exact' } : {});
  query = direction === 'received' ? query.eq('jobs.client_id', user) : query.eq('applicant_id', user);
  if (shortlist) query = query.eq('application_shortlists.user_id', user);
  if (stage !== 'all') query = query.eq('status', shortlist ? 'pending' : stage);
  // An expired opening can still have pending rows, but nobody can hire from it.
  if (stage === 'pending' || shortlist)
    query = query.eq('jobs.status', 'open').gt('jobs.deadline', new Date().toISOString());
  return query;
}

export function useActivity(user: string, direction: Direction) {
  return useQuery({
    queryKey: ['jobs', 'activity', user, direction],
    queryFn: async ({ signal }) => {
      const first =
        direction === 'received'
          ? supabase
              .from('jobs')
              .select('id', { head: true, count: 'exact' })
              .eq('client_id', user)
              .eq('status', 'open')
              .gt('deadline', new Date().toISOString())
          : applications(user, direction, 'all', true);
      const totals = await Promise.all([
        first.abortSignal(signal),
        applications(user, direction, 'pending', true).abortSignal(signal),
        applications(user, direction, 'accepted', true).abortSignal(signal),
      ]);
      return totals.map(({ count, error }) => {
        if (error || count === null) throw error ?? new Error('No activity count returned');
        return count;
      });
    },
    staleTime: 30_000,
    refetchInterval: 60_000,
    retry: 1,
  });
}

export function useApplicationHistory(user: string, direction: Direction, stage: Stage, preview: boolean) {
  const size = preview ? 3 : 15;
  return useInfiniteQuery({
    queryKey: ['jobs', 'history', user, direction, stage, size],
    initialPageParam: 0,
    queryFn: async ({ pageParam, signal }) => {
      const { data, error } = await applications(user, direction, stage)
        .order('created_at', { ascending: false })
        .order('id')
        .range(pageParam, pageParam + size)
        .abortSignal(signal)
        .returns<Entry[]>();
      if (error) throw error;
      const entries = data.slice(0, size);
      const profiles = direction === 'received' ? await applicantProfiles(entries, signal) : undefined;
      return {
        rows: entries.map((row) => ({ ...row, name: profiles?.get(row.applicant_id)?.display_name })),
        next: !preview && data.length > size ? pageParam + size : undefined,
      };
    },
    getNextPageParam: (page) => page.next,
    staleTime: 15_000,
    refetchInterval: 60_000,
    retry: 1,
  });
}
