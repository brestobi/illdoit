import { useState, useEffect } from 'react'
import { cn, badgeClass, getInitials } from '@/utils'
import { Loader2, AlertCircle, InboxIcon } from 'lucide-react'
import { supabase } from '@/lib/supabase'

// ─── Badge ────────────────────────────────────────────────────────────────────
export function Badge({ status, label }: { status: string; label?: string }) {
  const text = label ?? (status === 'employer' ? 'Individual employer' : status.replace(/_/g, ' '))
  return (
    <span className={badgeClass(status)}>
      <span className="w-1.5 h-1.5 rounded-full bg-current opacity-60" />
      {text.charAt(0).toUpperCase() + text.slice(1)}
    </span>
  )
}

// ─── Avatar ───────────────────────────────────────────────────────────────────
export function Avatar({ url, name, size = 'sm' }: { url?: string | null; name?: string | null; size?: 'sm' | 'md' | 'lg' }) {
  const [src, setSrc] = useState<string | null>(null)
  const dim = size === 'sm' ? 'w-7 h-7 text-[10px]' : size === 'md' ? 'w-9 h-9 text-xs' : 'w-14 h-14 text-lg'

  useEffect(() => {
    if (!url) { setSrc(null); return }
    if (url.startsWith('http')) {
      setSrc(url)
    } else {
      const { data } = supabase.storage.from('avatars').getPublicUrl(url)
      setSrc(data.publicUrl)
    }
  }, [url])

  if (src) return <img src={src} alt={name ?? ''} className={cn('rounded-full object-cover border border-border', dim)} />
  return (
    <div className={cn('rounded-full bg-brand/20 border border-brand/30 flex items-center justify-center font-bold text-brand flex-shrink-0', dim)}>
      {getInitials(name)}
    </div>
  )
}

// ─── Spinner ──────────────────────────────────────────────────────────────────
export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cn('w-5 h-5 animate-spin text-brand', className)} />
}

// ─── Empty State ──────────────────────────────────────────────────────────────
export function EmptyState({ icon: Icon = InboxIcon, title, desc }: { icon?: any; title: string; desc?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-20 gap-3 text-center px-4">
      <div className="w-14 h-14 rounded-2xl bg-surface-alt border border-border flex items-center justify-center">
        <Icon className="w-7 h-7 text-white/30" />
      </div>
      <p className="text-sm font-semibold text-white/60">{title}</p>
      {desc && <p className="text-xs text-white/30 max-w-xs">{desc}</p>}
    </div>
  )
}

// ─── Error Banner ─────────────────────────────────────────────────────────────
export function ErrorBanner({ msg }: { msg: string }) {
  return (
    <div className="flex items-center gap-2 p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
      <AlertCircle className="w-4 h-4 shrink-0" />
      {msg}
    </div>
  )
}

// ─── Skeleton ─────────────────────────────────────────────────────────────────
export function Skele({ className }: { className?: string }) {
  return <div className={cn('skeleton h-4', className)} />
}

export function StatSkele() {
  return (
    <div className="stat-card space-y-3">
      <div className="flex justify-between"><Skele className="w-9 h-9 rounded-xl" /></div>
      <Skele className="h-7 w-24" />
      <Skele className="h-3 w-32" />
    </div>
  )
}

// ─── Modal ────────────────────────────────────────────────────────────────────
export function Modal({ title, onClose, children, wide }: {
  title: string; onClose: () => void; children: React.ReactNode; wide?: boolean
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
      <div className={cn('bg-surface border border-border rounded-2xl shadow-2xl flex flex-col max-h-[90vh] w-full animate-fade-in', wide ? 'max-w-2xl' : 'max-w-md')}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-border shrink-0">
          <h2 className="font-display font-bold text-white">{title}</h2>
          <button onClick={onClose} className="text-white/40 hover:text-white transition-colors text-xl leading-none">&times;</button>
        </div>
        <div className="overflow-y-auto flex-1">{children}</div>
      </div>
    </div>
  )
}

// ─── Drawer (right-side panel) ────────────────────────────────────────────────
export function Drawer({ title, subtitle, onClose, children }: {
  title: string; subtitle?: string; onClose: () => void; children: React.ReactNode
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-end p-3">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-lg h-full max-h-[calc(100vh-1.5rem)] bg-surface border border-border rounded-2xl shadow-2xl flex flex-col animate-fade-in">
        <div className="flex items-start justify-between px-5 py-4 border-b border-border shrink-0">
          <div>
            <h2 className="font-display font-bold text-white">{title}</h2>
            {subtitle && <p className="text-xs text-white/40 mt-0.5">{subtitle}</p>}
          </div>
          <button onClick={onClose} className="text-white/40 hover:text-white transition-colors text-xl leading-none mt-0.5">&times;</button>
        </div>
        <div className="overflow-y-auto flex-1">{children}</div>
      </div>
    </div>
  )
}

// ─── Filter Tabs ──────────────────────────────────────────────────────────────
export function FilterTabs({ options, value, onChange }: {
  options: { label: string; value: string }[];
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="flex items-center gap-1 bg-surface-alt border border-border rounded-lg p-1">
      {options.map(o => (
        <button
          key={o.value}
          onClick={() => onChange(o.value)}
          className={cn('px-3 py-1.5 rounded-md text-xs font-medium transition-colors capitalize',
            value === o.value ? 'bg-surface-raised text-white' : 'text-white/40 hover:text-white')}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

// ─── Search Input ─────────────────────────────────────────────────────────────
export function SearchInput({ value, onChange, placeholder = 'Search...' }: {
  value: string; onChange: (v: string) => void; placeholder?: string
}) {
  return (
    <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-surface-alt border border-border flex-1 min-w-0">
      <svg className="w-3.5 h-3.5 text-white/30 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
      </svg>
      <input
        value={value}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        className="bg-transparent text-sm text-white placeholder:text-white/25 focus:outline-none flex-1 min-w-0"
      />
      {value && (
        <button onClick={() => onChange('')} className="text-white/30 hover:text-white text-xs">&times;</button>
      )}
    </div>
  )
}

// ─── Section label ────────────────────────────────────────────────────────────
export function SectionLabel({ children }: { children: React.ReactNode }) {
  return <p className="text-[10px] font-semibold uppercase tracking-widest text-white/30 mb-2">{children}</p>
}

// ─── Info row ─────────────────────────────────────────────────────────────────
export function InfoRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between py-2.5 border-b border-border/40">
      <span className="text-xs text-white/40">{label}</span>
      <span className="text-xs font-semibold text-white text-right max-w-[60%] truncate">{value}</span>
    </div>
  )
}
