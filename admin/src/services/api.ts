import { supabase } from '@/lib/supabase'
import type {
  User, WithdrawalRequest, Dispute, Order, Job, Service,
  Transaction, Payment, DashboardStats, VerificationStatus, WithdrawalStatus
} from '@/types'
import { isThisWeek } from '@/utils'

// ─── Users ────────────────────────────────────────────────────────────────────
export const userSvc = {
  async list(opts: { search?: string; verification_status?: string; user_type?: string } = {}) {
    let q = supabase.from('users').select('*').order('created_at', { ascending: false })
    if (opts.search) {
      q = q.or(`display_name.ilike.%${opts.search}%,email.ilike.%${opts.search}%,phone.ilike.%${opts.search}%`)
    }
    if (opts.verification_status && opts.verification_status !== 'all') {
      q = q.eq('verification_status', opts.verification_status)
    }
    if (opts.user_type && opts.user_type !== 'all') {
      q = q.eq('user_type', opts.user_type)
    }
    const { data, error } = await q
    return { data: (data ?? []) as User[], error }
  },

  async get(id: string) {
    const { data, error } = await supabase.from('users').select('*').eq('id', id).maybeSingle()
    return { data: data as User | null, error }
  },

  async update(id: string, updates: Partial<User> & Record<string, unknown>) {
    const { data, error } = await supabase.from('users').update(updates).eq('id', id).select().maybeSingle()
    if (!error && !data) {
      return { data: null, error: new Error('Update failed: Record not found or access denied (check RLS policies).') }
    }
    return { data: data as User | null, error }
  },

  async approveVerification(id: string) {
    return userSvc.update(id, { verification_status: 'verified', is_verified: true })
  },

  async rejectVerification(id: string, reason: string) {
    const { data: user } = await userSvc.get(id)
    const meta = user?.verification_metadata ?? {}
    return userSvc.update(id, {
      verification_status: 'rejected', is_verified: false,
      verification_metadata: { ...meta, rejection_reason: reason },
    })
  },

  async requestResubmission(id: string) {
    return userSvc.update(id, { verification_status: 'unverified', is_verified: false })
  },

  async suspend(id: string) {
    // Store suspension in user_metadata via auth admin — for MVP update a flag
    return userSvc.update(id, { is_verified: false } as any)
  },

  async delete(id: string) {
    return supabase.from('users').delete().eq('id', id)
  },

  async getPendingVerifications() {
    const { data, error } = await supabase
      .from('users')
      .select('*')
      .eq('verification_status', 'pending')
      .order('created_at', { ascending: false })
    return { data: (data ?? []) as User[], error }
  },

  async getVerificationCounts(search?: string) {
    const statuses: VerificationStatus[] = ['pending', 'verified', 'rejected']
    const counts = { pending: 0, verified: 0, rejected: 0 }

    await Promise.all(statuses.map(async (status) => {
      let q = supabase.from('users').select('*', { count: 'exact', head: true }).eq('verification_status', status)
      if (search) {
        q = q.or(`display_name.ilike.%${search}%,email.ilike.%${search}%,phone.ilike.%${search}%`)
      }
      const { count } = await q
      counts[status] = count ?? 0
    }))

    return counts
  },
}

// ─── Withdrawals ──────────────────────────────────────────────────────────────
export const withdrawalSvc = {
  async list(status?: WithdrawalStatus | 'all') {
    let q = supabase
      .from('withdrawal_requests')
      .select(`*, user:users!user_id(id, email, phone, display_name, avatar_url, balance)`)
      .order('created_at', { ascending: false })
    if (status && status !== 'all') q = q.eq('status', status)
    const { data, error } = await q
    return { data: (data ?? []) as WithdrawalRequest[], error }
  },

  async approve(id: string, userId: string, amount: number) {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { error: new Error('Unauthorized') }
    
    return supabase.rpc('approve_withdrawal_v1', {
      p_withdrawal_id: id,
      p_admin_id: user.id
    })
  },

  async reject(id: string, reason: string) {
    const { data: { user } } = await supabase.auth.getUser()
    const { error } = await supabase
      .from('withdrawal_requests')
      .update({ status: 'rejected', rejection_reason: reason, updated_at: new Date().toISOString() })
      .eq('id', id)
      .eq('status', 'pending')
      .select('id')
      .single()
    
    if (!error && user) {
      await auditSvc.log('withdrawal.rejected', id, { reason })
    }
    return { error }
  },

  async markProcessing(id: string) {
    const { error } = await supabase
      .from('withdrawal_requests')
      .update({ status: 'pending', updated_at: new Date().toISOString() })
      .eq('id', id)
    return { error }
  },
}

// ─── Disputes ─────────────────────────────────────────────────────────────────
export const disputeSvc = {
  async list() {
    const { data, error } = await supabase
      .from('disputes')
      .select(`
        *,
        raiser:users!raised_by(id, email, display_name, avatar_url),
        order:orders!order_id(
          id, amount, fee, status, buyer_id, seller_id,
          buyer:users!buyer_id(id, email, display_name, avatar_url),
          seller:users!seller_id(id, email, display_name, avatar_url)
        )
      `)
      .order('created_at', { ascending: false })
    return { data: (data ?? []) as Dispute[], error }
  },

  async resolve(id: string, resolution: string) {
    const { data: { user } } = await supabase.auth.getUser()
    const { error } = await supabase
      .from('disputes')
      .update({
        status: 'resolved',
        resolution_summary: resolution,
        resolved_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq('id', id).in('status', ['open', 'under_review']).select('id').single()
    
    if (!error && user) {
      await auditSvc.log('dispute.resolved', id, { resolution })
    }
    return { error }
  },

  async setUnderReview(id: string) {
    const { error } = await supabase
      .from('disputes')
      .update({ status: 'under_review', updated_at: new Date().toISOString() })
      .eq('id', id).in('status', ['open', 'under_review']).select('id').single()
    return { error }
  },

  async releaseToSeller(dispute: Dispute) {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { error: new Error('Unauthorized') }

    return supabase.rpc('resolve_dispute_release_v1', {
      p_dispute_id: dispute.id,
      p_admin_id: user.id,
      p_resolution: 'Funds released to seller/freelancer via admin dashboard'
    })
  },

  async refundBuyer(dispute: Dispute) {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { error: new Error('Unauthorized') }

    return supabase.rpc('resolve_dispute_refund_v1', {
      p_dispute_id: dispute.id,
      p_admin_id: user.id,
      p_resolution: 'Full refund issued to buyer/client via admin dashboard'
    })
  },
}

// ─── Orders ───────────────────────────────────────────────────────────────────
export const orderSvc = {
  async list(status?: string) {
    let q = supabase
      .from('orders')
      .select(`
        *,
        buyer:users!buyer_id(id, email, display_name, avatar_url),
        seller:users!seller_id(id, email, display_name, avatar_url)
      `)
      .order('created_at', { ascending: false })
    if (status && status !== 'all') q = q.eq('status', status)
    const { data, error } = await q
    return { data: (data ?? []) as Order[], error }
  },
}

// ─── Jobs ─────────────────────────────────────────────────────────────────────
export const jobSvc = {
  async list(status?: string) {
    let q = supabase
      .from('jobs')
      .select(`*, client:users!client_id(id, email, display_name), job_applications(count)`)
      .order('created_at', { ascending: false })
    if (status && status !== 'all') q = q.eq('status', status)
    const { data, error } = await q
    const ids=(data??[]).map((job:any)=>job.id)
    const {data:shortlists}=ids.length?await supabase.from('job_applications')
      .select('job_id,application_shortlists(count)').in('job_id',ids):{data:[]}
    const counts=new Map<string,number>()
    for(const row of shortlists??[])counts.set(row.job_id,(counts.get(row.job_id)??0)+(row.application_shortlists?.[0]?.count??0))
    const jobs=(data??[]).map((job:any)=>({...job,
      application_count:job.job_applications?.[0]?.count??0,shortlist_count:counts.get(job.id)??0}))
    return { data: jobs as Job[], error }
  },

  async hide(id: string) {
    return supabase.rpc('wallet_admin_job_action', { p_job: id, p_action: 'hide' })
  },

  async delete(id: string) {
    return supabase.rpc('wallet_admin_job_action', { p_job: id, p_action: 'delete' })
  },
}

// ─── Services ─────────────────────────────────────────────────────────────────
export const serviceSvc = {
  async list() {
    const { data, error } = await supabase
      .from('services')
      .select(`*, user:users!user_id(id, email, display_name)`)
      .order('created_at', { ascending: false })
    return { data: (data ?? []) as Service[], error }
  },

  async hide(id: string) {
    return supabase.from('services').update({ is_active: false }).eq('id', id)
  },

  async delete(id: string) {
    return supabase.from('services').delete().eq('id', id)
  },
}

// ─── Transactions ─────────────────────────────────────────────────────────────
export const txSvc = {
  async list(limit = 100) {
    const { data, error } = await supabase
      .from('transactions')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(limit)
    return { data: (data ?? []) as Transaction[], error }
  },

  async listByUser(userId: string) {
    const { data, error } = await supabase
      .from('transactions')
      .select('*')
      .or(`sender_id.eq.${userId},receiver_id.eq.${userId}`)
      .order('created_at', { ascending: false })
    return { data: (data ?? []) as Transaction[], error }
  },
}

// ─── Payments (Yoco) ──────────────────────────────────────────────────────────
export const paymentSvc = {
  async list() {
    const { data, error } = await supabase
      .from('payments')
      .select('*')
      .order('created_at', { ascending: false })
    return { data: (data ?? []) as Payment[], error }
  },
}

// ─── Dashboard stats ──────────────────────────────────────────────────────────
export const statsSvc = {
  async load(): Promise<DashboardStats> {
    const [
      { count: totalUsers },
      { count: verifiedUsers },
      { count: pendingVerifications },
      { count: activeJobs },
      { count: pendingWithdrawals },
      { count: activeDisputes },
      { count: totalOrders },
      { count: completedOrders },
      { data: withdrawalAmounts },
      { data: userBalances },
      { data: revenueData },
      { data: userGrowth },
    ] = await Promise.all([
      supabase.from('users').select('*', { count: 'exact', head: true }),
      supabase.from('users').select('*', { count: 'exact', head: true }).eq('verification_status', 'verified'),
      supabase.from('users').select('*', { count: 'exact', head: true }).eq('verification_status', 'pending'),
      supabase.from('jobs').select('*', { count: 'exact', head: true }).eq('status', 'open'),
      supabase.from('withdrawal_requests').select('*', { count: 'exact', head: true }).eq('status', 'pending'),
      supabase.from('disputes').select('*', { count: 'exact', head: true }).in('status', ['open', 'under_review']),
      supabase.from('orders').select('*', { count: 'exact', head: true }),
      supabase.from('orders').select('*', { count: 'exact', head: true }).eq('status', 'completed'),
      
      supabase.from('withdrawal_requests').select('amount').eq('status', 'pending'),
      supabase.from('users').select('escrow_balance, balance'),
      supabase.from('transactions').select('fee, created_at').eq('status', 'completed'),
      supabase.from('users').select('created_at'),
    ])

    const wAmounts = withdrawalAmounts ?? []
    const uBalances = userBalances ?? []
    const rev = revenueData ?? []
    const growth = userGrowth ?? []

    const pendingWithdrawalsValue = wAmounts.reduce((s, x) => s + Number(x.amount), 0)
    const totalEscrow = uBalances.reduce((s, x) => s + Number(x.escrow_balance ?? 0), 0)
    const totalBalance = uBalances.reduce((s, x) => s + Number(x.balance ?? 0), 0)
    const totalRevenue = rev.reduce((s, x) => s + Number(x.fee ?? 0), 0)
    const newUsersThisWeek = growth.filter(x => isThisWeek(x.created_at)).length

    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
    const chartData = Array.from({ length: 6 }).map((_, i) => {
      const date = new Date()
      date.setMonth(date.getMonth() - (5 - i))
      return {
        month: monthNames[date.getMonth()],
        monthIdx: date.getMonth(),
        year: date.getFullYear(),
        revenue: 0,
        escrow: 0
      }
    })

    rev.forEach(tx => {
      const d = new Date(tx.created_at!)
      const point = chartData.find(p => p.monthIdx === d.getMonth() && p.year === d.getFullYear())
      if (point) point.revenue += Number(tx.fee ?? 0)
    })

    const { data: activeOrders } = await supabase
      .from('orders')
      .select('amount, created_at')
      .in('status', ['active', 'pending', 'disputed'])

    activeOrders?.forEach(order => {
      const d = new Date(order.created_at!)
      const point = chartData.find(p => p.monthIdx === d.getMonth() && p.year === d.getFullYear())
      if (point) point.escrow += Number(order.amount ?? 0)
    })

    return {
      totalUsers: totalUsers ?? 0,
      verifiedUsers: verifiedUsers ?? 0,
      pendingVerifications: pendingVerifications ?? 0,
      activeJobs: activeJobs ?? 0,
      pendingWithdrawals: pendingWithdrawals ?? 0,
      pendingWithdrawalsValue,
      totalEscrow,
      totalBalance,
      activeDisputes: activeDisputes ?? 0,
      totalOrders: totalOrders ?? 0,
      completedOrders: completedOrders ?? 0,
      totalRevenue,
      newUsersThisWeek,
      chartData: chartData.map(({ month, revenue, escrow }) => ({ month, revenue, escrow }))
    }
  },
}

// ─── Audit log helper (writes to user_metadata via Supabase admin is not available from anon)
// We store audit logs in a simple table — admin must create it (see README SQL)
export const auditSvc = {
  async log(action: string, targetId?: string, meta?: Record<string, unknown>) {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    await supabase.from('admin_audit_logs').insert({
      admin_id: user.id,
      action,
      target_id: targetId,
      metadata: meta ?? {},
    }).select()
  },

  async list() {
    const { data, error } = await supabase
      .from('admin_audit_logs')
      .select(`*, admin:users!admin_id(id, email, display_name)`)
      .order('created_at', { ascending: false })
      .limit(200)
    return { data: data ?? [], error }
  },
}
