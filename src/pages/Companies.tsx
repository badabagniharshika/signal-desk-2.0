import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ArrowUpRight, BookOpenText, FileText, Search, Sparkles } from 'lucide-react'
import { ApiState } from '../components/ApiState'
import { Card, Demo } from '../components/ui'
import { useApiResource } from '../hooks/useApiResource'
import type { AnalysesResponse, MarketResponse } from '../api/types'

type FilingFilter = 'all' | 'quarterly_results' | 'annual_report' | 'earnings_call'
const filingLabels: Record<FilingFilter, string> = {
  all: 'All documents',
  quarterly_results: 'Quarterly results',
  annual_report: 'Annual report',
  earnings_call: 'Earnings call',
}

export default function Companies() {
  const [searchParams, setSearchParams] = useSearchParams()
  const market = useApiResource<MarketResponse>('/api/market')
  const analyses = useApiResource<AnalysesResponse>('/api/analyses')
  const [query, setQuery] = useState('')
  const [selectedCode, setSelectedCode] = useState(searchParams.get('code') ?? 'A01')
  const [filingFilter, setFilingFilter] = useState<FilingFilter>('all')
  useEffect(() => {
    const requested = searchParams.get('code')
    if (requested) setSelectedCode(requested)
  }, [searchParams])
  const companies = market.data?.companies ?? []
  const selected = companies.find((company) => company.code === selectedCode) ?? companies[0]
  const visibleCompanies = useMemo(
    () => companies.filter((company) =>
      `${company.code} ${company.sector}`.toLowerCase().includes(query.toLowerCase().trim())),
    [companies, query],
  )
  const filings = market.data?.filings.filter((filing) =>
    filing.code === selected?.code &&
    (filingFilter === 'all' || filing.kind === filingFilter),
  ) ?? []
  const priceSeries = market.data?.prices.find((item) => item.code === selected?.code)
  const chartData = priceSeries?.closes.map((value, index) => ({ week: index + 1, value })) ?? []
  const analysis = analyses.data?.analyses?.find((item) => item.code === selected?.code)

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow mb-2">Company research</p>
          <h1 className="text-2xl font-semibold tracking-tight md:text-[30px]">Research universe</h1>
          <p className="mt-1 text-sm text-mute">Fundamentals, filings, historical sample prices and cited research.</p>
        </div>
        <Demo />
      </header>

      <ApiState loading={market.loading} error={market.error} onRetry={market.refresh} />
      {market.data && (
        <>
          <section className="grid gap-5 xl:grid-cols-[minmax(260px,.68fr)_minmax(0,1.55fr)]">
            <Card title="Find a company" className="min-w-0">
              <label className="relative block">
                <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  className="field w-full pl-10"
                  aria-label="Search synthetic companies"
                  placeholder="Search code or sector"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                />
              </label>
              <div className="mt-4 max-h-[430px] space-y-2 overflow-y-auto pr-1">
                {visibleCompanies.map((company) => (
                  <button
                    key={company.code}
                    type="button"
                    onClick={() => { setSelectedCode(company.code); setSearchParams({ code: company.code }) }}
                    aria-pressed={company.code === selected?.code}
                    className={`flex w-full items-center justify-between gap-3 rounded-xl border p-3 text-left transition ${
                      company.code === selected?.code
                        ? 'border-blue/30 bg-blue/5'
                        : 'border-line hover:border-blue/20 hover:bg-slate-50'
                    }`}
                  >
                    <span>
                      <span className="block font-semibold">{company.code}</span>
                      <span className="mt-0.5 block text-xs text-mute">Sector-{company.sector}</span>
                    </span>
                    <span className="text-right text-xs text-mute">
                      Quality
                      <strong className="mt-1 block text-sm text-ink">{(company.quality * 100).toFixed(0)}</strong>
                    </span>
                  </button>
                ))}
                {!visibleCompanies.length && <p className="p-3 text-sm text-mute">No matching company code or sector.</p>}
              </div>
              <p className="mt-3 text-[11px] leading-5 text-mute">{market.data.dataset.label}</p>
            </Card>

            {selected ? (
              <div className="min-w-0 space-y-5">
                <section className="card overflow-hidden p-0">
                  <div className="flex flex-wrap items-start justify-between gap-4 bg-gradient-to-r from-blue/[.06] via-white to-violet/[.05] p-5 md:p-6">
                    <div>
                      <span className="inline-flex rounded-lg bg-blue/10 px-2.5 py-1 text-xs font-bold text-blue">{selected.code}</span>
                      <h2 className="mt-3 text-xl font-semibold tracking-tight">Synthetic company {selected.code}</h2>
                      <p className="mt-1 text-sm text-mute">Sector-{selected.sector} · anonymized research dataset</p>
                    </div>
                    <Link className="btn" to={`/ai-research?code=${selected.code}`}>
                      <Sparkles size={16} /> Run research <ArrowUpRight size={15} />
                    </Link>
                  </div>
                  <div className="grid gap-3 border-t border-line p-5 sm:grid-cols-2 xl:grid-cols-4">
                    {[
                      ['Illustrative price', `₹${selected.base_price.toLocaleString('en-IN')}`],
                      ['Shares outstanding', `${selected.shares.toLocaleString('en-IN')}m`],
                      ['Fundamental quality', `${(selected.quality * 100).toFixed(0)} / 100`],
                      ['Earnings growth input', `${(selected.earnings_growth * 100).toFixed(1)}%`],
                    ].map(([label, value]) => (
                      <div key={label} className="rounded-xl bg-slate-50 p-3.5">
                        <p className="text-xs text-mute">{label}</p>
                        <p className="mt-1.5 font-semibold">{value}</p>
                      </div>
                    ))}
                  </div>
                </section>

                <Card title="Historical price series" className="min-w-0">
                  <p className="mb-3 text-xs text-mute">Synthetic weekly closes · 48 samples · not exchange prices</p>
                  <div className="h-60">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                        <defs>
                          <linearGradient id="company-price-fill" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#2563EB" stopOpacity={0.2} />
                            <stop offset="95%" stopColor="#2563EB" stopOpacity={0.01} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid vertical={false} stroke="var(--sd-chart-grid)" strokeDasharray="4 5" />
                        <XAxis dataKey="week" tick={{ fill: 'var(--sd-chart-muted)', fontSize: 10 }} tickLine={false} axisLine={false} />
                        <YAxis width={58} tick={{ fill: 'var(--sd-chart-muted)', fontSize: 10 }} tickLine={false} axisLine={false} domain={['auto', 'auto']} />
                        <Tooltip
                          contentStyle={{ border: '1px solid var(--sd-line)', borderRadius: 12, background: 'var(--sd-panel)', color: 'var(--sd-ink)', fontSize: 12 }}
                          labelFormatter={(week) => `Sample week ${week}`}
                          formatter={(value) => [`₹${Number(value).toFixed(2)}`, 'Synthetic close']}
                        />
                        <Area type="monotone" dataKey="value" stroke="#2563EB" strokeWidth={2.4} fill="url(#company-price-fill)" isAnimationActive={false} />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </Card>
              </div>
            ) : (
              <div className="card grid min-h-72 place-items-center text-sm text-mute">No company data is available.</div>
            )}
          </section>

          {selected && (
            <>
              <section className="grid gap-5 xl:grid-cols-[minmax(0,1.15fr)_minmax(280px,.85fr)]">
                <Card title="Available filings and reports" className="min-w-0">
                  <div className="mb-4 flex flex-wrap gap-2">
                    {(Object.keys(filingLabels) as FilingFilter[]).map((filter) => (
                      <button
                        key={filter}
                        type="button"
                        aria-pressed={filingFilter === filter}
                        onClick={() => setFilingFilter(filter)}
                        className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${
                          filingFilter === filter ? 'bg-blue text-white' : 'bg-slate-50 text-mute hover:text-ink'
                        }`}
                      >
                        {filingLabels[filter]}
                      </button>
                    ))}
                  </div>
                  <div className="space-y-3">
                    {filings.map((filing) => (
                      <article key={filing.doc_id} className="rounded-xl border border-line p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            {filing.kind === 'earnings_call' ? <BookOpenText size={16} className="text-violet" /> : <FileText size={16} className="text-blue" />}
                            <h3 className="text-sm font-semibold">{filingLabels[filing.kind as FilingFilter] ?? filing.kind}</h3>
                          </div>
                          <span className="text-[11px] text-mute">Week {filing.week} · {filing.doc_id}</span>
                        </div>
                        <ul className="mt-3 space-y-2">
                          {filing.passages.map((passage) => (
                            <li key={passage} className="border-l-2 border-blue/20 pl-3 text-sm leading-6 text-mute">{passage}</li>
                          ))}
                        </ul>
                      </article>
                    ))}
                    {!filings.length && <p className="py-5 text-center text-sm text-mute">No documents match this filter.</p>}
                  </div>
                  <p className="mt-4 text-[11px] leading-5 text-mute">Document text and reported figures are generated sample data; they are not actual issuer filings.</p>
                </Card>

                <div className="space-y-5">
                  <Card title="Company research summary">
                    {analysis ? (
                      <>
                        <p className="text-sm leading-6 text-mute">{analysis.judge.thesis}</p>
                        <div className="mt-4 rounded-xl bg-blue/5 p-3.5">
                          <p className="text-xs font-semibold text-blue">Research confidence</p>
                          <p className="mt-1 text-lg font-semibold">{Math.round(analysis.judge.confidence * 100)}%</p>
                        </div>
                        <Link to={`/ai-research?code=${selected.code}`} className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-blue">
                          View full debate <ArrowUpRight size={14} />
                        </Link>
                      </>
                    ) : (
                      <div className="rounded-xl bg-slate-50 p-4 text-sm leading-6 text-mute">
                        Run the deterministic research pipeline to generate a balanced, citation-checked company summary.
                        <Link className="mt-3 inline-flex items-center gap-1 font-semibold text-blue" to={`/ai-research?code=${selected.code}`}>
                          Open AI research <ArrowUpRight size={14} />
                        </Link>
                      </div>
                    )}
                    {analyses.error && <p className="mt-3 text-xs text-orange">Saved research could not be loaded: {analyses.error}</p>}
                  </Card>
                  <Card title="Synthetic dataset context">
                    <div className="space-y-3 text-sm">
                      <p className="leading-6 text-mute">The supplied market is a seeded, anonymized replay dataset with {market.data.companies.length} companies and {market.data.meta.weeks} weekly price samples.</p>
                      <div className="flex justify-between border-t border-line pt-3"><span className="text-mute">Dataset cutoff</span><strong>Week {market.data.dataset.as_of_week}</strong></div>
                      <div className="flex justify-between border-t border-line pt-3"><span className="text-mute">Exchange connection</span><strong className="text-orange">None</strong></div>
                    </div>
                  </Card>
                </div>
              </section>
            </>
          )}
        </>
      )}
    </div>
  )
}
