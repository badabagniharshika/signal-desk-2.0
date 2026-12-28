import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ApiState } from '../components/ApiState'
import { Card, Demo } from '../components/ui'
import type { EvaluationResponse } from '../api/types'
import { useApiResource } from '../hooks/useApiResource'

export default function Evaluation() {
  const evaluation = useApiResource<EvaluationResponse>('/api/eval')
  const data = evaluation.data
  const rows = data?.rows ?? []

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow mb-2">Model accountability</p>
          <h1 className="text-2xl font-semibold tracking-tight md:text-[30px]">Forecast evaluation</h1>
          <p className="mt-1 text-sm text-mute">Scoring and calibration are calculated from the forecast ledger and sealed sample outcomes.</p>
        </div>
        <Demo />
      </header>

      <ApiState loading={evaluation.loading} error={evaluation.error} onRetry={evaluation.refresh} />
      {data && (
        <>
          <div className="rounded-2xl border border-orange/20 bg-orange/5 p-4">
            <p className="text-sm font-semibold">Replay evaluation only</p>
            <p className="mt-1 text-xs leading-5 text-mute">{data.mode ?? 'These synthetic scores do not represent real-market or production forecast performance.'}</p>
          </div>
          {data.note ? (
            <Card title="No forecasts to evaluate"><p className="text-sm leading-6 text-mute">{data.note}</p></Card>
          ) : (
            <>
              <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {[
                  ['Mean Brier score', data.mean_brier?.toFixed(4) ?? '—', 'Lower is better; computed per ledger row.'],
                  ['Threshold accuracy', data.accuracy === undefined ? '—' : `${(data.accuracy * 100).toFixed(1)}%`, 'Probability ≥50% compared with the recorded outcome.'],
                  ['Scored forecasts', String(data.n ?? rows.length), 'Rows evaluated against the synthetic sealed tail.'],
                  ['Research runs', String(new Set(rows.map((row) => row.run_id).filter(Boolean)).size || (rows.length ? 'Reference' : 0)), 'Committed runs represented in the ledger.'],
                ].map(([title, value, detail]) => (
                  <article key={title} className="card">
                    <p className="text-xs font-semibold text-mute">{title}</p>
                    <p className="mt-3 text-3xl font-semibold tracking-tight">{value}</p>
                    <p className="mt-2 text-xs leading-5 text-mute">{detail}</p>
                  </article>
                ))}
              </section>

              <Card title="Calibration by probability band" className="min-w-0">
                {data.calibration?.length ? (
                  <>
                    <p className="mb-4 text-xs leading-5 text-mute">Mean forecast probability compared with the observed beat-index frequency for each populated band.</p>
                    <div className="h-72">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={data.calibration} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                          <CartesianGrid vertical={false} stroke="var(--sd-chart-grid)" strokeDasharray="4 5" />
                          <XAxis dataKey="range" tick={{ fill: 'var(--sd-chart-muted)', fontSize: 11 }} tickLine={false} axisLine={false} />
                          <YAxis domain={[0, 1]} tickFormatter={(value) => `${Math.round(Number(value) * 100)}%`} tick={{ fill: 'var(--sd-chart-muted)', fontSize: 10 }} tickLine={false} axisLine={false} width={48} />
                          <Tooltip formatter={(value) => `${(Number(value) * 100).toFixed(1)}%`} contentStyle={{ border: '1px solid var(--sd-line)', borderRadius: 12, background: 'var(--sd-panel)', color: 'var(--sd-ink)', fontSize: 12 }} />
                          <Legend />
                          <Bar dataKey="mean_probability" name="Mean probability" fill="#2563EB" radius={[5, 5, 0, 0]} />
                          <Bar dataKey="observed_frequency" name="Observed frequency" fill="#10B981" radius={[5, 5, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="mt-4 flex flex-wrap gap-2">
                      {data.calibration.map((bucket) => (
                        <span key={bucket.range} className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-mute">
                          {bucket.range}: {bucket.count} · observed {(bucket.observed_frequency * 100).toFixed(0)}%
                        </span>
                      ))}
                    </div>
                  </>
                ) : (
                  <p className="text-sm text-mute">Not enough populated probability bands to chart calibration.</p>
                )}
              </Card>

              <Card title="Evaluation rows">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[620px] text-left text-sm">
                    <thead><tr className="border-b border-line text-[10px] font-semibold uppercase tracking-[.12em] text-mute">
                      <th className="pb-3 pr-4">Company</th><th className="pb-3 pr-4">Probability</th><th className="pb-3 pr-4">Outcome</th><th className="pb-3 pr-4">Brier</th><th className="pb-3">Source</th>
                    </tr></thead>
                    <tbody>{rows.slice().reverse().map((row, index) => (
                      <tr key={`${row.run_id ?? 'seed'}-${row.code}-${index}`} className="border-b border-line last:border-0">
                        <td className="py-3 pr-4 font-semibold">{row.code}</td>
                        <td className="py-3 pr-4">{(row.p * 100).toFixed(1)}%</td>
                        <td className="py-3 pr-4">{row.outcome ? 'Beat index' : 'Did not beat'}</td>
                        <td className="py-3 pr-4">{row.brier.toFixed(4)}</td>
                        <td className="py-3 text-xs text-mute">{row.mode === 'synthetic_historical_replay' ? `Replay · week ${row.as_of_week ?? '—'}` : 'Reference synthetic ledger'}</td>
                      </tr>
                    ))}</tbody>
                  </table>
                </div>
              </Card>
            </>
          )}
        </>
      )}
    </div>
  )
}
