import { createContext, useContext, useState, ReactNode } from 'react'
import { AreaChart, Area, CartesianGrid, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts'
import { ranges, Range, series } from '../data/market'

export function useStored<T>(key:string, init:T) {
  const [v,set] = useState<T>(()=>{ try { return JSON.parse(localStorage.getItem(key)!) ?? init } catch { return init } })
  return [v,(n:T)=>{ set(n); try { localStorage.setItem(key,JSON.stringify(n)) } catch { /* storage unavailable */ } }] as const
}
export const Lang = createContext<'en'|'hi'>('en')
export const useT = () => { const l = useContext(Lang); return (en:string,hi:string)=> l==='hi'?hi:en }
export const Demo = () => <span className="inline-flex items-center gap-1.5 rounded-full border border-orange/20 bg-orange/5 px-2.5 py-1 text-[10px] font-bold tracking-[.08em] text-orange"><span className="h-1.5 w-1.5 rounded-full bg-orange"/>DEMO DATA</span>
export const Change = ({v}:{v:number}) => <span className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-semibold ${v>=0?'bg-up/10 text-up':'bg-down/10 text-down'}`} aria-label={`${v>=0?'Up':'Down'} ${Math.abs(v).toFixed(2)} percent`}>{v>=0?'↗':'↘'} {Math.abs(v).toFixed(2)}%</span>
export const Card = ({title,children,className=''}:{title:string;children:ReactNode;className?:string}) =>
  <section className={`card ${className}`}><h2 className="mb-4 text-sm font-semibold tracking-tight text-ink">{title}</h2>{children}</section>

export function Chart({base}:{base:number}) {
  const [r,setR] = useState<Range>('1M'); const data = series(base,r)
  const color = data[data.length-1].value >= data[0].value ? '#10B981' : '#E11D48'
  const gradientId = `chart-fill-${Math.round(base)}-${r}`
  return <div>
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><p className="text-xs text-mute">Illustrative price movement</p><div className="flex gap-1 rounded-xl bg-slate-50 p-1">{ranges.map(x=><button key={x} aria-pressed={x===r} onClick={()=>setR(x)} className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${x===r?'bg-white text-blue shadow-sm':'text-mute hover:text-ink'}`}>{x}</button>)}</div></div>
    <div className="h-56 sm:h-64"><ResponsiveContainer width="100%" height="100%"><AreaChart data={data} margin={{top:8,right:4,left:0,bottom:0}}>
      <defs><linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={color} stopOpacity={0.19}/><stop offset="95%" stopColor={color} stopOpacity={0.01}/></linearGradient></defs>
      <CartesianGrid vertical={false} stroke="var(--sd-chart-grid)" strokeDasharray="4 5"/>
      <XAxis dataKey="i" hide/><YAxis domain={['auto','auto']} width={54} tick={{fill:'var(--sd-chart-muted)',fontSize:11}} axisLine={false} tickLine={false} tickFormatter={value=>`₹${Number(value).toLocaleString('en-IN')}`}/>
      <Tooltip contentStyle={{border:'1px solid var(--sd-line)',borderRadius:12,background:'var(--sd-panel)',color:'var(--sd-ink)',boxShadow:'0 8px 24px rgba(23,37,84,.1)',fontSize:12}} formatter={value=>[`₹${Number(value).toLocaleString('en-IN')}`,'Illustrative value']} labelFormatter={label=>`Sample point ${label}`}/>
      <Area type="monotone" dataKey="value" stroke={color} strokeWidth={2.5} fill={`url(#${gradientId})`} activeDot={{r:4,strokeWidth:2,fill:'#fff'}} isAnimationActive={false}/>
    </AreaChart></ResponsiveContainer></div></div>
}
