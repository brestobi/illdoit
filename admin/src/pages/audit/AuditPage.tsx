import { useEffect, useState } from 'react'
import { auditSvc } from '@/services/api'
import { fmt } from '@/utils'
import { EmptyState, SearchInput, Skele } from '@/components/ui'
import {
  ScrollText, ShieldCheck, Banknote, Scale,
  UserX, LogIn, Briefcase, FileText,
} from 'lucide-react'

const ACTION_MAP: Record<string, { icon: any; color: string; label: string }> = {
  'verification.approved':         { icon: ShieldCheck, color: 'text-green-400 bg-green-500/10',  label: 'Verification Approved' },
  'verification.rejected':         { icon: ShieldCheck, color: 'text-red-400 bg-red-500/10',     label: 'Verification Rejected' },
  'verification.resubmit_requested':{ icon: ShieldCheck, color: 'text-blue-400 bg-blue-500/10',  label: 'Resubmission Requested' },
  'withdrawal.approved':           { icon: Banknote,    color: 'text-green-400 bg-green-500/10', label: 'Withdrawal Approved' },
  'withdrawal.rejected':           { icon: Banknote,    color: 'text-red-400 bg-red-500/10',     label: 'Withdrawal Rejected' },
  'dispute.release_seller':        { icon: Scale,       color: 'text-green-400 bg-green-500/10', label: 'Funds Released to Seller' },
  'dispute.refund_buyer':          { icon: Scale,       color: 'text-blue-400 bg-blue-500/10',   label: 'Refund Issued to Buyer' },
  'dispute.closed':                { icon: Scale,       color: 'text-white/40 bg-surface-alt',   label: 'Dispute Closed' },
  'user.manual_verify':            { icon: ShieldCheck, color: 'text-green-400 bg-green-500/10', label: 'Manual Verification' },
  'user.suspended':                { icon: UserX,       color: 'text-orange-400 bg-orange-500/10', label: 'User Suspended' },
  'user.unverify':                 { icon: UserX,       color: 'text-red-400 bg-red-500/10',     label: 'Verification Removed' },
  'user.balance_reset':            { icon: UserX,       color: 'text-red-400 bg-red-500/10',     label: 'Balance Reset' },
  'user.profile_hidden':           { icon: UserX,       color: 'text-orange-400 bg-orange-500/10', label: 'Profile Hidden' },
  'job.hidden':                    { icon: Briefcase,   color: 'text-orange-400 bg-orange-500/10', label: 'Job Hidden' },
  'job.deleted':                   { icon: Briefcase,   color: 'text-red-400 bg-red-500/10',     label: 'Job Deleted' },
  'service.hidden':                { icon: FileText,    color: 'text-orange-400 bg-orange-500/10', label: 'Service Hidden' },
  'service.deleted':               { icon: FileText,    color: 'text-red-400 bg-red-500/10',     label: 'Service Deleted' },
}

export function AuditPage() {
  const [logs, setLogs] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')

  useEffect(() => {
    auditSvc.list().then(({ data }) => {
      setLogs(data)
      setLoading(false)
    })
  }, [])

  const filtered = logs.filter(l => {
    if (!search) return true
    const s = search.toLowerCase()
    return (
      l.action?.toLowerCase().includes(s) ||
      JSON.stringify(l.metadata ?? {}).toLowerCase().includes(s) ||
      l.admin?.display_name?.toLowerCase().includes(s)
    )
  })

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <SearchInput value={search} onChange={setSearch} placeholder="Search actions, emails…" />
        <p className="text-xs text-white/25 ml-3 whitespace-nowrap">{filtered.length} entries</p>
      </div>

      <div className="card overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">{Array.from({ length: 6 }).map((_, i) => <Skele key={i} className="h-14" />)}</div>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={ScrollText}
            title="No audit logs yet"
            desc="Admin actions (approvals, rejections, etc.) will appear here automatically."
          />
        ) : (
          <div className="divide-y divide-border/40">
            {filtered.map((log, i) => {
              const meta = ACTION_MAP[log.action] ?? {
                icon: ScrollText,
                color: 'text-white/40 bg-surface-alt',
                label: log.action,
              }
              const Icon = meta.icon
              return (
                <div key={log.id ?? i} className="flex items-start gap-4 p-4 hover:bg-surface-alt/30 transition-colors">
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${meta.color}`}>
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-white">{meta.label}</p>
                      <span className="text-xs text-white/25 shrink-0">{log.created_at ? fmt.relative(log.created_at) : '—'}</span>
                    </div>
                    <p className="text-[10px] font-mono text-white/25 mt-0.5">{log.action}</p>
                    {log.admin && (
                      <p className="text-xs text-white/40 mt-0.5">
                        by <span className="text-white/60">{log.admin.display_name}</span>
                      </p>
                    )}
                    {log.metadata && Object.keys(log.metadata).length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {Object.entries(log.metadata).map(([k, v]) => (
                          <span key={k} className="text-[10px] font-mono bg-surface-alt border border-border rounded px-1.5 py-0.5 text-white/40">
                            {k}: <span className="text-white/60">{String(v)}</span>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
