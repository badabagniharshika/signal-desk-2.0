import { useState } from 'react'
import { NavLink, Route, Routes, useNavigate } from 'react-router-dom'
import { Activity, BarChart3, BrainCircuit, BriefcaseBusiness, Building2, ClipboardCheck, History, LayoutDashboard, Menu, MessagesSquare, Moon, Rss, Search, ShieldAlert, ShieldCheck, Sun, Target, X } from 'lucide-react'
import { stocks } from './data/market'
import { Lang, useStored, Demo } from './components/ui'
import { useApiResource } from './hooks/useApiResource'
import type { MarketResponse } from './api/types'
import Overview from './pages/Overview'
import Research from './pages/Research'
import Debate from './pages/Debate'
import Detector from './pages/Detector'
import Past from './pages/History'
import Portfolio from './pages/Portfolio'
import Companies from './pages/Companies'
import MarketFeed from './pages/MarketFeed'
import AIResearch from './pages/AIResearch'
import Forecasts from './pages/Forecasts'
import Risk from './pages/Risk'
import Evaluation from './pages/Evaluation'

const nav = [
  ['/','Overview',LayoutDashboard],
  ['/companies','Companies',Building2],
  ['/feed','Market feed',Rss],
  ['/ai-research','AI research',BrainCircuit],
  ['/forecasts','Forecasts',Target],
  ['/portfolio','Portfolio',BriefcaseBusiness],
  ['/risk','Risk',ShieldCheck],
  ['/evaluation','Evaluation',BarChart3],
] as const

export default function App(){
  const [lang,setLang] = useStored<'en'|'hi'>('sd-lang','en')
  const [theme,setTheme] = useStored<'light'|'dark'>('sd-theme-v2','dark')
  const [menuOpen,setMenuOpen] = useState(false)
  const [searchOpen,setSearchOpen] = useState(false)
  const [q,setQ] = useState('')
  const go = useNavigate()
  const hits = q ? stocks.filter(s=>`${s.name} ${s.ticker}`.toLowerCase().includes(q.toLowerCase())) : []
  const companySearch = useApiResource<MarketResponse>('/api/market')
  const companyHits = q ? companySearch.data?.companies.filter(company=>`${company.code} ${company.sector}`.toLowerCase().includes(q.toLowerCase())) ?? [] : []

  const searchField=(id:string)=> <div className="relative w-full">
    <Search size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"/>
    <input id={id} className="field w-full pl-10" aria-label="Search stocks" placeholder={lang==='hi'?'कंपनी या टिकर खोजें':'Search a company or ticker'} value={q} onChange={e=>setQ(e.target.value)}/>
    {q&&<div className="absolute z-40 mt-2 max-h-80 w-full overflow-y-auto rounded-2xl border border-line bg-panel p-1 shadow-xl">{companyHits.map(company=><button key={company.code} className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left hover:bg-slate-50" onClick={()=>{setQ('');setSearchOpen(false);go(`/companies?code=${company.code}`)}}><span className="font-medium">{company.code}<span className="mt-0.5 block text-[10px] font-normal text-mute">Synthetic company · Sector-{company.sector}</span></span><span className="text-xs text-mute">Company research</span></button>)}{hits.map(s=><button key={s.ticker} className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left hover:bg-slate-50" onClick={()=>{setQ('');setSearchOpen(false);go(`/research?t=${s.ticker}`)}}><span className="font-medium">{s.name}<span className="mt-0.5 block text-[10px] font-normal text-mute">Original sample watchlist</span></span><span className="text-xs text-mute">{s.ticker}</span></button>)}{!hits.length&&!companyHits.length&&<p className="p-3 text-sm text-mute">{companySearch.loading?'Loading research universe…':companySearch.error?'Research universe unavailable. Try the Companies page.':'No company or watchlist matches.'}</p>}</div>}
  </div>

  return <Lang.Provider value={lang}><div className={`app-shell min-h-screen bg-canvas text-ink ${theme==='dark'?'theme-dark':''}`}>
    <header className="app-topbar sticky top-0 z-30 border-b border-line/80 backdrop-blur-xl">
      <div className="mx-auto flex min-h-[68px] max-w-[1600px] items-center gap-3 px-4 md:px-8">
        <NavLink to="/" aria-label="Signal Desk home" onClick={()=>setMenuOpen(false)} className="flex shrink-0 items-center gap-2.5">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-blue text-white shadow-sm shadow-blue/20"><Activity size={19} strokeWidth={2.4}/></span>
          <span className="app-brand-copy"><span className="block text-sm font-bold tracking-tight text-ink">Signal Desk</span><span className="hidden text-[9px] font-semibold uppercase tracking-[.14em] text-mute sm:block">Market intelligence</span></span>
        </NavLink>

        <div className="ml-auto hidden w-full max-w-xs lg:block">{searchField('stock-search')}</div>
        <div className="hidden items-center gap-2 whitespace-nowrap rounded-full border border-orange/15 bg-orange/5 px-3 py-2 text-[11px] font-medium text-orange xl:flex"><span className="h-1.5 w-1.5 rounded-full bg-orange"/>Synthetic dataset · not live</div>
        <div className="hidden sm:block"><Demo/></div>
        <button className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-line bg-white text-mute transition hover:bg-slate-50 hover:text-ink" aria-label={`Switch to ${theme==='light'?'dark':'light'} mode`} aria-pressed={theme==='dark'} title={`Switch to ${theme==='light'?'dark':'light'} mode`} onClick={()=>setTheme(theme==='light'?'dark':'light')}>{theme==='light'?<Moon size={17}/>:<Sun size={17}/>}</button>
        <select className="field !py-2 text-xs font-medium" aria-label="Language" value={lang} onChange={e=>setLang(e.target.value as 'en'|'hi')}><option value="en">EN</option><option value="hi">हिंदी</option></select>
        <button className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-line bg-white text-mute transition hover:bg-slate-50 hover:text-ink md:hidden" aria-label={menuOpen?'Close navigation':'Open navigation'} aria-expanded={menuOpen} onClick={()=>setMenuOpen(!menuOpen)}>{menuOpen?<X size={18}/>:<Menu size={18}/>}</button>
        <button className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-line bg-white text-mute transition hover:bg-slate-50 hover:text-ink lg:hidden" aria-label={searchOpen?'Close search':'Open search'} aria-expanded={searchOpen} onClick={()=>setSearchOpen(!searchOpen)}><Search size={17}/></button>
      </div>

      {searchOpen&&<div className="border-t border-line px-4 py-3 lg:hidden">{searchField('stock-search-mobile')}</div>}

      <nav aria-label="Main navigation" className={`top-navigation ${menuOpen?'top-navigation-open':''}`}>
        <div className="mx-auto flex max-w-[1600px] items-center gap-1 overflow-x-auto px-3 md:px-7">
          {nav.map(([to,label,Icon])=><NavLink key={to} to={to} end onClick={()=>setMenuOpen(false)} className={({isActive})=>`top-nav-link ${isActive?'active':''}`}><Icon size={16}/><span>{label}</span></NavLink>)}
        </div>
        <div className="mx-4 mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-3 sm:hidden"><Demo/><span className="text-[10px] text-mute">Synthetic replay · no live market connection</span></div>
      </nav>
    </header>

    <main className="mx-auto max-w-[1440px] p-4 md:px-8 md:py-8">
      <Routes>
        <Route path="/" element={<Overview/>}/>
        <Route path="/companies" element={<Companies/>}/>
        <Route path="/feed" element={<MarketFeed/>}/>
        <Route path="/ai-research" element={<AIResearch/>}/>
        <Route path="/forecasts" element={<Forecasts/>}/>
        <Route path="/portfolio" element={<Portfolio/>}/>
        <Route path="/risk" element={<Risk/>}/>
        <Route path="/evaluation" element={<Evaluation/>}/>
        <Route path="/research" element={<Research/>}/>
        <Route path="/debate" element={<Debate/>}/>
        <Route path="/detector" element={<Detector/>}/>
        <Route path="/history" element={<Past/>}/>
      </Routes>
      <footer className="mt-10 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-5 text-[11px] text-mute"><span>Signal Desk · Independent research, clearer decisions.</span><span>Synthetic demo only · Not investment advice.</span></footer>
    </main>
  </div></Lang.Provider>
}
