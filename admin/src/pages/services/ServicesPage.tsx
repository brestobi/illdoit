import { useEffect, useState } from 'react'
import { serviceSvc, auditSvc } from '@/services/api'
import type { Service } from '@/types'
import { fmt } from '@/utils'
import { Badge, Avatar, EmptyState, SearchInput, Skele } from '@/components/ui'
import { toast } from 'sonner'
import { FileText, EyeOff, Trash2, Star } from 'lucide-react'

export function ServicesPage() {
  const [services, setServices] = useState<Service[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')

  const load = async () => {
    setLoading(true)
    const { data } = await serviceSvc.list()
    setServices(data)
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  const filtered = services.filter(s => {
    if (!search) return true
    const q = search.toLowerCase()
    return s.title.toLowerCase().includes(q) || s.user?.display_name?.toLowerCase().includes(q) || s.category?.toLowerCase().includes(q)
  })

  const hide = async (id: string, title: string) => {
    if (!confirm(`Hide service "${title}"?`)) return
    await serviceSvc.hide(id)
    await auditSvc.log('service.hidden', id, { title })
    toast.success('Service hidden')
    load()
  }

  const del = async (id: string, title: string) => {
    if (!confirm(`Permanently delete service "${title}"?`)) return
    await serviceSvc.delete(id)
    await auditSvc.log('service.deleted', id, { title })
    toast.success('Service deleted')
    load()
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: 'Total Services', value: services.length, c: 'text-blue-400' },
          { label: 'Active', value: services.filter(s => s.is_active).length, c: 'text-green-400' },
          { label: 'Hidden', value: services.filter(s => !s.is_active).length, c: 'text-orange-400' },
        ].map(s => (
          <div key={s.label} className="stat-card">
            <p className={`text-2xl font-bold font-display ${s.c}`}>{loading ? '—' : s.value}</p>
            <p className="text-xs text-white/40 mt-1">{s.label}</p>
          </div>
        ))}
      </div>

      <div className="card overflow-hidden">
        <div className="p-4 border-b border-border">
          <SearchInput value={search} onChange={setSearch} placeholder="Search by title, seller or category…" />
        </div>

        {loading ? (
          <div className="p-6 space-y-3">{Array.from({ length: 5 }).map((_, i) => <Skele key={i} className="h-14" />)}</div>
        ) : filtered.length === 0 ? (
          <EmptyState icon={FileText} title="No services found" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border/40">
                  {['Service', 'Seller', 'Category', 'Price', 'Delivery', 'Rating', 'Orders', 'Active', 'Actions'].map(h => (
                    <th key={h} className="tbl-head">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map(s => (
                  <tr key={s.id} className="tbl-row">
                    <td className="tbl-cell max-w-[180px]">
                      <p className="font-medium text-white truncate">{s.title}</p>
                    </td>
                    <td className="tbl-cell">
                      <div className="flex items-center gap-2">
                        <Avatar url={undefined} name={s.user?.display_name} />
                        <span className="text-xs text-white/60 whitespace-nowrap">{s.user?.display_name}</span>
                      </div>
                    </td>
                    <td className="tbl-cell text-xs text-white/50 capitalize">{s.category}</td>
                    <td className="tbl-cell font-mono font-bold text-white">{fmt.currency(s.price)}</td>
                    <td className="tbl-cell text-xs text-white/50">{s.delivery_time}d</td>
                    <td className="tbl-cell text-xs text-white/60 font-mono">
                      <span className="flex items-center gap-1"><Star className="w-3 h-3 text-brand" />{s.rating?.toFixed(1) ?? '—'}</span>
                    </td>
                    <td className="tbl-cell text-xs font-mono text-white/50">{s.total_orders}</td>
                    <td className="tbl-cell">
                      <Badge status={s.is_active ? 'active' : 'cancelled'} label={s.is_active ? 'Active' : 'Hidden'} />
                    </td>
                    <td className="tbl-cell">
                      <div className="flex items-center gap-1">
                        <button onClick={() => hide(s.id, s.title)} className="p-1.5 rounded-lg hover:bg-orange-500/10 text-white/30 hover:text-orange-400 transition-colors" title="Hide">
                          <EyeOff className="w-3.5 h-3.5" />
                        </button>
                        <button onClick={() => del(s.id, s.title)} className="p-1.5 rounded-lg hover:bg-red-500/10 text-white/30 hover:text-red-400 transition-colors" title="Delete">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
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
