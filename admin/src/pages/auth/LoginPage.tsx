import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { Zap, Eye, EyeOff, Loader2 } from 'lucide-react'

export function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [loading, setLoading] = useState(false)
  const [err, setErr] = useState('')
  const { signIn } = useAuth()
  const navigate = useNavigate()

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErr('')
    setLoading(true)
    const { error } = await signIn(email.trim(), password)
    if (error) { setErr(error); setLoading(false) }
    else navigate('/')
  }

  return (
    <div className="min-h-screen auth-bg flex items-center justify-center p-4">
      {/* Grid overlay */}
      <div className="absolute inset-0 opacity-[0.025]" style={{
        backgroundImage: 'linear-gradient(#fff 1px,transparent 1px),linear-gradient(90deg,#fff 1px,transparent 1px)',
        backgroundSize: '40px 40px',
      }} />

      <div className="w-full max-w-sm relative z-10">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="w-14 h-14 rounded-2xl bg-brand flex items-center justify-center mx-auto mb-4 shadow-[0_0_40px_rgba(255,215,0,0.2)]">
            <Zap className="w-7 h-7 text-black fill-black" />
          </div>
          <h1 className="font-display text-2xl font-bold text-white">I'll Do It</h1>
          <p className="text-sm text-white/40 mt-1">Admin Console · Restricted Access</p>
        </div>

        {/* Card */}
        <div className="bg-surface border border-border rounded-2xl p-6">
          <form onSubmit={submit} className="space-y-4">
            <div>
              <label className="block text-[10px] font-semibold uppercase tracking-widest text-white/40 mb-1.5">
                Email Address
              </label>
              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="admin@illdoit.co.za"
                required
                className="input"
                disabled={loading}
              />
            </div>

            <div>
              <label className="block text-[10px] font-semibold uppercase tracking-widest text-white/40 mb-1.5">
                Password
              </label>
              <div className="relative">
                <input
                  type={showPw ? 'text' : 'password'}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="••••••••••"
                  required
                  className="input pr-10"
                  disabled={loading}
                />
                <button
                  type="button"
                  onClick={() => setShowPw(p => !p)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-white/30 hover:text-white/70 transition-colors"
                >
                  {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {err && (
              <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-xs">
                {err}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="btn-primary w-full py-3 flex items-center justify-center gap-2 mt-2"
            >
              {loading ? <><Loader2 className="w-4 h-4 animate-spin" /> Authenticating…</> : 'Sign In to Console'}
            </button>
          </form>

          <p className="text-center text-[10px] text-white/20 mt-5 leading-relaxed">
            All admin actions are logged and audited.
            Unauthorised access is strictly prohibited.
          </p>
        </div>

        <p className="text-center text-xs text-white/15 mt-6">© 2025 I'll Do It (Pty) Ltd · South Africa</p>
      </div>
    </div>
  )
}
