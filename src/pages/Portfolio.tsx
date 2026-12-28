import { useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ArrowDownRight, ArrowUpRight, BriefcaseBusiness, LoaderCircle, Minus, Plus, RotateCcw, Wallet } from 'lucide-react'
import { stocks } from '../data/market'
import { ApiState, InlineError } from '../components/ApiState'
import { Card, Demo, useStored } from '../components/ui'
import { apiPost } from '../api/client'
import type { PortfolioResponse, RunResponse } from '../api/types'
import { useApiResource } from '../hooks/useApiResource'

type Holding = { ticker: string; shares: number }
const initialHoldings: Holding[] = [{ticker:'DEMOTECH',shares:24},{ticker:'DEMOPOWER',shares:60}]
const colors = ['#2563EB','#7C3AED','#F97316','#10B981']

export default function Portfolio(){
  const engine = useApiResource<PortfolioResponse>('/api/portfolio')
  const [running, setRunning] = useState(false)
  const [engineError, setEngineError] = useState<string | null>(null)
  const [holdings,setHoldings] = useStored<Holding[]>('sd-portfolio',initialHoldings)
  const [ticker,setTicker] = useState(stocks[0].ticker)
  const [quantity,setQuantity] = useState('10')
  const positions = useMemo(()=>holdings.map(holding=>{const stock=stocks.find(item=>item.ticker===holding.ticker);return stock?{...holding,stock,value:holding.shares*stock.price}:null}).filter((item):item is NonNullable<typeof item>=>item!==null),[holdings])
  const total = positions.reduce((sum,position)=>sum+position.value,0)
  const shareCount = positions.reduce((sum,position)=>sum+position.shares,0)
  const engineView = engine.data
  const researchPortfolio = engineView?.portfolio

  const addShares=(event:FormEvent<HTMLFormElement>)=>{
    event.preventDefault()
    const shares=Math.floor(Number(quantity))
    if(!Number.isFinite(shares)||shares<1)return
    const existing=holdings.find(position=>position.ticker===ticker)
    setHoldings(existing?holdings.map(position=>position.ticker===ticker?{...position,shares:position.shares+shares}:position):[...holdings,{ticker,shares}])
  }
  const changeShares=(symbol:string,delta:number)=>{
    setHoldings(holdings.flatMap(position=>position.ticker!==symbol?[position]:position.shares+delta>0?[{...position,shares:position.shares+delta}]:[]))
  }
  const runEngine=async()=>{
    setRunning(true);setEngineError(null)
    try{await apiPost<RunResponse>('/api/run',{});engine.refresh()}
    catch(error){setEngineError(error instanceof Error?error.message:'The paper portfolio could not be generated.')}
    finally{setRunning(false)}
  }

  return <div className="space-y-6">
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div><p className="eyebrow mb-2">Practice without the pressure</p><h1 className="text-2xl font-semibold tracking-tight md:text-[30px]">Portfolio simulator</h1><p className="mt-1 text-sm text-mute">Explore position sizing with fictional sample prices. Saved only in this browser.</p></div><Demo/>
    </div>

    <section className="space-y-4" aria-label="Research-engine paper portfolio">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><p className="eyebrow mb-1">Research-engine allocation</p><h2 className="text-lg font-semibold">Risk-managed paper portfolio</h2><p className="mt-1 text-xs text-mute">Separate from your browser-local sample holdings · no broker or real trades.</p></div>
        <div className="flex flex-wrap gap-2">
          <Link className="btn-secondary" to="/risk">Risk analytics</Link>
          <button type="button" className="btn" disabled={running} onClick={runEngine}>{running?<LoaderCircle size={15} className="animate-spin"/>:<BriefcaseBusiness size={15}/>} {running?'Running research…':'Run research engine'}</button>
        </div>
      </div>
      {!engine.data&&<ApiState loading={engine.loading} error={engine.error} onRetry={engine.refresh}/>}
      <InlineError message={engineError}/>
      {engine.data?.note&&<div className="card flex flex-wrap items-center justify-between gap-3"><p className="text-sm leading-6 text-mute">{engine.data.note} Run the research engine to generate the separate risk-limited paper allocation.</p><button type="button" className="btn" disabled={running} onClick={runEngine}>{running?'Calculating…':'Generate paper allocation'}</button></div>}
      {researchPortfolio&&<div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(280px,.8fr)]">
        <Card title="Synthetic replay allocation">
          <div className="mb-4 grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl bg-slate-50 p-3"><p className="text-[11px] text-mute">Paper Sharpe</p><p className="mt-1 font-semibold">{engineView?.risk?.sharpe_paper.toFixed(2)??'—'}</p></div>
            <div className="rounded-xl bg-slate-50 p-3"><p className="text-[11px] text-mute">Max drawdown</p><p className="mt-1 font-semibold">{engineView?.risk?`${(engineView.risk.max_drawdown*100).toFixed(2)}%`:'—'}</p></div>
            <div className="rounded-xl bg-slate-50 p-3"><p className="text-[11px] text-mute">Cash</p><p className="mt-1 font-semibold">{(researchPortfolio.cash*100).toFixed(1)}%</p></div>
          </div>
          <div className="space-y-3">
            {Object.entries(researchPortfolio.weights).sort((a,b)=>b[1]-a[1]).map(([code,weight])=><div key={code} className="flex items-center gap-3 text-sm"><span className="w-12 font-semibold">{code}</span><div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-blue" style={{width:`${weight/researchPortfolio.limits.max_position*100}%`}}/></div><span className="w-14 text-right text-xs text-mute">{(weight*100).toFixed(2)}%</span></div>)}
          </div>
          <p className="mt-4 border-t border-line pt-3 text-[11px] leading-5 text-mute">Limits: 12% single position · 35% sector · 15% historical drawdown · −20% overnight stress.</p>
        </Card>
        <Card title="Performance and safety">
          <div className="space-y-3 text-sm">
            <div className="flex justify-between border-b border-line pb-3"><span className="text-mute">12-week sample value</span><strong>{engineView?.risk?.final_value?.toFixed(2)??'—'}</strong></div>
            <div className="flex justify-between border-b border-line pb-3"><span className="text-mute">Overnight stress hit</span><strong>{engineView?.stress?`${(engineView.stress.portfolio_hit*100).toFixed(2)}%`:'—'}</strong></div>
            <div className="flex justify-between"><span className="text-mute">Drawdown de-risking</span><strong className={researchPortfolio.de_risk.triggered?'text-orange':'text-up'}>{researchPortfolio.de_risk.triggered?'Applied':'Not required'}</strong></div>
          </div>
          <p className="mt-4 rounded-xl bg-orange/5 p-3 text-xs leading-5 text-mute">{engineView?.data_mode}. This allocation is not connected to the browser-local holdings below.</p>
          <Link className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-blue" to="/risk">Open detailed risk analytics <ArrowDownRight size={14}/></Link>
        </Card>
      </div>}
    </section>

    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      <article className="card relative overflow-hidden"><span className="absolute -right-6 -top-6 h-24 w-24 rounded-full bg-blue/5"/><div className="relative flex items-center gap-3 text-mute"><Wallet size={17} className="text-blue"/><span className="text-sm font-medium">Illustrative portfolio value</span></div><p className="relative mt-4 text-3xl font-semibold tracking-tight">₹{total.toLocaleString('en-IN')}</p><p className="relative mt-2 text-xs text-mute">Calculated from sample prices · Not a real balance</p></article>
      <article className="card"><div className="flex items-center gap-3 text-mute"><BriefcaseBusiness size={17} className="text-violet"/><span className="text-sm font-medium">Sample positions</span></div><p className="mt-4 text-3xl font-semibold tracking-tight">{positions.length.toString().padStart(2,'0')}</p><p className="mt-2 text-xs text-mute">{shareCount.toLocaleString('en-IN')} simulated shares in total</p></article>
      <article className="card flex flex-col justify-between bg-gradient-to-br from-blue/[.04] to-violet/[.05] sm:col-span-2 xl:col-span-1"><p className="text-sm font-semibold">A safe place to experiment</p><p className="mt-2 text-sm leading-6 text-mute">Adding or reducing shares changes only this local demo. There are no orders, cash movements, or brokerage connections.</p></article>
    </div>

    <section className="grid gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(280px,.75fr)]">
      <Card title="Your sample holdings" className="min-w-0">
        {positions.length===0?<div className="rounded-2xl border border-dashed border-line p-8 text-center"><p className="font-semibold">Your demo portfolio is empty</p><p className="mt-1 text-sm text-mute">Add a sample position to get started.</p></div>:<>
          <div className="mb-3 hidden grid-cols-[minmax(0,1fr)_80px_120px_120px] gap-4 px-2 text-[10px] font-semibold uppercase tracking-[.12em] text-slate-400 sm:grid"><span>Asset</span><span className="text-right">Shares</span><span className="text-right">Sample price</span><span className="text-right">Position value</span></div>
          {positions.map((position,index)=>{const allocation=total?position.value/total*100:0;return <div key={position.ticker} className="border-t border-line py-4 first:border-t-0">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 sm:grid-cols-[minmax(0,1fr)_80px_120px_120px] sm:gap-4">
              <div className="flex min-w-0 items-center gap-3"><span className="h-9 w-1 shrink-0 rounded-full" style={{backgroundColor:colors[index%colors.length]}}/><div className="min-w-0"><p className="truncate font-semibold">{position.stock.name}</p><p className="text-xs text-mute">{position.ticker} · {position.stock.sector}</p></div></div>
              <div className="flex items-center justify-end gap-1.5 sm:justify-center"><button className="rounded-lg border border-line p-1.5 text-mute transition hover:bg-slate-50 disabled:opacity-40" aria-label={`Remove one ${position.ticker} share`} disabled={position.shares<1} onClick={()=>changeShares(position.ticker,-1)}><Minus size={13}/></button><span className="min-w-7 text-center text-sm font-semibold">{position.shares}</span><button className="rounded-lg border border-line p-1.5 text-mute transition hover:bg-slate-50" aria-label={`Add one ${position.ticker} share`} onClick={()=>changeShares(position.ticker,1)}><Plus size={13}/></button></div>
              <p className="col-start-1 text-xs text-mute sm:col-auto sm:text-right">₹{position.stock.price.toLocaleString('en-IN')} / share</p><p className="col-start-2 row-start-2 whitespace-nowrap text-right text-sm font-semibold sm:col-auto sm:row-auto">₹{position.value.toLocaleString('en-IN')}</p>
            </div>
            <div className="mt-3 flex items-center gap-3 pl-4"><div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full" style={{width:`${allocation}%`,backgroundColor:colors[index%colors.length]}}/></div><span className="w-12 text-right text-[11px] text-mute">{allocation.toFixed(1)}%</span></div>
          </div>})}
        </>}
        <div className="mt-2 border-t border-line pt-3 text-[11px] leading-5 text-mute">All companies and price values are fictional demo data. Position values are illustrative only and do not represent current market prices.</div>
      </Card>

      <div className="min-w-0 space-y-5">
        <Card title="Add to simulation">
          <form onSubmit={addShares} className="space-y-4">
            <label className="block"><span className="mb-1.5 block text-xs font-semibold text-slate-600">Sample company</span><select className="field w-full" value={ticker} onChange={event=>setTicker(event.target.value)}>{stocks.map(stock=><option key={stock.ticker} value={stock.ticker}>{stock.name}</option>)}</select></label>
            <label className="block"><span className="mb-1.5 block text-xs font-semibold text-slate-600">Number of shares</span><input className="field w-full" aria-label="Number of shares" type="number" min="1" step="1" value={quantity} onChange={event=>setQuantity(event.target.value)}/></label>
            <button type="submit" className="btn w-full"><Plus size={16}/>Add sample shares</button>
          </form>
        </Card>
        <Card title="Position mix">
          {positions.length?<>
            <div className="flex items-center gap-5">
              <div className="relative grid h-28 w-28 shrink-0 place-items-center rounded-full" role="img" aria-label={`Illustrative position mix, total value ₹${total.toLocaleString('en-IN')}`} style={{background:`conic-gradient(${positions.map((position,index)=>{const start=positions.slice(0,index).reduce((sum,item)=>sum+item.value/total*100,0);const end=start+position.value/total*100;return `${colors[index%colors.length]} ${start}% ${end}%`}).join(', ')})`}}>
                <div className="grid h-[76px] w-[76px] place-items-center rounded-full bg-white text-center"><span className="text-[10px] font-semibold uppercase tracking-wide text-mute">sample<br/>mix</span></div>
              </div>
              <div className="min-w-0 space-y-2.5">{positions.map((position,index)=><div key={position.ticker} className="flex items-center gap-2 text-xs"><span className="h-2 w-2 shrink-0 rounded-full" style={{backgroundColor:colors[index%colors.length]}}/><span className="truncate text-slate-600">{position.ticker}</span><span className="ml-auto font-semibold">{total?(position.value/total*100).toFixed(1):'0.0'}%</span></div>)}</div>
            </div>
            <p className="mt-4 text-xs leading-5 text-mute">Allocation is based only on the fictional sample prices shown here.</p>
          </>:<p className="text-sm text-mute">Add a sample holding to see your illustrative allocation.</p>}
        </Card>
        <button className="btn-secondary w-full" onClick={()=>setHoldings(initialHoldings)}><RotateCcw size={15}/>Reset sample portfolio</button>
      </div>
    </section>
  </div>
}
