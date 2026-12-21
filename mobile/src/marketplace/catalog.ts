import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';

export const nationwide = 'South Africa';
export type WorkType = 'physical' | 'digital';
export type Category = { name: string; type: WorkType | 'both' };

export function useCategories() {
  return useQuery({
    queryKey: ['categories'],
    staleTime: 300_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('categories')
        .select('name,type')
        .eq('is_active', true)
        .order('name')
        .returns<Category[]>();
      if (error) throw error;
      return data;
    },
  });
}

export function useCities() {
  return useQuery({
    queryKey: ['locations'],
    staleTime: 300_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('locations')
        .select('name')
        .eq('is_active', true)
        .order('name');
      if (error) throw error;
      return data.map((row) => String(row.name));
    },
  });
}

export type Job = {
  id: string;
  client_id: string;
  worker_id: string | null;
  title: string;
  category: string;
  job_type: WorkType;
  location: string | null;
  description: string;
  budget: number;
  created_at: string;
  deadline: string;
  status: string;
  funding_status: string;
  images: string[] | null;
};

export function isOpen(job: Pick<Job, 'status' | 'deadline'>) {
  return job.status === 'open' && Date.parse(job.deadline) > Date.now();
}

export function status(job: Job) {
  return job.status === 'open' && !isOpen(job) ? 'Expired' : job.status.replaceAll('_', ' ');
}

export function money(value: number) {
  return 'R' + value.toLocaleString('en-ZA', { maximumFractionDigits: 2 });
}

export function amount(value: string) {
  const input = value.trim().replace(',', '.');
  if (!/^\d{1,8}(\.\d{1,2})?$/.test(input) || Number(input) <= 0) {
    throw new Error('Enter a positive rand amount with up to two decimal places.');
  }
  return Number(input);
}
