import { supabase } from '@/lib/supabase'

export const walletSvc = {
  adjust(userId: string, available: number, held: number, reason: string) {
    return supabase.rpc('admin_adjust_wallet', {
      p_user: userId,
      p_available: available,
      p_held: held,
      p_reason: reason.trim(),
    })
  },
}
