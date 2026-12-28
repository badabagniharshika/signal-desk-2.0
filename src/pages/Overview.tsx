import { Link } from 'react-router-dom'
import { ArrowRight, BarChart3, BriefcaseBusiness, BrainCircuit, CircleHelp, Database, Rss, ShieldAlert, ShieldCheck, Star, Target } from 'lucide-react'
import { stocks, indices, AS_OF } from '../data/market'
import { Card, Change, Chart, Demo, useStored, useT } from '../components/ui'
import { useApiResource } from '../hooks/useApiResource'
import type { MarketResponse } from '../api/types'

const indexIcons = [BarChart3, BarChart3, BriefcaseBusiness]
const indexColors = ['text-blue bg-blue/10', 'text-violet bg-violet/10', 'text-orange bg-orange/10']

export default function Overview(){
  const t = useT(); const [watch,setWatch] = useStored<string[]>('sd-watch',['DEMOTECH'])
  const market = useApiResource<MarketResponse>('/api/market')
  return <div className="space-y-6">
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div><p className="eyebrow mb-2">Your market workspace</p><h1 className="text-2xl font-semibold tracking-tight md:text-[30px]">{t('Market overview','बाज़ार का अवलोकन')}</h1><p className="mt-1 text-sm text-mute">{t('A clear view of the signals, without the noise.','बाज़ार के संकेतों का एक स्पष्ट नज़रिया।')}</p></div>
      <div className="flex flex-wrap items-center gap-2"><Demo/><span className="text-xs text-mute">{AS_OF}</span></div>
    </div>

    <section className="grid gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(280px,.8fr)]" aria-label="Integrated research workspace">
      <Card title="Research engine · synthetic market">
        {market.loading?<p className="text-sm text-mute">Checking the local research API…</p>:market.error?<div className="flex flex-wrap items-center justify-between gap-3"><p className="max-w-lg text-sm leading-6 text-mute">The original sample dashboard remains available. Start the FastAPI service to connect company research and screened feed data.</p><button className="btn-secondary" onClick={market.refresh}>Retry connection</button></div>:market.data&&<>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {[
              { label: 'Coverage', value: `${market.data.companies.length} anonymized companies`, Icon: Database, color: 'text-blue', tone: 'bg-blue/10' },
              { label: 'Accepted feed', value: `${market.data.accepted_feed.length} screened items`, Icon: Rss, color: 'text-up', tone: 'bg-up/10' },
              { label: 'Rejected', value: `${market.data.rejected_feed.length} low-trust items`, Icon: ShieldAlert, color: 'text-down', tone: 'bg-down/10' },
              { label: 'Quarantined', value: `${market.data.quarantined.length} injection items`, Icon: ShieldCheck, color: 'text-orange', tone: 'bg-orange/10' },
            ].map(({label,value,Icon,color,tone})=><div key={label} className="rounded-xl bg-slate-50 p-3.5"><span className={`mb-3 grid h-8 w-8 place-items-center rounded-lg ${color} ${tone}`}><Icon size={16}/></span><p className="text-xs text-mute">{label}</p><p className="mt-1 font-semibold">{value}</p></div>)}
          </div>
          <p className="mt-4 text-[11px] leading-5 text-mute">{market.data.dataset.label} · {market.data.meta.weeks} weekly samples · cutoff week {market.data.meta.T}.</p>
        </>}
      </Card>
      <Card title="Research workflows">
        <div className="space-y-2">
          {[
            { to: '/companies', title: 'Company research', copy: 'Fundamentals, filings and price history', Icon: Database, color: 'text-blue' },
            { to: '/feed', title: 'Screened market feed', copy: 'Trust scores and quarantine reasons', Icon: Rss, color: 'text-orange' },
            { to: '/ai-research', title: 'Multi-agent research', copy: 'Run the cited bull/bear desk', Icon: BrainCircuit, color: 'text-violet' },
            { to: '/forecasts', title: 'Forecast ledger', copy: 'Replay probabilities and outcomes', Icon: Target, color: 'text-up' },
          ].map(({to,title,copy,Icon,color})=><Link key={to} to={to} className="group flex items-center gap-3 rounded-xl border border-line p-3 transition hover:border-blue/20 hover:bg-blue/[.03]"><Icon size={17} className={color}/><span className="min-w-0 flex-1"><span className="block font-semibold">{title}</span><span className="text-xs text-mute">{copy}</span></span><ArrowRight size={15} className="text-mute transition group-hover:translate-x-1 group-hover:text-blue"/></Link>)}
        </div>
      </Card>
    </section>

    <section aria-label="Illustrative market indices" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {indices.map(([name,value,change],i)=>{const Icon=indexIcons[i];return <article key={name} className="card card-hover">
        <div className="flex items-start justify-between"><div><p className="text-sm font-medium text-mute">{name}</p><p className="mt-3 text-2xl font-semibold tracking-tight">{value.toLocaleString('en-IN')}</p></div><span className={`grid h-10 w-10 place-items-center rounded-xl ${indexColors[i]}`}><Icon size={19}/></span></div>
        <div className="mt-3 flex items-center gap-2"><Change v={change}/><span className="text-xs text-mute">illustrative change</span></div>
      </article>})}
    </section>

    <section className="grid gap-5 xl:grid-cols-[minmax(0,1.7fr)_minmax(270px,.8fr)]">
      <Card title={t('NIFTY 50 · trend','NIFTY 50 · रुझान')} className="min-w-0">
        <div className="mb-1 flex flex-wrap items-end justify-between gap-3"><div><p className="text-3xl font-semibold tracking-tight">24,250</p><p className="mt-1 text-xs text-mute">Illustrative index value · Not a live quote</p></div><Change v={0.42}/></div>
        <Chart base={24250}/>
      </Card>
      <Card title={t('At a glance','एक नज़र में')} className="flex flex-col">
        <div className="mb-4 rounded-2xl bg-gradient-to-br from-blue/5 via-white to-violet/5 p-4">
          <div className="mb-2 flex items-center gap-2 text-blue"><CircleHelp size={17}/><span className="text-sm font-semibold">{t('A transparent demo','एक पारदर्शी डेमो')}</span></div>
          <p className="text-sm leading-6 text-slate-600">{t('The research engine uses a supplied synthetic dataset. The original watchlist and index examples are separate; neither is live or investment advice.','रिसर्च इंजन दिए गए कृत्रिम डेटा का उपयोग करता है। मूल वॉचलिस्ट और इंडेक्स अलग उदाहरण हैं; कोई लाइव डेटा या निवेश सलाह नहीं है।')}</p>
        </div>
        <div className="space-y-3 text-sm">
          <div className="flex items-center justify-between border-b border-line pb-3"><span className="text-mute">Original watchlist</span><span className="font-semibold">{stocks.length} sample stocks</span></div>
          <div className="flex items-center justify-between border-b border-line pb-3"><span className="text-mute">Research dataset</span><span className={`font-semibold ${market.data?'text-up':'text-orange'}`}>{market.data?'Synthetic API connected':'API unavailable'}</span></div>
          <div className="flex items-center justify-between"><span className="text-mute">Research history</span><Link className="inline-flex items-center gap-1 font-semibold text-blue hover:gap-2" to="/history">View history <ArrowRight size={14}/></Link></div>
        </div>
      </Card>
    </section>

    <section className="grid gap-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(270px,.8fr)]">
      <Card title={t('Your watchlist','आपकी निगरानी सूची')} className="min-w-0">
        <div className="mb-3 grid grid-cols-[1fr_auto_auto] gap-4 px-2 text-[10px] font-semibold uppercase tracking-[.12em] text-slate-400"><span>Company</span><span>Sample price</span><span>Move</span></div>
        {stocks.map(s=><div key={s.ticker} className="grid grid-cols-[1fr_auto_auto] items-center gap-4 border-t border-line py-3.5">
          <div className="flex min-w-0 items-center gap-3">
            <button className="rounded-lg p-1.5 transition hover:bg-amber-50" aria-label={`${watch.includes(s.ticker)?'Remove':'Add'} ${s.ticker} ${watch.includes(s.ticker)?'to':'from'} watchlist`} aria-pressed={watch.includes(s.ticker)} onClick={()=>setWatch(watch.includes(s.ticker)?watch.filter(x=>x!==s.ticker):[...watch,s.ticker])}><Star size={17} className={watch.includes(s.ticker)?'fill-orange text-orange':'text-slate-300'}/></button>
            <Link className="truncate font-semibold hover:text-blue" to={`/research?t=${s.ticker}`}>{s.name}<span className="mt-0.5 block text-xs font-normal text-mute">{s.ticker} · {s.sector}</span></Link>
          </div>
          <span className="whitespace-nowrap text-sm font-semibold">₹{s.price.toLocaleString('en-IN')}</span><Change v={s.change}/>
        </div>)}
        <p className="mt-2 text-[11px] text-mute">Fictional sample companies and values · {AS_OF}</p>
      </Card>
      <Card title="Explore Signal Desk">
        <div className="space-y-2">
          <Link to="/research" className="group flex items-center justify-between rounded-xl border border-line p-3 transition hover:border-blue/20 hover:bg-blue/[.03]"><span><span className="block font-semibold">Stock research</span><span className="text-xs text-mute">Review the sample company fundamentals</span></span><ArrowRight size={16} className="text-blue transition group-hover:translate-x-1"/></Link>
          <Link to="/debate" className="group flex items-center justify-between rounded-xl border border-line p-3 transition hover:border-violet/20 hover:bg-violet/[.03]"><span><span className="block font-semibold">Original sample debate</span><span className="text-xs text-mute">Keep the browser-local scripted walkthrough</span></span><ArrowRight size={16} className="text-violet transition group-hover:translate-x-1"/></Link>
          <Link to="/portfolio" className="group flex items-center justify-between rounded-xl border border-line p-3 transition hover:border-up/20 hover:bg-up/[.03]"><span><span className="block font-semibold">Portfolio simulator</span><span className="text-xs text-mute">Experiment with a local demo portfolio</span></span><ArrowRight size={16} className="text-up transition group-hover:translate-x-1"/></Link>
        </div>
      </Card>
    </section>
  </div>
}
