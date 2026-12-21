import React from 'react'
import { ArrowLeft, Smartphone } from 'lucide-react'
import { Link } from 'react-router-dom'
import AndroidDownload from '../components/AndroidDownload'
import Footer from '../components/Footer'

const steps = [
  ['Download the APK', 'On your Android phone, download the preview from our GitHub release. Open IllDOIT-release.apk from Downloads.'],
  ['Install IllDOIT', 'Review the Android installation prompt. If you allow your browser to install apps, you can switch that permission off again after installation.'],
  ['Choose a profile', 'Explore jobs as a guest, or sign up with your email and enter the six-digit code. Choose job seeker, individual employer or organisation.'],
]

export default function AppDownload() {
  return (
    <>
      <main className="bg-slate-50">
        <div className="bg-gradient-to-br from-blue-900 via-slate-900 to-emerald-900 text-white">
          <div className="mx-auto max-w-5xl px-6 pb-16 pt-8 sm:pb-24">
            <Link to="/" className="inline-flex items-center gap-2 text-slate-200 hover:text-white">
              <ArrowLeft size={18} /> Back to IllDOIT
            </Link>
            <div className="mt-14 flex items-center gap-2 text-sm font-semibold text-emerald-300">
              <Smartphone size={18} /> Android
            </div>
            <h1 className="mt-4 text-4xl font-extrabold tracking-tight sm:text-6xl">Get IllDOIT</h1>
            <p className="my-6 max-w-xl text-lg leading-relaxed text-slate-200">
              Find local and remote work in South Africa, hire someone for a job or book a service.
            </p>
            <AndroidDownload />
            <p className="mt-4 text-sm text-slate-300">Android preview 3 · 51 MB · Hosted on GitHub</p>
          </div>
        </div>
        <section className="mx-auto max-w-5xl px-6 py-16">
          <h2 className="text-2xl font-bold text-slate-900">Installing the Android preview</h2>
          <ol className="mt-6 grid gap-5 md:grid-cols-3">
            {steps.map(([title, body], index) => (
              <li key={title} className="rounded-2xl border border-slate-200 bg-white p-6">
                <span className="font-bold text-blue-600">0{index + 1}</span>
                <h3 className="mb-2 mt-4 text-lg font-bold text-slate-900">{title}</h3>
                <p className="leading-relaxed text-slate-600">{body}</p>
              </li>
            ))}
          </ol>
          <p className="mt-8 text-slate-600">
            Need help? <a className="underline" href="mailto:support@illdoit.space">Email support@illdoit.space</a>
          </p>
        </section>
      </main>
      <Footer />
    </>
  )
}
