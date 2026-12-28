import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Check, CircleHelp, SearchCheck, Scale, ShieldAlert, TrendingDown, TrendingUp } from 'lucide-react'
import { stocks } from '../data/market'
import { Demo, useStored, useT } from '../components/ui'
export type Session = { id:number; ticker:string; date:string }
export default function Debate(){
  const t = useT(); const [p,setP] = useSearchParams()
  const s = stocks.find(x=>x.ticker===p.get('t')) ?? stocks[0]
  const [step,setStep] = useState(p.get('done')?4:0)
  const [log,setLog] = useStored<Session[]>('sd-history',[])
  useEffect(()=>{
    if(step<1||step>3) return
    const id = setTimeout(()=>{ setStep(step+1); if(step===3) setLog([{id:Date.now(),ticker:s.ticker,date:new Date().toLocaleDateString('en-IN')},...log]) },900)
    return ()=>clearTimeout(id)
  },[step])
  // API integration point: replace this scripted array with your backend's agent responses.
  const agents = [
    {name:'Bull analyst',role:'The optimistic case',Icon:TrendingUp,color:'text-up',tone:'bg-up/10',points:s.bull,reply:'Counter to bear: risks matter, but need evidence that they are worsening.',conf:'Low: figures are demo values with no filing behind them.'},
    {name:'Bear analyst',role:'The cautious case',Icon:TrendingDown,color:'text-down',tone:'bg-down/10',points:s.bear,reply:'Counter to bull: one period of figures does not show a lasting strength.',conf:'Low: no peer or multi-year comparison.'},
    {name:'Skeptic analyst',role:'Evidence check',Icon:SearchCheck,color:'text-blue',tone:'bg-blue/10',points:s.gaps,reply:'Challenge to both: neither side has a checked primary source.',conf:'High that evidence is missing: no source is attached.'},
    {name:'AI judge',role:'A balanced conclusion',Icon:Scale,color:'text-violet',tone:'bg-violet/10',points:['Both sides raise relevant points','They disagree on how much the strengths offset the risks','No claim can be checked against a filing'],reply:'Next step: check the annual report and exchange filings.',conf:'Not enough verified evidence to weigh either case.'}]
  return <div className="space-y-6">
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div><p className="eyebrow mb-2">Multiple points of view</p><h1 className="text-2xl font-semibold tracking-tight md:text-[30px]">{t('AI Debate Room','AI बहस कक्ष')}</h1><p className="mt-1 text-sm text-mute">Pressure-test a thesis before you trust it.</p></div><Demo/>
    </div>
    <section className="card overflow-hidden p-0">
      <div className="flex flex-wrap items-center justify-between gap-4 bg-gradient-to-r from-blue/[.045] via-white to-violet/[.055] p-5 md:p-6">
        <div><p className="text-sm font-semibold">Build a balanced case</p><p className="mt-1 text-xs text-mute">Choose a sample company to compare the arguments.</p></div>
        <div className="flex flex-wrap items-center gap-3"><select className="field" aria-label="Stock" value={s.ticker} onChange={e=>{setP({t:e.target.value});setStep(0)}}>{stocks.map(x=><option key={x.ticker} value={x.ticker}>{x.name}</option>)}</select><button className="btn" disabled={step>0&&step<4} onClick={()=>setStep(1)}>{step>0&&step<4?'Debate in progress…':step===4?'Run debate again':'Start sample debate'}</button></div>
      </div>
      <div className="flex flex-wrap items-center gap-2 border-t border-line px-5 py-3 text-xs text-mute md:px-6"><CircleHelp size={15} className="text-violet"/><span>Scripted sample responses · No AI model is connected · All claims are unverified.</span></div>
    </section>

    {step===0?<section className="grid gap-4 md:grid-cols-3">
      {agents.slice(0,3).map(({name,role,Icon,color,tone})=><article key={name} className="card"><span className={`mb-4 grid h-11 w-11 place-items-center rounded-2xl ${tone} ${color}`}><Icon size={20}/></span><p className="font-semibold">{name}</p><p className="mt-1 text-sm text-mute">{role}</p></article>)}
    </section>:<section aria-live="polite">
      <div className="mb-4 flex items-center justify-between gap-3"><div><h2 className="text-base font-semibold">The discussion</h2><p className="mt-1 text-xs text-mute">{s.name} · Sample discussion only</p></div><span className="text-xs font-semibold text-mute">{Math.min(step,4)} / 4 viewpoints</span></div>
      <div className="mb-5 h-1.5 overflow-hidden rounded-full bg-slate-200"><div className="h-full rounded-full bg-gradient-to-r from-blue to-violet transition-all duration-500" style={{width:`${Math.min(step,4)*25}%`}}/></div>
      <div className="grid gap-4 md:grid-cols-2">{agents.slice(0,step).map(({name,role,Icon,color,tone,points,reply,conf},index)=><article key={name} className={`card agent-card ${index===3?'md:col-span-2':''}`} style={{animationDelay:`${index*70}ms`}}>
        <header className="mb-4 flex items-center gap-3"><span className={`grid h-11 w-11 place-items-center rounded-2xl ${tone} ${color}`}><Icon size={20}/></span><div><h3 className={`font-semibold ${color}`}>{name}</h3><p className="text-xs text-mute">{role}</p></div><span className="ml-auto rounded-full bg-slate-50 px-2.5 py-1 text-[10px] font-medium text-mute">Sample response</span></header>
        <ul className="space-y-2.5">{points.map(x=><li key={x} className="flex gap-2.5 text-sm leading-5 text-slate-700"><Check size={15} className={`mt-0.5 shrink-0 ${color}`}/>{x}</li>)}</ul>
        <div className={`mt-4 rounded-xl ${tone} p-3.5`}><p className="text-[10px] font-bold uppercase tracking-[.12em] text-mute">Response</p><p className="mt-1.5 text-sm leading-5">{reply}</p></div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3"><p className="text-xs text-mute">Confidence: {conf}</p><span className="inline-flex items-center gap-1 text-[10px] font-semibold text-orange"><ShieldAlert size={12}/>No verified sources</span></div>
      </article>)}</div>
    </section>}

    {step===4&&<section className="rounded-2xl border border-orange/20 bg-orange/[.045] p-5 md:p-6"><div className="flex items-start gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-orange/10 text-orange"><Scale size={19}/></span><div><p className="font-semibold text-ink">{t('Verdict: Insufficient Evidence','निष्कर्ष: अपर्याप्त प्रमाण')}</p><p className="mt-1 text-sm leading-6 text-slate-600">The arguments rest on unverified sample data. Treat this as a reasoning exercise, not an investment recommendation.</p></div></div></section>}
  </div>
}
