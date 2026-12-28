import { useMemo, useState } from 'react'
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Activity, AlertTriangle, LoaderCircle, ShieldCheck } from 'lucide-react'
import { Link } from 'react-router-dom'
import { apiPost } from '../api/client'
import { ApiState, InlineError } from '../components/ApiState'
import { Card } from '../components/ui'
import type { MarketResponse, PortfolioResponse, RunResponse } from '../api/types'
import { useApiResource } from '../hooks/useApiResource'

export default function Risk() {
  const portfolio = useApiResource<PortfolioResponse>('/api/portfolio')
  const market = useApiResource<MarketResponse>('/api/market')
  const [running, setRunning] = useState(false)
  const [runError, setRunError] = useState<string | null>(null)
  const view = portfolio.data
  const weights = view?.portfolio?.weights ?? {}
  const sectorRows = useMemo(() => {
    const sectors = new Map<string, number>()
    for (const [code, weight] of Object.entries(weights)) {
      const sector = market.data?.companies.find((company) => company.code === code)?.sector ?? 'Unknown'
      sectors.set(sector, (sectors.get(sector) ?? 0) + weight)
    }
    return Array.from(sectors.entries()).sort((a, b) => b[1] - a[1])
  }, [market.data, weights])

  async function runResearch() {
    setRunning(true)
    setRunError(null)
    try {
      await apiPost<RunResponse>('/api/run', {})
      portfolio.refresh()
    } catch (error) {
      setRunError(error instanceof Error ? error.message : 'The risk-managed paper portfolio could not be generated.')
    } finally {
      setRunning(false)
    }
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow mb-2">Paper exposure controls</p>
          <h1 className="text-2xl font-semibold tracking-tight md:text-[30px]">Risk analytics</h1>
          <p className="mt-1 text-sm text-mute">Position limits, sector concentration, historical drawdown and overnight stress.</p>
        </div>
        <button type="button" className="btn" disabled={running} onClick={runResearch}>
          {running ? <LoaderCircle size={15} className="animate-spin" /> : <Activity size={15} />}
          {running ? 'Calculating…' : 'Run risk engine'}
        </button>
      </header>

      <ApiState
        loading={portfolio.loading || market.loading}
        error={portfolio.error ?? market.error}
        onRetry={() => { portfolio.refresh(); market.refresh() }}
      />
      <InlineError message={runError} />
      {view && market.data && (
        view.note ? (
          <section className="card flex min-h-56 flex-col items-center justify-center px-5 text-center">
            <ShieldCheck size={28} className="text-blue" />
            <h2 className="mt-4 font-semibold">Risk engine is ready</h2>
            <p className="mt-1 max-w-lg text-sm leading-6 text-mute">{view.note} It uses only a paper portfolio and the supplied synthetic market history.</p>
            <button type="button" className="btn mt-4" disabled={running} onClick={runResearch}>
              {running ? 'Calculating…' : 'Run research and calculate risk'}
            </button>
          </section>
        ) : (
          <>
            <div className="rounded-2xl border border-orange/20 bg-orange/5 p-4">
              <p className="text-sm font-semibold">Simulation only · no broker connection or real orders</p>
              <p className="mt-1 text-xs leading-5 text-mute">{view.data_mode}. Historical sample returns are not a forecast of future risk.</p>
            </div>
            <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {[
                ['Paper Sharpe ratio', view.risk?.sharpe_paper.toFixed(2) ?? '—', 'Annualized from weekly sample returns.'],
                ['Historical max drawdown', view.risk ? `${(view.risk.max_drawdown * 100).toFixed(2)}%` : '—', 'Measured over the displayed 12-week replay.'],
                ['Overnight stress hit', view.stress ? `${(view.stress.portfolio_hit * 100).toFixed(2)}%` : '—', 'All invested positions shocked by −20%.'],
                ['Cash allocation', `${((view.portfolio?.cash ?? 0) * 100).toFixed(1)}%`, 'Remaining uninvested paper balance.'],
              ].map(([label, value, detail]) => (
                <article key={label} className="card">
                  <p className="text-xs font-semibold text-mute">{label}</p>
                  <p className="mt-3 text-3xl font-semibold tracking-tight">{value}</p>
                  <p className="mt-2 text-xs leading-5 text-mute">{detail}</p>
                </article>
              ))}
            </section>

            <section className="grid gap-5 xl:grid-cols-[minmax(0,1.3fr)_minmax(280px,.7fr)]">
              <Card title="Paper portfolio performance" className="min-w-0">
                <p className="mb-3 text-xs text-mute">Normalized to 100 at the start of this synthetic 12-week sample window.</p>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={view.performance ?? []} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                      <defs><linearGradient id="risk-performance-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#10B981" stopOpacity={0.2} /><stop offset="95%" stopColor="#10B981" stopOpacity={0.01} /></linearGradient></defs>
                      <CartesianGrid vertical={false} stroke="var(--sd-chart-grid)" strokeDasharray="4 5" />
                      <XAxis dataKey="week" tick={{ fill: 'var(--sd-chart-muted)', fontSize: 10 }} tickLine={false} axisLine={false} />
                      <YAxis domain={['auto', 'auto']} width={54} tick={{ fill: 'var(--sd-chart-muted)', fontSize: 10 }} tickLine={false} axisLine={false} />
                      <Tooltip labelFormatter={(week) => `Sample week ${week}`} formatter={(value) => [Number(value).toFixed(2), 'Paper value']} contentStyle={{ border: '1px solid var(--sd-line)', borderRadius: 12, background: 'var(--sd-panel)', color: 'var(--sd-ink)', fontSize: 12 }} />
                      <Area type="monotone" dataKey="value" stroke="#10B981" strokeWidth={2.5} fill="url(#risk-performance-fill)" isAnimationActive={false} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
                <p className="mt-3 text-xs text-mute">Final normalized value: {view.risk?.final_value?.toFixed(2) ?? '—'}</p>
              </Card>

              <Card title="Risk guardrails">
                <div className="space-y-3">
                  {[
                    ['Maximum single position', '12%', 'No one company may exceed this weight.'],
                    ['Maximum sector allocation', '35%', 'Concentration is capped per anonymized sector.'],
                    ['Maximum drawdown', '15%', 'Historical losses trigger automatic de-risking.'],
                    ['Overnight stress budget', '−20%', 'A full-position shock must stay within the drawdown budget.'],
                  ].map(([label, value, description]) => (
                    <div key={label} className="rounded-xl border border-line p-3">
                      <div className="flex items-center justify-between gap-3"><span className="text-xs font-medium text-mute">{label}</span><strong className="text-sm">{value}</strong></div>
                      <p className="mt-1.5 text-[11px] leading-5 text-mute">{description}</p>
                    </div>
                  ))}
                </div>
                {view.portfolio?.de_risk?.triggered ? (
                  <p className="mt-4 flex gap-2 rounded-xl bg-orange/5 p-3 text-xs leading-5 text-orange">
                    <AlertTriangle size={15} className="mt-0.5 shrink-0" />
                    Automatic de-risking scaled invested exposure to {Math.round(view.portfolio.de_risk.equity_scale * 100)}% to honor the drawdown cap.
                  </p>
                ) : (
                  <p className="mt-4 flex gap-2 rounded-xl bg-up/5 p-3 text-xs leading-5 text-up">
                    <ShieldCheck size={15} className="mt-0.5 shrink-0" />
                    Current sample weights remain within the historical drawdown and stress budgets.
                  </p>
                )}
              </Card>
            </section>

            <section className="grid gap-5 xl:grid-cols-2">
              <Card title="Position allocation">
                <div className="space-y-3">
                  {Object.entries(weights).sort((a, b) => b[1] - a[1]).map(([code, weight]) => (
                    <div key={code}>
                      <div className="mb-1.5 flex justify-between text-xs"><span className="font-semibold">{code}</span><span className="text-mute">{(weight * 100).toFixed(2)}%</span></div>
                      <div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-blue" style={{ width: `${Math.min(weight / 0.12 * 100, 100)}%` }} /></div>
                    </div>
                  ))}
                  {view.portfolio?.cash !== undefined && <div className="border-t border-line pt-3 text-sm font-semibold">Cash <span className="float-right">{(view.portfolio.cash * 100).toFixed(2)}%</span></div>}
                </div>
              </Card>
              <Card title="Sector allocation">
                <div className="space-y-4">
                  {sectorRows.map(([sector, weight], index) => (
                    <div key={sector}>
                      <div className="mb-1.5 flex justify-between text-xs"><span className="font-semibold">Sector-{sector}</span><span className="text-mute">{(weight * 100).toFixed(2)}% / 35%</span></div>
                      <div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className={`h-full rounded-full ${index % 2 ? 'bg-violet' : 'bg-blue'}`} style={{ width: `${Math.min(weight / 0.35 * 100, 100)}%` }} /></div>
                    </div>
                  ))}
                  {!sectorRows.length && <p className="text-sm text-mute">Run the research engine to calculate sector exposures.</p>}
                </div>
              </Card>
            </section>
          </>
        )
      )}
    </div>
  )
}
