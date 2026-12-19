import React, { useEffect, useState } from 'react'
import { ArrowUpRight, Check } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'

const project = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export default function SharedJob() {
  const { id } = useParams()
  return <Listing key={id} id={id} />
}

function Listing({ id }) {
  const valid = uuid.test(id)
  const [state, setState] = useState(!valid ? 'closed' : project && key ? 'loading' : 'app')
  const [job, setJob] = useState(null)
  useEffect(() => {
    if (!valid || !project || !key) return
    const controller = new AbortController()
    async function load() {
      const url = new URL('/rest/v1/jobs', project)
      url.search = new URLSearchParams({
        select: 'title,category,budget,job_type,location,deadline',
        id: 'eq.' + id,
        status: 'eq.open',
        deadline: 'gt.now',
        limit: '1',
      })
      const response = await fetch(url, {
        headers: { apikey: key },
        signal: controller.signal,
        cache: 'no-store',
      })
      if (!response.ok) throw new Error('Preview unavailable')
      const [item] = await response.json()
      if (controller.signal.aborted) return
      setJob(item)
      setState(item ? 'ready' : 'closed')
    }
    load().catch(() => {
      if (!controller.signal.aborted) setState('app')
    })
    return () => controller.abort()
  }, [id, valid])

  return (
    <main className="min-h-screen bg-[#fafaf7] px-5 py-16 text-[#191c21] flex items-center justify-center">
      <article className="w-full max-w-md overflow-hidden rounded-3xl border border-[#e6e6e1] bg-white">
        <Link
          to="/"
          className="flex items-center gap-3 bg-[#191c21] px-6 py-5 text-xl font-extrabold text-white"
        >
          <Check className="rounded-xl bg-[#ffce39] p-1 text-[#191c21]" size={36} strokeWidth={4} /> I’ll Do
          It
        </Link>
        <div className="space-y-5 p-6" aria-live="polite">
          {job ? (
            <>
              <p className="text-sm font-semibold text-[#14674b]">
                {job.category} · {job.job_type === 'digital' ? 'Remote' : job.location || 'In person'}
              </p>
              <h1 className="break-words text-3xl font-extrabold tracking-tight">{job.title}</h1>
              <dl className="flex flex-wrap justify-between gap-4">
                <div>
                  <dt>Budget</dt>
                  <dd className="text-xl font-bold">
                    {Number(job.budget).toLocaleString('en-ZA', { style: 'currency', currency: 'ZAR' })}
                  </dd>
                </div>
                <div>
                  <dt>Apply by</dt>
                  <dd className="font-bold">
                    {new Date(job.deadline).toLocaleDateString('en-ZA', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </dd>
                </div>
              </dl>
            </>
          ) : (
            <h1 className="text-2xl font-extrabold tracking-tight">
              {state === 'closed'
                ? 'This job is unavailable'
                : state === 'loading'
                  ? 'Loading job…'
                  : 'Someone shared a job with you'}
            </h1>
          )}
          {state !== 'closed' && (
            <>
              <p>Open the listing in I’ll Do It to see the full details and apply.</p>
              <a
                className="flex items-center justify-center gap-2 rounded-full bg-[#ffce39] px-5 py-4 font-bold"
                href={'illdoit-dev:///job/' + id}
              >
                Open job in the app <ArrowUpRight size={20} />
              </a>
            </>
          )}
          <Link className="block text-center font-bold underline underline-offset-4" to="/app">
            Get I’ll Do It
          </Link>
        </div>
      </article>
    </main>
  )
}
