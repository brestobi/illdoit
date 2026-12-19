import { useEffect, useState } from 'react'
import { disputeSvc, auditSvc } from '@/services/api'
import type { Dispute } from '@/types'
import { fmt } from '@/utils'
import { Badge, Avatar, EmptyState, Drawer, FilterTabs, SectionLabel, InfoRow, Skele } from '@/components/ui'
import { toast } from 'sonner'
import { Scale, AlertOctagon, CheckCircle, ChevronRight, Loader2, RefreshCw, ArrowRightLeft, X } from 'lucide-react'

function DisputeDrawer({ d, onClose, onAction }: {
  d: Dispute; onClose: () => void; onAction: () => void
}) {
  const [loading, setLoading] = useState(false)
  const [notes, setNotes] = useState('')
  const order = d.order

  const act = async (fn: () => Promise<{ error: any }>, label: string) => {
    setLoading(true)
    const { error } = await fn()
    if (error) { toast.error('Error: ' + error.message); setLoading(false); return }
    toast.success(label)
    setLoading(false); onAction(); onClose()
  }

  const setReview = async () => {
    setLoading(true)
    await disputeSvc.setUnderReview(d.id)
    toast.success('Dispute marked as under review')
    setLoading(false); onAction(); onClose()
  }

  return (
    <Drawer title="Dispute Resolution" subtitle={`Order · ${order?.id?.slice(0,8) ?? '—'}`} onClose={onClose}>
      <div className="p-5 space-y-5">
        {/* Status */}
        <div className="flex items-center justify-between p-3 card-raised rounded-xl border border-border">
          <span className="text-xs text-white/40">Status</span>
          <Badge status={d.status} />
        </div>

        {/* Parties */}
        <div>
          <SectionLabel>Parties Involved</SectionLabel>
          <div className="space-y-2">
            <div className="flex items-center gap-3 p-3 rounded-xl bg-blue-500/5 border border-blue-500/20">
              <Avatar url={order?.buyer?.avatar_url} name={order?.buyer?.display_name} size="md" />
              <div>
                <p className="text-[10px] text-blue-400 font-semibold uppercase tracking-wider">Buyer / Client</p>
                <p className="text-sm font-semibold text-white">{order?.buyer?.display_name ?? '—'}</p>
                <p className="text-xs text-white/40">{order?.buyer?.email}</p>
              </div>
            </div>
            <div className="flex items-center gap-3 p-3 rounded-xl bg-green-500/5 border border-green-500/20">
              <Avatar url={order?.seller?.avatar_url} name={order?.seller?.display_name} size="md" />
              <div>
                <p className="text-[10px] text-green-400 font-semibold uppercase tracking-wider">Seller / Freelancer</p>
                <p className="text-sm font-semibold text-white">{order?.seller?.display_name ?? '—'}</p>
                <p className="text-xs text-white/40">{order?.seller?.email}</p>
              </div>
            </div>
            <div className="flex items-center gap-3 p-3 rounded-xl bg-surface-alt border border-border">
              <Avatar url={d.raiser?.avatar_url} name={d.raiser?.display_name} size="md" />
              <div>
                <p className="text-[10px] text-white/30 font-semibold uppercase tracking-wider">Raised By</p>
                <p className="text-sm font-semibold text-white">{d.raiser?.display_name}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Order */}
        {order && (
          <div>
            <SectionLabel>Order Details</SectionLabel>
            <div className="card p-3 space-y-0">
              <InfoRow label="Order ID" value={<span className="font-mono text-xs">{order.id.slice(0,16)}…</span>} />
              <InfoRow label="Amount" value={fmt.currency(order.amount)} />
              <InfoRow label="Platform Fee" value={fmt.currency(order.fee)} />
              <InfoRow label="Order Status" value={<Badge status={order.status} />} />
            </div>
          </div>
        )}

        {/* Reason */}
        <div>
          <SectionLabel>Dispute Reason</SectionLabel>
          <div className="card-raised p-4 rounded-xl border border-border">
            <p className="text-xs font-semibold text-brand mb-1">{d.reason}</p>
            <p className="text-sm text-white/70 leading-relaxed">{d.description}</p>
          </div>
        </div>

        {/* Timeline */}
        <div>
          <SectionLabel>Timeline</SectionLabel>
          <div className="pl-3 border-l-2 border-border space-y-3">
            <div className="relative">
              <span className="absolute -left-[17px] w-3 h-3 rounded-full bg-brand border-2 border-dark" />
              <p className="text-xs text-white/30">{fmt.datetime(d.created_at)}</p>
              <p className="text-sm text-white">Dispute raised</p>
            </div>
            {d.status === 'under_review' && (
              <div className="relative">
                <span className="absolute -left-[17px] w-3 h-3 rounded-full bg-blue-500 border-2 border-dark" />
                <p className="text-sm text-white">Under admin review</p>
              </div>
            )}
            {d.resolved_at && (
              <div className="relative">
                <span className="absolute -left-[17px] w-3 h-3 rounded-full bg-green-500 border-2 border-dark" />
                <p className="text-xs text-white/30">{fmt.datetime(d.resolved_at)}</p>
                <p className="text-sm text-white">Resolved: {d.resolution_summary}</p>
              </div>
            )}
          </div>
        </div>

        {/* Admin notes */}
        {(d.status === 'open' || d.status === 'under_review') && (
          <div>
            <SectionLabel>Admin Notes (logged)</SectionLabel>
            <textarea
              value={notes}
              onChange={e => setNotes(e.target.value)}
              placeholder="Add resolution notes..."
              rows={2}
              className="input resize-none"
            />
          </div>
        )}
      </div>

      {/* Actions */}
      {(d.status === 'open' || d.status === 'under_review') && (
        <div className="p-5 border-t border-border space-y-2">
          {d.status === 'open' && (
            <button onClick={setReview} disabled={loading} className="btn-ghost w-full py-2.5">
              Mark as Under Review
            </button>
          )}
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => act(() => disputeSvc.releaseToSeller(d), 'Funds released to seller')}
              disabled={loading}
              className="py-2.5 rounded-lg bg-green-500/15 border border-green-500/20 text-green-400 text-sm font-semibold hover:bg-green-500/25 transition-colors flex items-center justify-center gap-1.5"
            >
              <CheckCircle className="w-3.5 h-3.5" /> Release to Seller
            </button>
            <button
              onClick={() => act(() => disputeSvc.refundBuyer(d), 'Refund issued to buyer')}
              disabled={loading}
              className="py-2.5 rounded-lg bg-blue-500/15 border border-blue-500/20 text-blue-400 text-sm font-semibold hover:bg-blue-500/25 transition-colors flex items-center justify-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Refund Buyer
            </button>
          </div>
          <button
            onClick={() => act(() => disputeSvc.resolve(d.id, notes || 'Dispute closed by admin'), 'Dispute closed')}
            disabled={loading}
            className="btn-ghost w-full py-2.5 flex items-center justify-center gap-1.5"
          >
            {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <X className="w-3.5 h-3.5" />}
            Close Dispute
          </button>
        </div>
      )}
    </Drawer>
  )
}

export function DisputesPage() {
  const [items, setItems] = useState<Dispute[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('all')
  const [selected, setSelected] = useState<Dispute | null>(null)

  const load = async () => {
    setLoading(true)
    const { data } = await disputeSvc.list()
    setItems(data)
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  const filtered = filter === 'all' ? items : items.filter(d => d.status === filter)

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: 'Open', count: items.filter(d => d.status === 'open').length, c: 'text-red-400 bg-red-500/10' },
          { label: 'Under Review', count: items.filter(d => d.status === 'under_review').length, c: 'text-blue-400 bg-blue-500/10' },
          { label: 'Resolved', count: items.filter(d => d.status === 'resolved').length, c: 'text-green-400 bg-green-500/10' },
        ].map(s => (
          <div key={s.label} className="stat-card flex items-center gap-3">
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${s.c}`}>
              <Scale className="w-4.5 h-4.5" />
            </div>
            <div>
              <p className="text-xl font-bold font-display text-white">{loading ? '—' : s.count}</p>
              <p className="text-xs text-white/40">{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="card overflow-hidden">
        <div className="p-4 border-b border-border">
          <FilterTabs
            value={filter}
            onChange={setFilter}
            options={[
              { label: 'All', value: 'all' },
              { label: 'Open', value: 'open' },
              { label: 'Under Review', value: 'under_review' },
              { label: 'Resolved', value: 'resolved' },
              { label: 'Cancelled', value: 'cancelled' },
            ]}
          />
        </div>

        {loading ? (
          <div className="p-6 space-y-3">{Array.from({ length: 4 }).map((_, i) => <Skele key={i} className="h-20" />)}</div>
        ) : filtered.length === 0 ? (
          <EmptyState icon={Scale} title="No disputes" desc="No disputes match this filter." />
        ) : (
          <div className="divide-y divide-border/40">
            {filtered.map(d => (
              <div key={d.id} className="p-4 hover:bg-surface-alt/30 transition-colors cursor-pointer" onClick={() => setSelected(d)}>
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-2">
                      <Badge status={d.status} />
                      <span className="text-xs font-mono text-white/30">{d.order?.id?.slice(0,12)}…</span>
                      <span className="ml-auto text-xs text-white/30">{fmt.relative(d.created_at)}</span>
                    </div>
                    <div className="flex items-center gap-4 mb-2">
                      <div className="flex items-center gap-1.5">
                        <Avatar url={d.order?.buyer?.avatar_url} name={d.order?.buyer?.display_name} />
                        <span className="text-xs text-white/60">{d.order?.buyer?.display_name}</span>
                      </div>
                      <span className="text-white/20 text-xs">vs</span>
                      <div className="flex items-center gap-1.5">
                        <Avatar url={d.order?.seller?.avatar_url} name={d.order?.seller?.display_name} />
                        <span className="text-xs text-white/60">{d.order?.seller?.display_name}</span>
                      </div>
                    </div>
                    <p className="text-xs font-semibold text-brand mb-0.5">{d.reason}</p>
                    <p className="text-xs text-white/40 line-clamp-2">{d.description}</p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-white/20 shrink-0 mt-1" />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {selected && <DisputeDrawer d={selected} onClose={() => setSelected(null)} onAction={load} />}
    </div>
  )
}
