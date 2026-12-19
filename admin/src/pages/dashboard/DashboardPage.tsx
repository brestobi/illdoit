import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { statsSvc } from '@/services/api'
import type { DashboardStats } from '@/types'
import { fmt } from '@/utils'
import { StatSkele } from '@/components/ui'
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer,
} from 'recharts'
import {
  Users, ShieldCheck, Banknote, Scale, Briefcase,
  TrendingUp, ShoppingBag, Wallet, Clock, ArrowRight,
} from 'lucide-react'

const TIP = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null
  return (
    <div className="bg-surface border border-border rounded-xl p-3 shadow-xl text-xs">
      <p className="text-white/50 mb-1.5 font-semibold">{label}</p>
      {payload.map((p: any) => (
        <div key={p.name} className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full" style={{ background: p.color }} />
          <span className="text-white/60 capitalize">{p.name}</span>
          <span className="text-white font-bold ml-auto">{typeof p.value === 'number' && p.value > 1000 ? fmt.currency(p.value) : p.value}</span>
        </div>
      ))}
    </div>
  )
}

export function DashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null)
  const [loading, setLoading] = useState(true)
  const [err, setErr] = useState('')

  useEffect(() => {
    statsSvc.load()
      .then(setStats)
      .catch(e => setErr(e.message))
      .finally(() => setLoading(false))
  }, [])

  const cards = stats ? [
    { label: 'Total Users', value: fmt.number(stats.totalUsers), sub: `+${stats.newUsersThisWeek} this week`, icon: Users, color: 'text-blue-400', bg: 'bg-blue-500/10' },
    { label: 'Verified Users', value: fmt.number(stats.verifiedUsers), sub: `${Math.round(stats.verifiedUsers / Math.max(stats.totalUsers,1) * 100)}% verified`, icon: ShieldCheck, color: 'text-green-400', bg: 'bg-green-500/10' },
    { label: 'Pending KYC', value: stats.pendingVerifications, sub: 'Awaiting review', icon: Clock, color: 'text-brand', bg: 'bg-brand/10', highlight: true },
    { label: 'Active Jobs', value: fmt.number(stats.activeJobs), sub: 'Open listings', icon: Briefcase, color: 'text-purple-400', bg: 'bg-purple-500/10' },
    { label: 'Pending Payouts', value: stats.pendingWithdrawals, sub: fmt.currency(stats.pendingWithdrawalsValue), icon: Banknote, color: 'text-brand', bg: 'bg-brand/10', highlight: true },
    { label: 'Total Escrow', value: fmt.currency(stats.totalEscrow), sub: 'Locked in orders', icon: Wallet, color: 'text-indigo-400', bg: 'bg-indigo-500/10' },
    { label: 'Platform Revenue', value: fmt.currency(stats.totalRevenue), sub: 'Total fees earned', icon: TrendingUp, color: 'text-green-400', bg: 'bg-green-500/10' },
    { label: 'Active Disputes', value: stats.activeDisputes, sub: 'Open / under review', icon: Scale, color: 'text-red-400', bg: 'bg-red-500/10', highlight: stats.activeDisputes > 0 },
  ] : []

  return (
    <div className="space-y-6">
      {err && <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-sm">{err}</div>}

      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {loading
          ? Array.from({ length: 8 }).map((_, i) => <StatSkele key={i} />)
          : cards.map(c => (
            <div key={c.label} className={`stat-card ${c.highlight ? 'border-brand/20 bg-brand/5' : ''}`}>
              <div className="flex items-start justify-between mb-4">
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${c.bg}`}>
                  <c.icon className={`w-4.5 h-4.5 ${c.color}`} />
                </div>
              </div>
              <p className="text-2xl font-bold font-display text-white font-mono">{c.value}</p>
              <p className="text-xs text-white/50 mt-1">{c.label}</p>
              <p className="text-[10px] text-white/25 mt-0.5">{c.sub}</p>
            </div>
          ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="card p-5 xl:col-span-2">
          <h3 className="font-display font-bold text-white mb-1">Revenue & Escrow</h3>
          <p className="text-xs text-white/30 mb-5">Platform fee revenue vs funds in escrow</p>
          <ResponsiveContainer width="100%" height={220}>
            <AreaChart data={stats?.chartData ?? []} margin={{ top: 5, right: 5, bottom: 0, left: 0 }}>
              <defs>
                <linearGradient id="gr" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#FFD700" stopOpacity={0.15} />
                  <stop offset="95%" stopColor="#FFD700" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="ge" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#60a5fa" stopOpacity={0.12} />
                  <stop offset="95%" stopColor="#60a5fa" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#333" vertical={false} />
              <XAxis dataKey="month" tick={{ fill: '#ffffff40', fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: '#ffffff40', fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={v => `R${fmt.number(v)}`} width={55} />
              <Tooltip content={<TIP />} />
              <Area type="monotone" dataKey="revenue" stroke="#FFD700" strokeWidth={2} fill="url(#gr)" dot={false} />
              <Area type="monotone" dataKey="escrow" stroke="#60a5fa" strokeWidth={2} fill="url(#ge)" dot={false} />
            </AreaChart>
          </ResponsiveContainer>
          <div className="flex items-center gap-5 mt-3">
            {[['#FFD700','Revenue'], ['#60a5fa','Escrow']].map(([c,l]) => (
              <div key={l} className="flex items-center gap-1.5 text-xs text-white/40">
                <span className="w-2 h-2 rounded-full" style={{ background: c }} />{l}
              </div>
            ))}
          </div>
        </div>

        {/* Quick actions */}
        <div className="card p-5">
          <h3 className="font-display font-bold text-white mb-4">Quick Actions</h3>
          <div className="space-y-1.5">
            {[
              { label: 'Review KYC Submissions', to: '/verification', count: stats?.pendingVerifications, color: 'text-brand' },
              { label: 'Process Withdrawals', to: '/withdrawals', count: stats?.pendingWithdrawals, color: 'text-brand' },
              { label: 'Resolve Disputes', to: '/disputes', count: stats?.activeDisputes, color: 'text-red-400' },
              { label: 'Manage Users', to: '/users', color: 'text-white/50' },
              { label: 'Moderate Jobs', to: '/jobs', color: 'text-white/50' },
            ].map(a => (
              <Link
                key={a.to}
                to={a.to}
                className="flex items-center justify-between p-3 rounded-lg hover:bg-surface-alt border border-transparent hover:border-border transition-all group"
              >
                <span className="text-sm text-white/70 group-hover:text-white transition-colors">{a.label}</span>
                <div className="flex items-center gap-2">
                  {a.count !== undefined && a.count > 0 && (
                    <span className={`text-xs font-bold font-mono ${a.color}`}>{a.count}</span>
                  )}
                  <ArrowRight className="w-3.5 h-3.5 text-white/20 group-hover:text-white/60 transition-colors" />
                </div>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
