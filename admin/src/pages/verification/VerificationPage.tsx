import { useEffect, useState } from 'react'
import { userSvc, auditSvc } from '@/services/api'
import { supabase } from '@/lib/supabase'
import type { User } from '@/types'
import { fmt, getInitials } from '@/utils'
import { Badge, Avatar, EmptyState, Drawer, FilterTabs, SearchInput, SectionLabel, InfoRow, Skele } from '@/components/ui'
import { toast } from 'sonner'
import { ShieldCheck, Clock, XCircle, ChevronRight, Image, Loader2, CheckCircle2, AlertCircle } from 'lucide-react'

function DocImage({ label, path }: { label: string; path?: string | null }) {
  const [url, setUrl] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    async function resolveUrl() {
      if (!path) { setUrl(null); return }
      
      if (path.startsWith('http')) {
        setUrl(path)
        return
      }

      setLoading(true)
      try {
        // Use signed URL for security (especially if bucket is private)
        // 1 hour expiry (3600 seconds)
        const { data, error } = await supabase.storage
          .from('verification-docs')
          .createSignedUrl(path, 3600)
        
        if (error) throw error
        setUrl(data.signedUrl)
      } catch (e) {
        console.error('[DocImage] Failed to sign URL:', e)
        setUrl(null)
      } finally {
        setLoading(false)
      }
    }

    resolveUrl()
  }, [path])

  return (
    <div>
      <p className="text-[10px] font-semibold uppercase tracking-widest text-white/30 mb-2">{label}</p>
      {url ? (
        <a href={url} target="_blank" rel="noreferrer" className="relative block">
          <img src={url} alt={label} className="w-full h-40 object-cover rounded-xl border border-border hover:border-brand transition-colors" />
          {loading && (
            <div className="absolute inset-0 bg-black/20 animate-pulse rounded-xl" />
          )}
        </a>
      ) : (
        <div className="w-full h-40 rounded-xl border border-border bg-surface-alt flex items-center justify-center">
          <div className="text-center">
            {loading ? <Loader2 className="w-6 h-6 text-brand animate-spin mx-auto mb-1" /> : <Image className="w-6 h-6 text-white/20 mx-auto mb-1" />}
            <p className="text-xs text-white/20">{loading ? 'Signing…' : path ? 'Error loading' : 'Not submitted'}</p>
          </div>
        </div>
      )}
    </div>
  )
}

function VerificationDrawer({ user, onClose, onAction }: {
  user: User; onClose: () => void; onAction: () => void
}) {
  const [loading, setLoading] = useState(false)
  const [rejectReason, setRejectReason] = useState('')
  const [step, setStep] = useState<'view' | 'reject'>('view')
  const meta = user.verification_metadata

  const approve = async () => {
    setLoading(true)
    const { error } = await userSvc.approveVerification(user.id)
    if (error) { toast.error('Failed: ' + error.message); setLoading(false); return }
    await auditSvc.log('verification.approved', user.id, { email: user.email })
    toast.success(`Verification approved for ${user.display_name}`)
    setLoading(false)
    onAction()
    onClose()
  }

  const reject = async () => {
    if (!rejectReason.trim()) { toast.error('Please enter a rejection reason'); return }
    setLoading(true)
    const { error } = await userSvc.rejectVerification(user.id, rejectReason)
    if (error) { toast.error('Failed: ' + error.message); setLoading(false); return }
    await auditSvc.log('verification.rejected', user.id, { email: user.email, reason: rejectReason })
    toast.success(`Verification rejected`)
    setLoading(false)
    onAction()
    onClose()
  }

  const resubmit = async () => {
    setLoading(true)
    await userSvc.requestResubmission(user.id)
    await auditSvc.log('verification.resubmit_requested', user.id)
    toast.success('Resubmission requested')
    setLoading(false)
    onAction()
    onClose()
  }

  return (
    <Drawer title="Verification Review" subtitle={user.email ?? user.phone ?? ''} onClose={onClose}>
      <div className="p-5 space-y-5">
        {/* Profile */}
        <div className="flex items-center gap-3 p-4 rounded-xl bg-surface-alt border border-border">
          <Avatar url={user.avatar_url} name={user.display_name} size="lg" />
          <div>
            <p className="font-bold text-white">{user.display_name}</p>
            <p className="text-xs text-white/40">{user.email ?? user.phone}</p>
            <div className="flex items-center gap-2 mt-1.5">
              <Badge status={user.verification_status} />
              <Badge status={user.user_type} />
            </div>
          </div>
        </div>

        {/* Meta */}
        <div>
          <SectionLabel>Submission Details</SectionLabel>
          <div className="card p-3 space-y-0">
            <InfoRow label="ID Type" value={meta?.id_type ?? '—'} />
            <InfoRow label="Submitted" value={meta?.submitted_at ? fmt.relative(meta.submitted_at) : '—'} />
            <InfoRow label="Member since" value={fmt.date(user.created_at)} />
            <InfoRow label="Rating" value={`${user.rating} ⭐ (${user.completed_jobs} jobs)`} />
          </div>
        </div>

        {/* Documents */}
        <div>
          <SectionLabel>Submitted Documents</SectionLabel>
          <div className="space-y-3">
            <DocImage label="Selfie / Liveness" path={meta?.selfie_url} />
            <DocImage label="ID Front" path={meta?.id_front_url} />
            <DocImage label="ID Back (if Smart Card)" path={meta?.id_back_url} />
          </div>
        </div>

        {/* Reject reason box */}
        {step === 'reject' && (
          <div>
            <SectionLabel>Rejection Reason</SectionLabel>
            <textarea
              value={rejectReason}
              onChange={e => setRejectReason(e.target.value)}
              placeholder="Explain clearly why the documents were rejected..."
              rows={4}
              className="input resize-none"
            />
          </div>
        )}
      </div>

      {/* Actions */}
      {user.verification_status === 'pending' && (
        <div className="p-5 border-t border-border space-y-2">
          {step === 'view' ? (
            <>
              <button onClick={approve} disabled={loading} className="btn-primary w-full py-3 flex items-center justify-center gap-2">
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                Approve Verification
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button onClick={() => setStep('reject')} disabled={loading} className="btn-danger py-2.5">
                  <XCircle className="w-3.5 h-3.5 mr-1.5 inline" /> Reject
                </button>
                <button onClick={resubmit} disabled={loading} className="btn-ghost py-2.5 flex items-center justify-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5" /> Resubmit
                </button>
              </div>
            </>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <button onClick={() => setStep('view')} className="btn-ghost py-2.5">Cancel</button>
              <button onClick={reject} disabled={loading} className="btn-danger py-2.5 flex items-center justify-center gap-1.5">
                {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
                Confirm Reject
              </button>
            </div>
          )}
        </div>
      )}
    </Drawer>
  )
}

export function VerificationPage() {
  const [users, setUsers] = useState<User[]>([])
  const [counts, setCounts] = useState({ pending: 0, verified: 0, rejected: 0 })
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('pending')
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<User | null>(null)

  const load = async () => {
    setLoading(true)
    const [listRes, countsRes] = await Promise.all([
      userSvc.list({ search, verification_status: filter }),
      userSvc.getVerificationCounts(search)
    ])
    setUsers(listRes.data)
    setCounts(countsRes)
    setLoading(false)
  }

  useEffect(() => { load() }, [filter, search])

  return (
    <div className="space-y-5">
      {/* Stats */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: 'Pending Review', count: counts.pending, icon: Clock, c: 'text-brand bg-brand/10' },
          { label: 'Verified', count: counts.verified, icon: ShieldCheck, c: 'text-green-400 bg-green-500/10' },
          { label: 'Rejected', count: counts.rejected, icon: XCircle, c: 'text-red-400 bg-red-500/10' },
        ].map(s => (
          <div key={s.label} className="stat-card flex items-center gap-3">
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${s.c}`}>
              <s.icon className="w-4.5 h-4.5" />
            </div>
            <div>
              <p className="text-xl font-bold font-display text-white">{loading ? '—' : s.count}</p>
              <p className="text-xs text-white/40">{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 p-4 border-b border-border">
          <SearchInput value={search} onChange={setSearch} placeholder="Search by name, email, phone..." />
          <FilterTabs
            value={filter}
            onChange={setFilter}
            options={[
              { label: 'All', value: 'all' },
              { label: 'Pending', value: 'pending' },
              { label: 'Verified', value: 'verified' },
              { label: 'Rejected', value: 'rejected' },
              { label: 'Unverified', value: 'unverified' },
            ]}
          />
        </div>

        {loading ? (
          <div className="p-6 space-y-3">{Array.from({ length: 5 }).map((_, i) => <Skele key={i} className="h-12" />)}</div>
        ) : users.length === 0 ? (
          <EmptyState icon={ShieldCheck} title="No users found" desc="Try adjusting your filters." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border/40">
                  {['User', 'Contact', 'Type', 'Status', 'Submitted', 'ID Type', ''].map(h => (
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
                        <span className="font-medium text-white">{u.display_name}</span>
                      </div>
                    </td>
                    <td className="tbl-cell text-white/50 text-xs">{u.email ?? u.phone ?? '—'}</td>
                    <td className="tbl-cell"><Badge status={u.user_type} /></td>
                    <td className="tbl-cell"><Badge status={u.verification_status} /></td>
                    <td className="tbl-cell text-white/40 text-xs">
                      {u.verification_metadata?.submitted_at ? fmt.relative(u.verification_metadata.submitted_at) : fmt.relative(u.created_at)}
                    </td>
                    <td className="tbl-cell text-white/40 text-xs">{u.verification_metadata?.id_type ?? '—'}</td>
                    <td className="tbl-cell">
                      <button
                        onClick={() => setSelected(u)}
                        className="flex items-center gap-1 text-xs font-semibold text-brand hover:text-brand-light transition-colors"
                      >
                        Review <ChevronRight className="w-3 h-3" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selected && (
        <VerificationDrawer user={selected} onClose={() => setSelected(null)} onAction={load} />
      )}
    </div>
  )
}
