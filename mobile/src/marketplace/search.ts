import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { nationwide, type Job, type WorkType } from './catalog';

const columns =
  'id,client_id,worker_id,title,description,category,job_type,location,budget,created_at,deadline,status,funding_status,images';
export type Feed = {
  city?: string;
  search?: string;
  category?: string;
  type?: WorkType;
  saved?: string[];
  openOnly?: boolean;
  postedBy?: string;
  highestFirst?: boolean;
  preview?: boolean;
};

// Only pass letters, digits and spaces into PostgREST's raw OR expression.
function plain(text: string) {
  return text.replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

async function loadPage(filters: Feed, offset: number, signal: AbortSignal) {
  const { city, category, type, saved, openOnly, postedBy, search, highestFirst, preview } = filters;
  const limit = preview ? 4 : 20;
  if (saved && !saved.length) return { jobs: [], more: false };
  let request = supabase.from('jobs').select(columns);
  if (postedBy) {
    request = request.eq('client_id', postedBy);
    if (openOnly) request = request.eq('status', 'open').gt('deadline', new Date().toISOString());
  } else if (saved) request = request.in('id', saved);
  else {
    request = request.eq('status', 'open').gt('deadline', new Date().toISOString());
    if (type) request = request.eq('job_type', type);
    if (category) request = request.eq('category', category);
    if (city && city !== nationwide && type !== 'digital') {
      const place = plain(city).replaceAll(' ', '*');
      request = request.or('job_type.eq.digital,location.ilike.*' + place + '*');
    }
    for (const term of plain(search ?? '')
      .split(' ')
      .filter(Boolean)) {
      request = request.or(
        ['title', 'description', 'category', 'location']
          .map((field) => field + '.ilike.*' + term + '*')
          .join(','),
      );
    }
  }
  if (highestFirst) request = request.order('budget', { ascending: false });
  const { data, error } = await request
    .order('created_at', { ascending: false })
    .order('id')
    .range(offset, offset + limit)
    .abortSignal(signal)
    .returns<Job[]>();
  if (error) throw error;
  return { jobs: data.slice(0, limit), more: !preview && data.length > limit };
}

export function useJobs(filters: Feed) {
  const [search, setSearch] = useState(filters.search);
  useEffect(() => {
    const timer = setTimeout(() => setSearch(filters.search), 250);
    return () => clearTimeout(timer);
  }, [filters.search]);
  const params = { ...filters, search };
  const result = useInfiniteQuery({
    queryKey: ['jobs', 'feed', params],
    initialPageParam: 0,
    queryFn: ({ pageParam, signal }) => loadPage(params, pageParam, signal),
    getNextPageParam: (page, _, offset) => (page.more ? offset + page.jobs.length : undefined),
    staleTime: 15_000,
    refetchInterval: 60_000,
    retry: 1,
  });
  const jobs = result.data?.pages.flatMap((page) => page.jobs) ?? [];
  return { ...result, jobs: Array.from(new Map(jobs.map((job) => [job.id, job])).values()) };
}

export function useJob(id: string) {
  return useQuery({
    queryKey: ['jobs', 'detail', id],
    queryFn: async () => {
      const { data, error } = await supabase.from('jobs').select(columns).eq('id', id).maybeSingle<Job>();
      if (error) throw error;
      return data;
    },
    retry: 1,
    refetchInterval: 45_000,
  });
}
