import React from 'react'
import { Briefcase, Building2, User } from 'lucide-react'

const profiles = [
  [Briefcase, 'Job seeker', 'Bid on jobs, attach a CV or offer your own services at a price you set.'],
  [User, 'Individual employer', 'Hire someone for a job of your own. Compare bids, shortlist applicants and choose who to hire.'],
  [Building2, 'Organisation', 'Post openings under your organisation’s name and manage applications as its representative.'],
]

export default function About() {
  return (
    <section id="profiles" className="bg-slate-50 px-5 py-16 sm:py-24">
      <h2 className="text-center text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">Which profile fits you?</h2>
      <div className="mx-auto mt-10 grid max-w-6xl gap-6 md:grid-cols-3">
        {profiles.map(([Icon, title, description]) => (
          <article className="rounded-2xl bg-white p-7" key={title}>
            <Icon className="mb-5 text-blue-600" size={28} aria-hidden="true" />
            <h3 className="text-xl font-bold text-slate-900">{title}</h3>
            <p className="mt-3 leading-relaxed text-slate-600">{description}</p>
          </article>
        ))}
      </div>
    </section>
  )
}
