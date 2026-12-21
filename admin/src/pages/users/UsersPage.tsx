import { useEffect, useState } from 'react'
import { userSvc, auditSvc, txSvc } from '@/services/api'
import { walletSvc } from '@/services/wallet'
import { useAuth } from '@/contexts/AuthContext'
import type { User } from '@/types'
import { fmt } from '@/utils'
import { generateTransactionPDF } from '@/utils/pdf'
import {
  Badge, Avatar, EmptyState, Drawer, FilterTabs,
  SearchInput, SectionLabel, InfoRow, Skele,
} from '@/components/ui'
import { toast } from 'sonner'
import {
  Users, ShieldCheck, ShieldOff, UserX, ChevronRight,
  Loader2, Star, Briefcase, Wallet, FileDown, Trash2
} from 'lucide-react'

function UserDrawer({ user, onClose, onAction }: {
  user: User; onClose: () => void; onAction: () => void
}) {
  const { isAdmin: isCurrentAdmin } = useAuth()
  const [loading, setLoading] = useState(false)
  const [pdfLoading, setPdfLoading] = useState(false)
  const [walletOpen, setWalletOpen] = useState(false)
  const [available, setAvailable] = useState(String(user.balance ?? 0))
  const [held, setHeld] = useState(String(user.escrow_balance ?? 0))
  const [reason, setReason] = useState('')

  const act = async (updates: Partial<User> & Record<string, unknown>, label: string, auditAction: string) => {
    setLoading(true)
    const { error } = await userSvc.update(user.id, updates)
    if (error) { toast.error('Failed: ' + error.message); setLoading(false); return }
    await auditSvc.log(auditAction, user.id, { email: user.email ?? user.phone, ...updates })
    toast.success(label)
    setLoading(false); onAction(); onClose()
  }

  const del = async () => {
    if (!window.confirm(`Are you sure you want to PERMANENTLY delete ${user.display_name}'s account? This cannot be undone.`)) return
    setLoading(true)
    const { error } = await userSvc.delete(user.id)
    if (error) { toast.error('Failed: ' + error.message); setLoading(false); return }
    await auditSvc.log('user.deleted', user.id, { email: user.email ?? user.phone, display_name: user.display_name })
    toast.success('Account deleted successfully')
    setLoading(false); onAction(); onClose()
  }

  const downloadStatement = async () => {
    setPdfLoading(true)
    try {
      const { data, error } = await txSvc.listByUser(user.id)
      if (error) throw error
      await generateTransactionPDF(user, data || [])
      await auditSvc.log('user.statement_downloaded', user.id, { email: user.email })
      toast.success('Statement generated successfully')
    } catch (e: any) {
      toast.error('Failed to generate statement: ' + e.message)
    } finally {
      setPdfLoading(false)
    }
  }

  const saveWallet = async () => {
    const nextAvailable = Number(available)
    const nextHeld = Number(held)
    if (!Number.isFinite(nextAvailable) || !Number.isFinite(nextHeld) || nextAvailable < 0 || nextHeld < 0 || !reason.trim()) {
      toast.error('Enter valid non-negative balances and an adjustment reason.')
      return
    }
    setLoading(true)
    const { error } = await walletSvc.adjust(user.id, nextAvailable, nextHeld, reason)
    setLoading(false)
    if (error) { toast.error('Wallet update failed: ' + error.message); return }
    toast.success('Wallet updated and recorded in the audit log.')
    onAction()
    onClose()
  }

  return (
    <Drawer title="User Profile" subtitle={user.email ?? user.phone ?? user.id} onClose={onClose}>
      <div className="p-5 space-y-5">
        {/* Header */}
        <div className="flex items-center gap-4 p-4 card-raised rounded-xl border border-border">
          <Avatar url={user.avatar_url} name={user.display_name} size="lg" />
          <div className="flex-1 min-w-0">
            <p className="font-bold text-white text-lg">{user.display_name}</p>
            <p className="text-xs text-white/40 truncate">{user.email ?? '—'}</p>
            <p className="text-xs text-white/30 truncate">{user.phone ?? '—'}</p>
            <div className="flex items-center gap-2 mt-2 flex-wrap">
              <Badge status={user.verification_status} />
              <Badge status={user.user_type} />
              {user.is_verified && <Badge status="verified" label="ID Verified" />}
            </div>
          </div>
          <button
            onClick={downloadStatement}
            disabled={pdfLoading}
            className="w-10 h-10 rounded-xl bg-brand/10 border border-brand/20 flex items-center justify-center text-brand hover:bg-brand hover:text-black transition-all shrink-0"
            title="Download Statement"
          >
            {pdfLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <FileDown className="w-5 h-5" />}
          </button>
        </div>

        {/* Stats */}
        <div className="card-raised border border-border rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold text-white">Wallet</p>
              <p className="text-xs text-white/40">Available {fmt.currency(user.balance ?? 0)} · Held {fmt.currency(user.escrow_balance ?? 0)}</p>
            </div>
            {isCurrentAdmin && <button className="btn-secondary text-xs" onClick={() => setWalletOpen(v => !v)}>{walletOpen ? 'Close editor' : 'Edit wallet'}</button>}
          </div>
          {walletOpen && isCurrentAdmin && (
            <div className="space-y-3 border-t border-border pt-3">
              <label className="block text-xs text-white/60">Available balance (R)
                <input className="input mt-1" type="number" min="0" step="0.01" value={available} onChange={e => setAvailable(e.target.value)} />
              </label>
              <label className="block text-xs text-white/60">Held balance (R)
                <input className="input mt-1" type="number" min="0" step="0.01" value={held} onChange={e => setHeld(e.target.value)} />
              </label>
              <label className="block text-xs text-white/60">Reason for adjustment
                <textarea className="input mt-1" rows={2} maxLength={500} value={reason} onChange={e => setReason(e.target.value)} placeholder="Required for the audit record" />
              </label>
              <button className="btn-primary w-full" disabled={loading} onClick={saveWallet}>Save wallet balances</button>
            </div>
          )}
        </div>

        <div className="grid grid-cols-3 gap-2">
          {[
            { icon: Star, label: 'Rating', value: user.rating?.toFixed(1) ?? '—', c: 'text-brand' },
            { icon: Briefcase, label: 'Jobs Done', value: user.completed_jobs ?? 0, c: 'text-purple-400' },
            { icon: Wallet, label: 'Balance', value: fmt.currency(user.balance ?? 0), c: 'text-green-400' },
          ].map(s => (
            <div key={s.label} className="card-raised border border-border rounded-xl p-3 text-center">
              <s.icon className={`w-4 h-4 mx-auto mb-1 ${s.c}`} />
              <p className="text-sm font-bold text-white">{s.value}</p>
              <p className="text-[10px] text-white/30">{s.label}</p>
            </div>
          ))}
        </div>

        {/* Info */}
        <div>
          <SectionLabel>Account Info</SectionLabel>
          <div className="card p-3 space-y-0">
            <InfoRow label="User ID" value={<span className="font-mono text-[10px]">{user.id.slice(0, 20)}…</span>} />
            <InfoRow label="Location" value={user.location ?? '—'} />
            <InfoRow label="Skills" value={user.skills?.join(', ') || '—'} />
            <InfoRow label="Escrow Balance" value={fmt.currency(user.escrow_balance ?? 0)} />
            <InfoRow label="Profile Public" value={user.is_profile_public ? 'Yes' : 'No'} />
            <InfoRow label="Onboarding Done" value={user.is_onboarding_completed ? 'Yes' : 'No'} />
            <InfoRow label="Joined" value={fmt.date(user.created_at)} />
            <InfoRow label="Updated" value={fmt.relative(user.updated_at)} />
          </div>
        </div>

        {/* Bio */}
        {user.bio && (
          <div>
            <SectionLabel>Bio</SectionLabel>
            <p className="text-sm text-white/60 leading-relaxed card-raised border border-border rounded-xl p-3">{user.bio}</p>
          </div>
        )}
      </div>

      {/* Actions */}
      <div className="p-5 border-t border-border space-y-2">
        {isCurrentAdmin && (
          <div className="mb-4 pb-4 border-b border-border/40">
            <SectionLabel>Role Management</SectionLabel>
            <div className="flex items-center gap-2">
              <select
                className="input py-2"
                value={user.role}
                disabled={loading}
                onChange={(e) => act({ role: e.target.value }, `Role updated to ${e.target.value}`, 'user.role_update')}
              >
                <option value="client">Client (Default)</option>
                <option value="moderator">Moderator</option>
                <option value="admin">Administrator</option>
                <option value="viewer">Viewer</option>
              </select>
            </div>
          </div>
        )}
        <SectionLabel>Admin Actions</SectionLabel>
        <div className="grid grid-cols-2 gap-2">
          {user.verification_status !== 'verified' && (
            <button
              onClick={() => act({ verification_status: 'verified', is_verified: true }, `${user.display_name} manually verified`, 'user.manual_verify')}
              disabled={loading}
              className="py-2.5 rounded-lg bg-green-500/15 border border-green-500/20 text-green-400 text-sm font-semibold hover:bg-green-500/25 transition-colors flex items-center justify-center gap-1.5"
            >
              <ShieldCheck className="w-3.5 h-3.5" /> Verify Manually
            </button>
          )}
          {user.verification_status === 'verified' && (
            <button
              onClick={() => act({ verification_status: 'unverified', is_verified: false }, `${user.display_name} unverified`, 'user.unverify')}
              disabled={loading}
              className="py-2.5 rounded-lg bg-orange-500/15 border border-orange-500/20 text-orange-400 text-sm font-semibold hover:bg-orange-500/25 transition-colors flex items-center justify-center gap-1.5"
            >
              <ShieldOff className="w-3.5 h-3.5" /> Remove Verification
            </button>
          )}
          <button
            onClick={() => act({ is_profile_public: false } as any, `${user.display_name} profile hidden`, 'user.profile_hidden')}
            disabled={loading}
            className="py-2.5 rounded-lg bg-surface-alt border border-border text-white/60 text-sm font-semibold hover:bg-surface-raised transition-colors"
          >
            Hide Profile
          </button>
          <button
            onClick={() => act({ verification_status: 'rejected', is_verified: false } as any, `${user.display_name} suspended`, 'user.suspended')}
            disabled={loading}
            className="btn-danger py-2.5 col-span-2 flex items-center justify-center gap-1.5"
          >
            {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <UserX className="w-3.5 h-3.5" />}
            Suspend Account
          </button>
          <button
            onClick={del}
            disabled={loading}
            className="py-2.5 col-span-2 flex items-center justify-center gap-1.5 text-xs font-bold text-red-500/40 hover:text-red-500 transition-colors mt-2"
          >
            <Trash2 className="w-3 h-3" /> Delete Account Permanently
          </button>
        </div>
      </div>
    </Drawer>
  )
}

export function UsersPage() {
  const [users, setUsers] = useState<User[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [verFilter, setVerFilter] = useState('all')
  const [typeFilter, setTypeFilter] = useState('all')
  const [selected, setSelected] = useState<User | null>(null)

  const load = async () => {
    setLoading(true)
    const { data } = await userSvc.list({
      search,
      verification_status: verFilter,
      user_type: typeFilter,
    })
    setUsers(data)
    setLoading(false)
  }

  useEffect(() => { load() }, [search, verFilter, typeFilter])

  return (
    <div className="space-y-5">
      {/* Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
        {[
          { label: 'Total', value: users.length, c: 'text-blue-400 bg-blue-500/10' },
          { label: 'Verified', value: users.filter(u => u.verification_status === 'verified').length, c: 'text-green-400 bg-green-500/10' },
          { label: 'Pending KYC', value: users.filter(u => u.verification_status === 'pending').length, c: 'text-brand bg-brand/10' },
          { label: 'Individual employers', value: users.filter(u => u.user_type === 'employer').length, c: 'text-green-400 bg-green-500/10' },
          { label: 'Organisations', value: users.filter(u => u.user_type === 'organisation').length, c: 'text-blue-400 bg-blue-500/10' },
          { label: 'Job Seekers', value: users.filter(u => u.user_type === 'job_seeker' || u.user_type === 'both').length, c: 'text-purple-400 bg-purple-500/10' },
        ].map(s => (
          <div key={s.label} className="stat-card">
            <p className="text-2xl font-bold font-display text-white">{loading ? '—' : s.value}</p>
            <p className="text-xs text-white/40 mt-1">{s.label}</p>
          </div>
        ))}
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        <div className="flex flex-col gap-3 p-4 border-b border-border">
          <SearchInput value={search} onChange={setSearch} placeholder="Search by name, email or phone…" />
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <p className="text-[9px] font-semibold uppercase tracking-widest text-white/25 mb-1">Verification</p>
              <FilterTabs
                value={verFilter}
                onChange={setVerFilter}
                options={[
                  { label: 'All', value: 'all' },
                  { label: 'Pending', value: 'pending' },
                  { label: 'Verified', value: 'verified' },
                  { label: 'Rejected', value: 'rejected' },
                  { label: 'Unverified', value: 'unverified' },
                ]}
              />
            </div>
            <div>
              <p className="text-[9px] font-semibold uppercase tracking-widest text-white/25 mb-1">User Type</p>
              <FilterTabs
                value={typeFilter}
                onChange={setTypeFilter}
                options={[
                  { label: 'All', value: 'all' },
                  { label: 'Job Seeker', value: 'job_seeker' },
                  { label: 'Individual employer', value: 'employer' },
                  { label: 'Organisation', value: 'organisation' },
                  { label: 'Viewer', value: 'viewer' },
                ]}
              />
            </div>
            <p className="ml-auto text-xs text-white/25 self-end">{users.length} users</p>
          </div>
        </div>

        {loading ? (
          <div className="p-6 space-y-3">{Array.from({ length: 6 }).map((_, i) => <Skele key={i} className="h-12" />)}</div>
        ) : users.length === 0 ? (
          <EmptyState icon={Users} title="No users found" desc="Try adjusting your search or filters." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border/40">
                  {['User', 'Contact', 'Type', 'Verification', 'Rating', 'Balance', 'Escrow', 'Joined', ''].map(h => (
                    <th key={h} className="tbl-head">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {users.map(u => (
                  <tr key={u.id} className="tbl-row">
                    <td className="tbl-cell">
                      <div className="flex items-center gap-2.5">
                        <Avatar url={u.avatar_url} name={u.display_name} />
                        <span className="font-medium text-white whitespace-nowrap">{u.display_name}</span>
                      </div>
                    </td>
                    <td className="tbl-cell">
                      <p className="text-xs text-white/50 truncate max-w-[140px]">{u.email ?? '—'}</p>
                      <p className="text-xs text-white/30">{u.phone ?? '—'}</p>
                    </td>
                    <td className="tbl-cell"><Badge status={u.user_type} /></td>
                    <td className="tbl-cell"><Badge status={u.verification_status} /></td>
                    <td className="tbl-cell text-white/60 text-xs font-mono">{u.rating?.toFixed(1) ?? '—'} ⭐</td>
                    <td className="tbl-cell font-mono text-xs text-white">{fmt.currency(u.balance ?? 0)}</td>
                    <td className="tbl-cell font-mono text-xs text-white/50">{fmt.currency(u.escrow_balance ?? 0)}</td>
                    <td className="tbl-cell text-xs text-white/30 whitespace-nowrap">{fmt.date(u.created_at)}</td>
                    <td className="tbl-cell">
                      <button
                        onClick={() => setSelected(u)}
                        className="flex items-center gap-1 text-xs font-semibold text-brand hover:text-brand-light transition-colors whitespace-nowrap"
                      >
                        View <ChevronRight className="w-3 h-3" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selected && <UserDrawer user={selected} onClose={() => setSelected(null)} onAction={load} />}
    </div>
  )
}
