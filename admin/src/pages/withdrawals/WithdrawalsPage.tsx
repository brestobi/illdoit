import { useEffect, useState } from 'react'
import { withdrawalSvc, auditSvc } from '@/services/api'
import type { WithdrawalRequest } from '@/types'
import { fmt, exportCSV } from '@/utils'
import { Badge, Avatar, EmptyState, Drawer, FilterTabs, SearchInput, SectionLabel, InfoRow, Skele } from '@/components/ui'
import { toast } from 'sonner'
import { Banknote, CheckCircle, XCircle, Clock, Download, ChevronRight, Loader2 } from 'lucide-react'

function WithdrawalDrawer({ w, onClose, onAction }: {
  w: WithdrawalRequest; onClose: () => void; onAction: () => void
}) {
  const [loading, setLoading] = useState(false)
  const [rejReason, setRejReason] = useState('')
  const [step, setStep] = useState<'view' | 'reject'>('view')

  const markPaid = async () => {
    setLoading(true)
    const { error } = await withdrawalSvc.approve(w.id, w.user_id, w.amount)
    if (error) { toast.error('Failed: ' + (error as any).message); setLoading(false); return }
    toast.success(`Payment of ${fmt.currency(w.amount)} confirmed`)
    setLoading(false); onAction(); onClose()
  }

  const reject = async () => {
    if (!rejReason.trim()) { toast.error('Enter a rejection reason'); return }
    setLoading(true)
    const { error } = await withdrawalSvc.reject(w.id, rejReason)
    if (error) { toast.error('Failed: ' + (error as any).message); setLoading(false); return }
    toast.success('Withdrawal rejected')
    setLoading(false); onAction(); onClose()
  }

  return (
    <Drawer title="Withdrawal Request" subtitle={`${w.user?.display_name} · ${fmt.currency(w.amount)}`} onClose={onClose}>
      <div className="p-5 space-y-5">
        {/* Amount hero */}
        <div className="text-center py-6 bg-surface-alt rounded-xl border border-border">
          <p className="text-4xl font-bold font-display text-white font-mono">{fmt.currency(w.amount)}</p>
          <p className="text-xs text-white/40 mt-1">Withdrawal Request</p>
          <div className="mt-3 flex justify-center"><Badge status={w.status} /></div>
        </div>

        {/* User */}
        <div>
          <SectionLabel>Requested By</SectionLabel>
          <div className="flex items-center gap-3 p-3 card-raised border border-border rounded-xl">
            <Avatar url={w.user?.avatar_url} name={w.user?.display_name} size="md" />
            <div>
              <p className="text-sm font-semibold text-white">{w.user?.display_name}</p>
              <p className="text-xs text-white/40">{w.user?.email}</p>
              <p className="text-xs text-white/30 mt-0.5">Balance: {fmt.currency(w.user?.balance ?? 0)}</p>
            </div>
          </div>
        </div>

        {/* Banking */}
        <div>
          <SectionLabel>Banking Details</SectionLabel>
          <div className="card p-3 space-y-0">
            <InfoRow label="Bank" value={w.bank_name} />
            <InfoRow label="Account Holder" value={w.account_holder} />
            <InfoRow label="Account Number" value={w.account_number} />
            <InfoRow label="Branch Code" value={w.branch_code} />
            <InfoRow label="Account Type" value={w.account_type} />
            <InfoRow label="Requested" value={fmt.relative(w.created_at)} />
            {w.rejection_reason && <InfoRow label="Rejection Reason" value={w.rejection_reason} />}
          </div>
        </div>

        {step === 'reject' && (
          <div>
            <SectionLabel>Rejection Reason</SectionLabel>
            <textarea
              value={rejReason}
              onChange={e => setRejReason(e.target.value)}
              placeholder="Explain why this withdrawal is being rejected..."
              rows={3}
              className="input resize-none"
            />
          </div>
        )}
      </div>

      {w.status === 'pending' && (
        <div className="p-5 border-t border-border space-y-2">
          {step === 'view' ? (
            <>
              <button onClick={markPaid} disabled={loading} className="btn-primary w-full py-3 flex items-center justify-center gap-2">
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-4 h-4" />}
                Mark as Paid / Processed
              </button>
              <button onClick={() => setStep('reject')} disabled={loading} className="btn-danger w-full py-2.5">
                Reject Withdrawal
              </button>
            </>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <button onClick={() => setStep('view')} className="btn-ghost py-2.5">Cancel</button>
              <button onClick={reject} disabled={loading} className="btn-danger py-2.5">Confirm Reject</button>
            </div>
          )}
        </div>
      )}
    </Drawer>
  )
}

export function WithdrawalsPage() {
  const [items, setItems] = useState<WithdrawalRequest[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<WithdrawalRequest | null>(null)

  const load = async () => {
    setLoading(true)
    const { data } = await withdrawalSvc.list(filter as any)
    setItems(data)
    setLoading(false)
  }

  useEffect(() => { load() }, [filter])

  const filtered = items.filter(w => {
    if (!search) return true
    const s = search.toLowerCase()
    return (
      w.user?.display_name?.toLowerCase().includes(s) ||
      w.user?.email?.toLowerCase().includes(s) ||
      w.bank_name.toLowerCase().includes(s) ||
      w.account_holder.toLowerCase().includes(s)
    )
  })

  const totalPending = items.filter(w => w.status === 'pending').reduce((s, w) => s + w.amount, 0)

  return (
    <div className="space-y-5">
      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: 'Pending Value', value: fmt.currency(totalPending), icon: Banknote, c: 'text-brand bg-brand/10' },
          { label: 'Pending Count', value: items.filter(w => w.status === 'pending').length, icon: Clock, c: 'text-brand bg-brand/10' },
          { label: 'Processed', value: items.filter(w => w.status === 'processed').length, icon: CheckCircle, c: 'text-green-400 bg-green-500/10' },
          { label: 'Rejected', value: items.filter(w => w.status === 'rejected').length, icon: XCircle, c: 'text-red-400 bg-red-500/10' },
        ].map(s => (
          <div key={s.label} className="stat-card flex items-center gap-3">
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${s.c}`}>
              <s.icon className="w-4.5 h-4.5" />
            </div>
            <div>
              <p className="text-lg font-bold font-display text-white font-mono">{loading ? '—' : s.value}</p>
              <p className="text-xs text-white/40">{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 p-4 border-b border-border">
          <SearchInput value={search} onChange={setSearch} placeholder="Search by name, email, bank..." />
          <div className="flex items-center gap-2">
            <FilterTabs
              value={filter}
              onChange={setFilter}
              options={[
                { label: 'All', value: 'all' },
                { label: 'Pending', value: 'pending' },
                { label: 'Processed', value: 'processed' },
                { label: 'Rejected', value: 'rejected' },
              ]}
            />
            <button
              onClick={() => exportCSV(filtered.map(w => ({
                name: w.user?.display_name, email: w.user?.email,
                amount: w.amount, bank: w.bank_name, account: w.account_number,
                branch: w.branch_code, type: w.account_type, status: w.status, date: w.created_at,
              })), 'withdrawals')}
              className="btn-ghost py-2 px-3 flex items-center gap-1.5 text-xs"
            >
              <Download className="w-3.5 h-3.5" /> CSV
            </button>
          </div>
        </div>

        {loading ? (
          <div className="p-6 space-y-3">{Array.from({ length: 5 }).map((_, i) => <Skele key={i} className="h-12" />)}</div>
        ) : filtered.length === 0 ? (
          <EmptyState icon={Banknote} title="No withdrawals" desc="No requests match your filters." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border/40">
                  {['User', 'Amount', 'Bank', 'Account', 'Branch', 'Type', 'Status', 'Requested', ''].map(h => (
                    <th key={h} className="tbl-head">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map(w => (
                  <tr key={w.id} className="tbl-row">
                    <td className="tbl-cell">
                      <div className="flex items-center gap-2">
                        <Avatar url={w.user?.avatar_url} name={w.user?.display_name} />
                        <div>
                          <p className="text-sm font-medium text-white">{w.user?.display_name}</p>
                          <p className="text-xs text-white/30">{w.user?.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="tbl-cell font-bold text-white font-mono">{fmt.currency(w.amount)}</td>
                    <td className="tbl-cell text-white/60">{w.bank_name}</td>
                    <td className="tbl-cell font-mono text-xs text-white/50">{w.account_number}</td>
                    <td className="tbl-cell font-mono text-xs text-white/50">{w.branch_code}</td>
                    <td className="tbl-cell text-xs text-white/50 capitalize">{w.account_type}</td>
                    <td className="tbl-cell"><Badge status={w.status} /></td>
                    <td className="tbl-cell text-xs text-white/40">{fmt.relative(w.created_at)}</td>
                    <td className="tbl-cell">
                      <button onClick={() => setSelected(w)} className="flex items-center gap-1 text-xs font-semibold text-brand hover:text-brand-light transition-colors">
                        Manage <ChevronRight className="w-3 h-3" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selected && <WithdrawalDrawer w={selected} onClose={() => setSelected(null)} onAction={load} />}
    </div>
  )
}
