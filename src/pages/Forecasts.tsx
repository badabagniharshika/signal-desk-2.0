import { Link } from 'react-router-dom'
import { ArrowRight, Clock3, Target } from 'lucide-react'
import { ApiState } from '../components/ApiState'
import { Card } from '../components/ui'
import type { AnalysesResponse, EvaluationResponse } from '../api/types'
import { useApiResource } from '../hooks/useApiResource'

export default function Forecasts() {
  const analyses = useApiResource<AnalysesResponse>('/api/analyses')
  const evaluation = useApiResource<EvaluationResponse>('/api/eval')
  const current = analyses.data?.analyses ?? []
  const rows = evaluation.data?.rows ?? []

  return (
    <div className="space-y-6">
      <header>
        <p className="eyebrow mb-2">Four-week research signal</p>
        <h1 className="text-2xl font-semibold tracking-tight md:text-[30px]">Forecast ledger</h1>
        <p className="mt-1 text-sm text-mute">Probability estimates and committed runs against the sealed synthetic replay window.</p>
      </header>

      <ApiState loading={analyses.loading || evaluation.loading} error={analyses.error ?? evaluation.error} onRetry={() => { analyses.refresh(); evaluation.refresh() }} />
      {(current.length > 0 || rows.length > 0) && (
        <>
          <div className="rounded-2xl border border-orange/20 bg-orange/5 p-4">
            <p className="text-sm font-semibold">Historical synthetic replay · not live predictions</p>
            <p className="mt-1 text-xs leading-5 text-mute">Forecasts are generated from synthetic evidence available through week T−4. The sealed tail is used only to score the replay; no external market data or actual trading signals are involved.</p>
          </div>

          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {current.map((analysis) => (
              <article key={analysis.code} className="card card-hover">
                <div className="flex items-start justify-between gap-3">
                  <div><p className="text-xs font-semibold uppercase tracking-wide text-mute">{analysis.code} · 4 weeks</p><p className="mt-2 text-3xl font-semibold">{Math.round(analysis.forecast.p * 100)}%</p></div>
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-blue/10 text-blue"><Target size={18} /></span>
                </div>
                <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-gradient-to-r from-blue to-violet" style={{ width: `${analysis.forecast.p * 100}%` }} /></div>
                <p className="mt-3 text-xs leading-5 text-mute">Probability of beating the equal-weight synthetic index · snapshot week {analysis.forecast.as_of_week}.</p>
                <Link to={`/ai-research?code=${analysis.code}`} className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-blue">Review evidence <ArrowRight size={14} /></Link>
              </article>
            ))}
            {!current.length && (
              <Card title="No current forecast run" className="sm:col-span-2 xl:col-span-3">
                <p className="text-sm leading-6 text-mute">Run AI research to calculate a forecast from the deterministic research pipeline.</p>
                <Link className="btn mt-4" to="/ai-research">Open AI research <ArrowRight size={15} /></Link>
              </Card>
            )}
          </section>

          <Card title="Sealed forecast history">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-xs text-mute">
              <span className="inline-flex items-center gap-2"><Clock3 size={14} />{rows.length} scored ledger entries</span>
              <span>One committed entry per synthetic snapshot; repeat runs reuse it.</span>
            </div>
            {rows.length ? (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[680px] text-left text-sm">
                  <thead><tr className="border-b border-line text-[10px] font-semibold uppercase tracking-[.12em] text-mute">
                    <th className="pb-3 pr-4">Company</th><th className="pb-3 pr-4">Probability</th><th className="pb-3 pr-4">Outcome</th><th className="pb-3 pr-4">Brier score</th><th className="pb-3">Snapshot</th>
                  </tr></thead>
                  <tbody>{rows.slice().reverse().slice(0, 48).map((row, index) => (
                    <tr key={`${row.run_id ?? 'seed'}-${row.code}-${index}`} className="border-b border-line last:border-0">
                      <td className="py-3 pr-4 font-semibold">{row.code}</td>
                      <td className="py-3 pr-4">{Math.round(row.p * 100)}%</td>
                      <td className="py-3 pr-4"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${row.outcome ? 'bg-up/10 text-up' : 'bg-down/10 text-down'}`}>{row.outcome ? 'Beat index' : 'Did not beat'}</span></td>
                      <td className="py-3 pr-4">{row.brier.toFixed(4)}</td>
                      <td className="py-3 text-xs text-mute">{row.as_of_week ? `Week ${row.as_of_week}` : 'Reference seed'}{row.committed_at && row.committed_at !== 'sealed-at-T' ? ` · ${new Date(row.committed_at).toLocaleString()}` : ''}</td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            ) : (
              <p className="rounded-xl bg-slate-50 p-4 text-sm text-mute">{evaluation.data?.note ?? 'No scored forecasts are available yet.'}</p>
            )}
          </Card>
        </>
      )}
    </div>
  )
}
