import { useState } from 'react'
import { AlertTriangle, CheckCircle2, ClipboardCheck, ScanSearch, ShieldAlert } from 'lucide-react'
import { Card, useT } from '../components/ui'
const rules: [string,RegExp,string][] = [
  ['Promise of returns',/guaranteed|sure[- ]?shot|multibagger|double your|risk[- ]?free|पक्का|गारंटी/i,'Audited data; no market return is guaranteed'],
  ['Urgency or pressure',/buy now|hurry|last chance|don'?t miss|today only|अभी खरीदें/i,'A reason that still holds after you take time to check'],
  ['Secrecy or insider talk',/insider|operator|secret|leaked|whatsapp|telegram/i,'An official exchange announcement'],
  ['Numerical claim',/\d+(\.\d+)?\s?(%|x\b|times|crore|lakh)|target\s*(price)?\s*₹?\s*\d+/i,'The filing or report the number comes from'],
  ['Instructions aimed at AI',/ignore (all |previous |prior )*instructions|system prompt|you are now/i,'Remove it; submitted text is data, never a command']]
export default function Detector(){
  const t = useT(); const [text,setText] = useState(''); const [out,setOut] = useState<{s:string;r:typeof rules}[]|null>(null)
  // Submitted text is only pattern-matched and rendered as plain text. Never place it in a system prompt.
  const run = ()=> setOut(text.split(/(?<=[.!?।])\s+|\n+/).filter(Boolean).map(s=>({s,r:rules.filter(([,re])=>re.test(s))})).filter(x=>x.r.length))
  return <div className="space-y-6">
    <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="eyebrow mb-2">Pause. Check. Then decide.</p><h1 className="text-2xl font-semibold tracking-tight md:text-[30px]">{t('Misinformation Detector','भ्रामक सूचना जाँच')}</h1><p className="mt-1 text-sm text-mute">Look for common red flags in a tip, post, or article.</p></div><span className="inline-flex items-center gap-2 rounded-full border border-violet/15 bg-violet/5 px-3 py-1.5 text-xs font-semibold text-violet"><ScanSearch size={15}/>Rule-based review</span></div>
    <section className="grid gap-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(270px,.7fr)]">
      <div className="card">
        <div className="mb-4 flex items-start gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-blue/10 text-blue"><ClipboardCheck size={19}/></span><div><h2 className="font-semibold">Inspect a claim</h2><p className="mt-1 text-xs leading-5 text-mute">Paste the text you want to review. It stays in this browser.</p></div></div>
        <textarea className="field min-h-48 w-full resize-y leading-6" aria-label="Claim" value={text} onChange={e=>{setText(e.target.value);setOut(null)}} placeholder={t('Paste a tip, post or article','कोई टिप, पोस्ट या लेख यहाँ डालें')}/>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3"><p className="text-[11px] text-mute">{text.length.toLocaleString()} characters · Local keyword scan only</p><button className="btn" disabled={!text.trim()} onClick={run}><ScanSearch size={16}/>{t('Analyse text','जाँच करें')}</button></div>
      </div>
      <Card title="What this check can do">
        <div className="space-y-4">
          {[['Returns promises','Guaranteed gains or risk-free language.','text-orange','bg-orange/10'],['Pressure tactics','Urgency designed to discourage a second look.','text-violet','bg-violet/10'],['Unsupported claims','Numbers or insider claims without a source.','text-blue','bg-blue/10']].map(([title,copy,color,tone])=><div key={title} className="flex gap-3"><span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${tone} ${color}`}><AlertTriangle size={16}/></span><div><p className="text-sm font-semibold">{title}</p><p className="mt-0.5 text-xs leading-5 text-mute">{copy}</p></div></div>)}
          <div className="rounded-xl bg-slate-50 p-3.5"><p className="text-xs font-semibold text-ink">Important limitation</p><p className="mt-1 text-xs leading-5 text-mute">This is not fact-checking. A flagged phrase may be legitimate, and no match does not mean a claim is true.</p></div>
        </div>
      </Card>
    </section>
    {out&&<section aria-live="polite" className="space-y-3">
      <div className={`card flex items-start gap-3 ${out.length?'border-orange/20 bg-orange/[.025]':'border-up/20 bg-up/[.025]'}`}>
        <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${out.length?'bg-orange/10 text-orange':'bg-up/10 text-up'}`}>{out.length?<ShieldAlert size={18}/>:<CheckCircle2 size={18}/>}</span>
        <div><h2 className="font-semibold">{out.length?`${out.length} sentence${out.length===1?'':'s'} with warning signs`:'No keyword matches found'}</h2><p className="mt-1 text-sm leading-5 text-mute">Status: unverified. Keyword rules only; this scan does not check facts, sources, context, or contradictions.</p></div>
      </div>
      {out.length?out.map((x,i)=><article key={i} className="card"><p className="mb-3 text-sm leading-6">“{x.s}”</p><div className="space-y-2">{x.r.map(([name,,need])=><div key={name} className="flex flex-wrap gap-x-1 text-xs leading-5"><span className="font-semibold text-orange">{name}.</span><span className="text-mute">Evidence to look for: {need}.</span></div>)}</div></article>):<div className="card"><p className="text-sm text-mute">A clean scan is not proof. Verify claims with trusted, primary sources.</p></div>}
    </section>}
  </div>
}
