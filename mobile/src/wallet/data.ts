import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';

type Row = { id: string; amount: number; status: string; created_at: string };
export type Activity = Row & {
  type: string; reference?: string; fee: number; outgoing: boolean; updated_at: string;
};
export type Escrow = {
  id: string; order_id: string | null; job_id: string | null; title: string; fee: number;
  amount: number; outgoing: boolean; releasable: boolean; disputed: boolean; reservation?: boolean;
};
export type Summary = {
  available: number; held: number; minDeposit: number; minWithdrawal: number;
  banks: string[]; activity: Activity[]; escrows: Escrow[]; payments: Row[];
  withdrawals: (Row & { bank_name: string; ending: string; rejection_reason?: string })[];
};

export function rand(value: number) {
  return 'R' + value.toLocaleString('en-ZA', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function useSummary(user: string, ticket: string, page: number) {
  return useQuery({
    queryKey: ['wallet', user, page],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('wallet_summary', { p_ticket: ticket, p_offset: page * 20 });
      if (error) throw new Error(error.message);
      return data as Summary;
    },
    retry: 1, gcTime: 0,
    refetchInterval: query => query.state.data?.payments.some(p =>
      p.status === 'pending' && Date.now() - Date.parse(p.created_at) < 120000) ? 4000 : 30000,
  });
}
