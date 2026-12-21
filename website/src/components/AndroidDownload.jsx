import React from 'react'
import { Download, Play } from 'lucide-react'

const playLive = import.meta.env.VITE_GOOGLE_PLAY_LIVE === 'true'
const playUrl = 'https://play.google.com/store/apps/details?id=com.hungryapps.illdoit'
const apkUrl = 'https://github.com/brestobi/illdoit/releases/download/v0.1.0-android-preview.3/IllDOIT-release.apk'

export default function AndroidDownload() {
  return (
    <div className="flex flex-wrap items-center gap-3">
      {playLive && (
        <a href={playUrl} className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 font-semibold text-slate-900 hover:bg-blue-50">
          <Play size={18} aria-hidden="true" /> Get it on Google Play
        </a>
      )}
      <a href={apkUrl} className="inline-flex items-center gap-2 rounded-full bg-[#ffce39] px-6 py-3 font-bold text-slate-900 hover:bg-yellow-300">
        <Download size={18} aria-hidden="true" /> Download preview APK
      </a>
    </div>
  )
}
