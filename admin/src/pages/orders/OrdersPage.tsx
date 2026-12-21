import { useEffect, useState } from 'react'
import { orderSvc } from '@/services/api'
import type { Order } from '@/types'
import { fmt } from '@/utils'
import { Badge, Avatar, EmptyState, FilterTabs, SearchInput, Skele } from '@/components/ui'
import { ShoppingBag, TrendingUp, CheckCircle, XCircle } from 'lucide-react'

export function OrdersPage() {
  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('all')
  const [search, setSearch] = useState('')

  useEffect(() => {
    setLoading(true)
    orderSvc.list(filter).then(({ data }) => {
      setOrders(data)
      setLoading(false)
    })
  }, [filter])

  const filtered = orders.filter(o => {
    if (!search) return true
    const s = search.toLowerCase()
    return (
      o.buyer?.display_name?.toLowerCase().includes(s) ||
      o.seller?.display_name?.toLowerCase().includes(s) ||
      o.id.toLowerCase().includes(s)
    )
  })

  const totalRevenue = orders
    .filter(o => o.status === 'completed')
    .reduce((sum, o) => sum + Number(o.fee ?? 0), 0)

  const totalVolume = orders
    .filter(o => o.status === 'completed')
    .reduce((sum, o) => sum + Number(o.amount ?? 0), 0)

  return (
    <div className="space-y-5">
      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: 'Total Orders', value: orders.length, icon: ShoppingBag, c: 'text-blue-400 bg-blue-500/10' },
          { label: 'Completed', value: orders.filter(o => o.status === 'completed').length, icon: CheckCircle, c: 'text-green-400 bg-green-500/10' },
          { label: 'Platform Revenue', value: fmt.currency(totalRevenue), icon: TrendingUp, c: 'text-brand bg-brand/10' },
          { label: 'Total Volume', value: fmt.currency(totalVolume), icon: TrendingUp, c: 'text-purple-400 bg-purple-500/10' },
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
          <SearchInput value={search} onChange={setSearch} placeholder="Search by buyer, seller or order ID…" />
          <FilterTabs
            value={filter}
            onChange={setFilter}
            options={[
              { label: 'All', value: 'all' },
              { label: 'Pending', value: 'pending' },
              { label: 'Awaiting Review', value: 'awaiting_approval' },
              { label: 'In Progress', value: 'in_progress' },
              { label: 'Completed', value: 'completed' },
              { label: 'Disputed', value: 'disputed' },
              { label: 'Cancelled', value: 'cancelled' },
            ]}
          />
        </div>

        {loading ? (
          <div className="p-6 space-y-3">{Array.from({ length: 5 }).map((_, i) => <Skele key={i} className="h-12" />)}</div>
        ) : filtered.length === 0 ? (
          <EmptyState icon={ShoppingBag} title="No orders found" desc="No orders match your current filters." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border/40">
                  {['Order ID', 'Buyer', 'Seller', 'Amount', 'Fee', 'Status', 'Created'].map(h => (
                    <th key={h} className="tbl-head">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map(o => (
                  <tr key={o.id} className="tbl-row">
                    <td className="tbl-cell">
                      <span className="font-mono text-[11px] text-white/40">{o.id.slice(0, 12)}…</span>
                    </td>
                    <td className="tbl-cell">
                      <div className="flex items-center gap-2">
                        <Avatar url={o.buyer?.avatar_url} name={o.buyer?.display_name} />
                        <span className="text-sm text-white/80 whitespace-nowrap">{o.buyer?.display_name}</span>
                      </div>
                    </td>
                    <td className="tbl-cell">
                      <div className="flex items-center gap-2">
                        <Avatar url={o.seller?.avatar_url} name={o.seller?.display_name} />
                        <span className="text-sm text-white/80 whitespace-nowrap">{o.seller?.display_name}</span>
                      </div>
                    </td>
                    <td className="tbl-cell font-mono font-bold text-white">{fmt.currency(o.amount)}</td>
                    <td className="tbl-cell font-mono text-xs text-white/50">{fmt.currency(o.fee)}</td>
                    <td className="tbl-cell"><Badge status={o.status} /></td>
                    <td className="tbl-cell text-xs text-white/30 whitespace-nowrap">{fmt.relative(o.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
