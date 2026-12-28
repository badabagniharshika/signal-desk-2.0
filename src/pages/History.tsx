import { Link } from 'react-router-dom'
import { ArrowRight, Clock3, MessagesSquare } from 'lucide-react'
import { stocks } from '../data/market'
import { Demo, useStored, useT } from '../components/ui'
import type { Session } from './Debate'
export default function History(){
  const t = useT(); const [log] = useStored<Session[]>('sd-history',[])
  return <div className="space-y-6">
    <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="eyebrow mb-2">Your saved work</p><h1 className="text-2xl font-semibold tracking-tight md:text-[30px]">{t('Research History','शोध इतिहास')}</h1><p className="mt-1 text-sm text-mute">Return to a sample debate you have completed.</p></div><Demo/></div>
    {!log.length?<section className="card flex min-h-64 flex-col items-center justify-center px-5 text-center">
      <span className="grid h-14 w-14 place-items-center rounded-2xl bg-blue/10 text-blue"><Clock3 size={24}/></span><h2 className="mt-4 font-semibold">Nothing saved just yet</h2><p className="mt-1 max-w-sm text-sm leading-6 text-mute">Complete a scripted sample debate to see it here. Your research history is stored in this browser.</p><Link className="btn mt-5" to="/debate"><MessagesSquare size={16}/>Start a sample debate</Link>
    </section>:<section className="space-y-3" aria-label="Saved debates">
      {log.map(x=>{const stock=stocks.find(s=>s.ticker===x.ticker);return <Link key={x.id} to={`/debate?t=${x.ticker}&done=1`} className="card card-hover flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-violet/10 text-violet"><MessagesSquare size={19}/></span><div className="min-w-0"><p className="truncate font-semibold">{stock?.name??x.ticker}</p><p className="mt-1 text-xs text-mute">{x.date} · Scripted sample debate · Insufficient evidence</p></div></div><span className="inline-flex items-center gap-1 text-sm font-semibold text-blue">Review <ArrowRight size={15}/></span>
      </Link>})}
    </section>}
    <p className="text-xs text-mute">Saved entries contain a date and sample ticker only. They are not externally synced.</p>
  </div>
}
