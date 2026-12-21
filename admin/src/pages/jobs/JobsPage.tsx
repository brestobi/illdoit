import { ApplicationsPanel } from './ApplicationsPanel'
import { useEffect, useState } from 'react'
import { jobSvc, auditSvc } from '@/services/api'
import type { Job } from '@/types'
import { fmt } from '@/utils'
import { Badge, EmptyState, FilterTabs, SearchInput, Skele } from '@/components/ui'
import { toast } from 'sonner'
import { Briefcase, EyeOff, Trash2, AlertTriangle } from 'lucide-react'

export function JobsPage() {
  const [jobs, setJobs] = useState<Job[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('all')
  const [search, setSearch] = useState('')

  const load = async () => {
    setLoading(true)
    const { data } = await jobSvc.list(filter)
    setJobs(data)
    setLoading(false)
  }

  useEffect(() => { load() }, [filter])

  const filtered = jobs.filter(j => {
    if (!search) return true
    const s = search.toLowerCase()
    return j.title.toLowerCase().includes(s) || j.client?.display_name?.toLowerCase().includes(s) || j.category?.toLowerCase().includes(s)
  })

  const hide = async (id: string, title: string) => {
    if (!confirm(`Hide job "${title}"?`)) return
    const { error } = await jobSvc.hide(id)
    if (error) { toast.error(error.message); return }
    await auditSvc.log('job.hidden', id, { title })
    toast.success('Job hidden')
    load()
  }

  const del = async (id: string, title: string) => {
    if (!confirm(`Permanently delete job "${title}"? This cannot be undone.`)) return
    const { error } = await jobSvc.delete(id)
    if (error) { toast.error(error.message); return }
    await auditSvc.log('job.deleted', id, { title })
    toast.success('Job deleted')
    load()
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: 'Open Jobs', value: jobs.filter(j => j.status === 'open').length, c: 'text-brand bg-brand/10' },
          { label: 'In Progress', value: jobs.filter(j => j.status === 'in_progress').length, c: 'text-blue-400 bg-blue-500/10' },
          { label: 'Completed', value: jobs.filter(j => j.status === 'completed').length, c: 'text-green-400 bg-green-500/10' },
        ].map(s => (
          <div key={s.label} className="stat-card">
            <p className="text-2xl font-bold font-display text-white">{loading ? '—' : s.value}</p>
            <p className="text-xs text-white/40 mt-1">{s.label}</p>
          </div>
        ))}
      </div>

      <div className="card overflow-hidden">
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 p-4 border-b border-border">
          <SearchInput value={search} onChange={setSearch} placeholder="Search by title, client or category…" />
          <FilterTabs
            value={filter}
            onChange={setFilter}
            options={[
              { label: 'All', value: 'all' },
              { label: 'Open', value: 'open' },
              { label: 'In Progress', value: 'in_progress' },
              { label: 'Completed', value: 'completed' },
              { label: 'Cancelled', value: 'cancelled' },
            ]}
          />
        </div>

        {loading ? (
          <div className="p-6 space-y-3">{Array.from({ length: 5 }).map((_, i) => <Skele key={i} className="h-14" />)}</div>
        ) : filtered.length === 0 ? (
          <EmptyState icon={Briefcase} title="No jobs found" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border/40">
                  {['Title', 'Client', 'Category', 'Budget', 'Deadline', 'Status', 'Posted', 'Applications', 'Actions'].map(h => (
                    <th key={h} className="tbl-head">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map(j => (
                  <tr key={j.id} className="tbl-row">
                    <td className="tbl-cell max-w-[200px]">
                      <p className="font-medium text-white truncate">{j.title}</p>
                    </td>
                    <td className="tbl-cell text-white/60 text-xs">{j.client?.display_name ?? '—'}</td>
                    <td className="tbl-cell text-white/50 text-xs capitalize">{j.category}</td>
                    <td className="tbl-cell font-mono font-bold text-white text-sm">{fmt.currency(j.budget)}</td>
                    <td className="tbl-cell text-xs text-white/40 whitespace-nowrap">{j.deadline ? fmt.date(j.deadline) : '—'}</td>
                    <td className="tbl-cell"><Badge status={j.status} /></td>
                    <td className="tbl-cell text-xs text-white/30 whitespace-nowrap">{fmt.relative(j.created_at)}</td>
                    <ApplicationsPanel job={j}/>
                    <td className="tbl-cell">
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => hide(j.id, j.title)}
                          className="p-1.5 rounded-lg hover:bg-orange-500/10 text-white/30 hover:text-orange-400 transition-colors"
                          title="Hide"
                        >
                          <EyeOff className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => del(j.id, j.title)}
                          className="p-1.5 rounded-lg hover:bg-red-500/10 text-white/30 hover:text-red-400 transition-colors"
                          title="Delete"
                        >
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
