import React from 'react'
import { Mail } from 'lucide-react'

export default function Contact() {
  return (
    <section id="contact" className="bg-white px-5 py-16 text-center sm:py-24">
      <h2 className="text-3xl font-bold text-slate-900">Contact IllDOIT</h2>
      <p className="mx-auto my-5 max-w-lg text-slate-600">
        For help with a job, service order or account, email our support team.
        Include the job or order reference if you have one.
      </p>
      <a href="mailto:support@illdoit.space" className="inline-flex items-center gap-2 rounded-full bg-blue-600 px-5 py-3 font-semibold text-white hover:bg-blue-700">
        <Mail size={18} aria-hidden="true" /> support@illdoit.space
      </a>
    </section>
  )
}
