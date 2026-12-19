import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'
import { format, formatDistanceToNow, parseISO, subDays, isAfter } from 'date-fns'

export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs))

export const fmt = {
  currency: (n: number) =>
    new Intl.NumberFormat('en-ZA', { style: 'currency', currency: 'ZAR', minimumFractionDigits: 2 }).format(n),
  number: (n: number) => n >= 1e6 ? `${(n/1e6).toFixed(1)}M` : n >= 1e3 ? `${(n/1e3).toFixed(1)}K` : String(n),
  date: (s: string) => format(parseISO(s), 'dd MMM yyyy'),
  datetime: (s: string) => format(parseISO(s), 'dd MMM yyyy, HH:mm'),
  relative: (s: string) => formatDistanceToNow(parseISO(s), { addSuffix: true }),
}

export const getInitials = (name?: string | null) =>
  (name ?? '??').split(' ').map(n => n[0]).slice(0, 2).join('').toUpperCase()

export const isThisWeek = (dateStr: string) =>
  isAfter(parseISO(dateStr), subDays(new Date(), 7))

export const badgeClass = (status: string): string => {
  const map: Record<string, string> = {
    pending: 'badge-pending',
    unverified: 'badge-unverified',
    verified: 'badge-verified',
    rejected: 'badge-rejected',
    processed: 'badge-processed',
    processing: 'badge-processing',
    open: 'badge-open',
    under_review: 'badge-under_review',
    resolved: 'badge-resolved',
    cancelled: 'badge-cancelled',
    suspended: 'badge-suspended',
    active: 'badge-active',
    completed: 'badge-completed',
    disputed: 'badge-rejected',
    successful: 'badge-verified',
    failed: 'badge-rejected',
  }
  return map[status] ?? 'badge-unverified'
}

export const exportCSV = (rows: Record<string, unknown>[], name: string) => {
  if (!rows.length) return
  const keys = Object.keys(rows[0])
  const csv = [keys.join(','), ...rows.map(r => keys.map(k => {
    const v = String(r[k] ?? '')
    return v.includes(',') ? `"${v}"` : v
  }).join(','))].join('\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
  a.download = `${name}.csv`
  a.click()
}
