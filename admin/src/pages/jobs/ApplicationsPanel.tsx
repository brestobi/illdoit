import { useEffect, useState } from 'react'
import { ChevronDown, Download, Star } from 'lucide-react'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase'
import type { Job } from '@/types'

type Application = {
  id: string
  applicant_id: string
  bid_amount: number | null
  cover_letter: string | null
  status: string
  created_at: string
  cv_id: string | null
  applicant?: { display_name: string; email: string | null; user_type: string }[] | null
  application_shortlists?: { application_id: string } | null
}

function fmtRand(amount: number | null, fallback: number) {
  return new Intl.NumberFormat('en-ZA',{style:'currency',currency:'ZAR',maximumFractionDigits:0}).format(amount??fallback)
}

export function ApplicationsPanel({job}:{job:Job}) {
  const [open,setOpen]=useState(false)
  const [rows,setRows]=useState<Application[]>([])
  const [busy,setBusy]=useState(false)
  const [cv,setCv]=useState<string>()
  useEffect(()=>{
    if(!open)return
    let active=true
    setBusy(true)
    void (async()=>{
      try {
        const {data,error}=await supabase.from('job_applications')
          .select('id,applicant_id,bid_amount,cover_letter,status,created_at,cv_id,applicant:users!job_applications_applicant_id_fkey(display_name,email,user_type),application_shortlists(application_id)')
          .eq('job_id',job.id).order('created_at',{ascending:false})
        if(!active)return
        if(error)throw error
        setRows((data??[]) as unknown as Application[])
      } catch {
        if(active)toast.error('Could not load applications.')
      } finally {
        if(active)setBusy(false)
      }
    })()
    return()=>{active=false}
  },[open,job.id])
  async function download(user:string,id:string){
    setCv(id)
    try{
      const {data,error}=await supabase.storage.from('work-files').createSignedUrl(user+'/'+id+'.pdf',60,{download:'CV.pdf'})
      if(error||!data?.signedUrl)throw error??new Error('CV unavailable')
      window.open(data.signedUrl,'_blank','noopener,noreferrer')
    }catch{toast.error('Could not open this application CV.')}
    finally{setCv(undefined)}
  }
  return <td className="tbl-cell align-top">
    <button type="button" className="flex items-center gap-2 text-xs text-white/60 hover:text-white"
      onClick={()=>setOpen(!open)} aria-expanded={open}>
      {job.application_count??0} applications · {job.shortlist_count??0} shortlisted
      <ChevronDown className={'w-3 h-3 transition-transform '+(open?'rotate-180':'')}/>
    </button>
    {open&&<div className="mt-3 min-w-[280px] space-y-2">
      {busy?<p className="text-xs text-white/40">Loading applications…</p>:rows.length===0?<p className="text-xs text-white/40">No applications yet.</p>:rows.map(row=>
        <div key={row.id} className="rounded-lg border border-border bg-black/20 p-3 space-y-2">
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-semibold text-white">{row.applicant?.[0]?.display_name??'Private applicant'}</span>
            <span className="text-xs text-white/50">{fmtRand(row.bid_amount,job.budget)}</span>
          </div>
          <div className="flex items-center gap-2 text-[11px] text-white/40">
            <span className="capitalize">{row.status}</span>
            {row.application_shortlists&&<><Star className="h-3 w-3 text-brand fill-brand"/>Shortlisted by employer</>}
          </div>
          {!!row.cover_letter&&<p className="text-xs text-white/60 whitespace-pre-wrap">{row.cover_letter}</p>}
          {row.cv_id&&<button type="button" disabled={cv===row.cv_id} onClick={()=>void download(row.applicant_id,row.cv_id!)}
            className="flex items-center gap-1.5 text-xs text-brand hover:underline">
            <Download className="h-3.5 w-3.5"/>{cv===row.cv_id?'Preparing secure link…':'Open attached CV'}
          </button>}
        </div>
      )}
    </div>}
  </td>
}
