import { Link, useSearchParams } from 'react-router-dom'
import { ArrowUpRight, BadgeInfo, BookOpenCheck, CircleHelp, ShieldCheck } from 'lucide-react'
import { stocks } from '../data/market'
import { Card, Change, Chart, Demo, useT } from '../components/ui'

export default function Research(){
  const t = useT(); const [p,setP] = useSearchParams()
  const s = stocks.find(x=>x.ticker===p.get('t')) ?? stocks[0]; const m = s.metrics
  const rows: [string,string|number,string,string][] = [
    ['Market cap',m.cap,'Total value of all shares.','सभी शेयरों का कुल मूल्य।'],
    ['P/E',m.pe,'Price paid per rupee of yearly earnings.','कंपनी की हर एक रुपये कमाई के लिए निवेशक कितना चुका रहे हैं।'],
    ['EPS','₹'+m.eps,'Profit for each share.','प्रति शेयर लाभ।'],
    ['ROE',m.roe+'%','Profit earned on shareholders’ money.','शेयरधारकों के पैसे पर कमाया गया लाभ।'],
    ['Debt-to-equity',m.de,'Borrowing compared with owners’ money.','मालिकों के पैसे की तुलना में कर्ज़।'],
    ['Revenue growth',m.rev+'%','Change in sales.','बिक्री में बदलाव।'],
    ['Profit growth',m.profit+'%','Change in profit.','लाभ में बदलाव।']]
  const lists: [string,string[],string,string][] = [
    ['Strengths',s.bull,'text-up','bg-up/10'],
    ['Risks to consider',s.bear,'text-down','bg-down/10'],
    ['What we do not know',s.gaps,'text-violet','bg-violet/10']]
  return <div className="space-y-6">
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div><p className="eyebrow mb-2">Company deep dive</p><h1 className="text-2xl font-semibold tracking-tight md:text-[30px]">{t('Stock research','स्टॉक शोध')}</h1><p className="mt-1 text-sm text-mute">A structured look at the available demo fundamentals.</p></div><Demo/>
    </div>

    <section className="card overflow-hidden p-0">
      <div className="flex flex-wrap items-center justify-between gap-5 bg-gradient-to-r from-blue/[.045] via-white to-violet/[.045] p-5 md:p-7">
        <div className="flex min-w-0 items-center gap-4">
          <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-white text-lg font-bold text-blue shadow-sm">{s.ticker.slice(0,2)}</span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2"><h2 className="text-xl font-semibold tracking-tight">{s.name}</h2><span className="rounded-lg bg-white px-2 py-1 text-[11px] font-semibold text-mute shadow-sm">{s.ticker}</span></div>
            <p className="mt-1 text-sm text-mute">{s.sector} · Fictional sample company</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <select className="field max-w-full" aria-label="Stock" value={s.ticker} onChange={e=>setP({t:e.target.value})}>{stocks.map(x=><option key={x.ticker} value={x.ticker}>{x.name}</option>)}</select>
          <div><p className="text-xl font-semibold">₹{s.price.toLocaleString('en-IN')}</p><Change v={s.change}/></div>
          <Link className="btn" to={`/debate?t=${s.ticker}`}>Compare perspectives <ArrowUpRight size={16}/></Link>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2 border-t border-line px-5 py-3 text-xs text-mute md:px-7">
        <BadgeInfo size={15} className="text-orange"/><span>{s.about}</span><span className="text-slate-300">·</span><span>Sample values are unverified and not live.</span>
      </div>
    </section>

    <section className="grid gap-5 xl:grid-cols-[minmax(0,1.65fr)_minmax(260px,.75fr)]">
      <Card title={t('Illustrative price history','उदाहरण मूल्य इतिहास')} className="min-w-0"><Chart base={s.price}/></Card>
      <Card title="Research context">
        <div className="mb-4 flex gap-3 rounded-2xl bg-violet/5 p-4"><CircleHelp className="mt-0.5 shrink-0 text-violet" size={18}/><p className="text-sm leading-6 text-slate-600">These fictional figures illustrate how to read a company snapshot. They are not sourced from filings or an exchange feed.</p></div>
        <div className="space-y-3 text-sm">
          <div className="flex items-center justify-between border-b border-line pb-3"><span className="text-mute">Company</span><span className="font-semibold">{s.ticker}</span></div>
          <div className="flex items-center justify-between border-b border-line pb-3"><span className="text-mute">Industry</span><span className="font-semibold">{s.sector}</span></div>
          <div className="flex items-center justify-between"><span className="text-mute">Verification</span><span className="font-semibold text-orange">Not verified</span></div>
        </div>
      </Card>
    </section>

    <section>
      <div className="mb-3 flex items-end justify-between gap-3"><div><h2 className="text-base font-semibold">Key metrics</h2><p className="mt-1 text-xs text-mute">Definitions are educational; sample values are illustrative.</p></div><BookOpenCheck size={18} className="text-blue"/></div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{rows.map(([k,v,en,hi],index)=><div key={k} className="card card-hover">
        <p className="text-xs font-medium text-mute">{k}</p><p className="mt-2 text-xl font-semibold tracking-tight">{v}</p><p className="mt-1.5 text-xs leading-5 text-slate-500">{t(en,hi)}</p>
        {index===0&&<span className="mt-3 inline-flex items-center gap-1 text-[10px] font-semibold text-orange"><ShieldCheck size={12}/>Demo value</span>}
      </div>)}</div>
    </section>

    <section>
      <div className="mb-3"><h2 className="text-base font-semibold">Balanced company brief</h2><p className="mt-1 text-xs text-mute">All points below are scripted examples based on the fictional dataset.</p></div>
      <div className="grid gap-4 md:grid-cols-3">{lists.map(([title,items,color,bg])=><Card key={title} title={title}>
        <ul className="space-y-3">{items.map(item=><li key={item} className="flex gap-2.5 border-t border-line pt-3 text-sm leading-5 first:border-0 first:pt-0"><span className={`mt-1 h-2 w-2 shrink-0 rounded-full ${bg}`}/><span>{item}<span className={`mt-1.5 block text-[10px] font-semibold ${color}`}>UNVERIFIED · DEMO</span></span></li>)}</ul>
      </Card>)}</div>
    </section>

    <Card title="Verify with primary sources">
      <div className="flex flex-wrap items-center justify-between gap-4"><div className="flex gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-blue/10 text-blue"><ShieldCheck size={19}/></span><p className="max-w-xl text-sm leading-6 text-mute">Exchange home pages are provided as a starting point only. They do not verify any of the sample figures above.</p></div>
        <div className="flex gap-2"><a className="btn-secondary" href="https://www.nseindia.com" target="_blank" rel="noreferrer">NSE <ArrowUpRight size={14}/></a><a className="btn-secondary" href="https://www.bseindia.com" target="_blank" rel="noreferrer">BSE <ArrowUpRight size={14}/></a></div>
      </div>
    </Card>
  </div>
}
