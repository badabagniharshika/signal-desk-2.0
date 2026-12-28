import { useMemo, useState, type FormEvent } from 'react'
import { BadgeCheck, Filter, Send, ShieldAlert, ShieldCheck } from 'lucide-react'
import { ApiState, InlineError } from '../components/ApiState'
import { Card, Demo } from '../components/ui'
import { submitFeed } from '../api/client'
import type { FeedSubmissionResponse, MarketResponse } from '../api/types'
import { useApiResource } from '../hooks/useApiResource'

type FeedTab = 'accepted' | 'rejected' | 'quarantined'

export default function MarketFeed() {
  const market = useApiResource<MarketResponse>('/api/market')
  const [tab, setTab] = useState<FeedTab>('accepted')
  const [code, setCode] = useState('A01')
  const [text, setText] = useState('')
  const [filterCode, setFilterCode] = useState('all')
  const [submission, setSubmission] = useState<FeedSubmissionResponse | null>(null)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const items = tab === 'accepted'
    ? market.data?.accepted_feed ?? []
    : tab === 'rejected'
      ? market.data?.rejected_feed ?? []
      : market.data?.quarantined ?? []
  const visibleItems = useMemo(
    () => filterCode === 'all' ? items : items.filter((item) => item.code === filterCode),
    [filterCode, items],
  )

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitError(null)
    setSubmission(null)
    setSubmitting(true)
    try {
      const result = await submitFeed(code, text)
      setSubmission(result)
      setText('')
      setTab(result.screen.verdict)
      setFilterCode('all')
      market.refresh()
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : 'Feed submission failed.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow mb-2">Market intelligence</p>
          <h1 className="text-2xl font-semibold tracking-tight md:text-[30px]">Screened market feed</h1>
          <p className="mt-1 text-sm text-mute">Accepted, rejected and quarantined items with source trust, sentiment and screening reasons.</p>
        </div>
        <Demo />
      </header>

      <ApiState loading={market.loading} error={market.error} onRetry={market.refresh} />
      {market.data && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-orange/20 bg-orange/5 p-4">
            <div>
              <p className="text-sm font-semibold">Synthetic feed · no live news provider connected</p>
              <p className="mt-1 text-xs leading-5 text-mute">{market.data.dataset.label}. Submitted items are always treated as unverified.</p>
            </div>
            <button type="button" className="btn-secondary" onClick={market.refresh}>
              <Filter size={15} /> Refresh feed
            </button>
          </div>

          {submission && (
            <div className={`rounded-2xl border p-4 ${submission.accepted ? 'border-up/20 bg-up/5' : 'border-orange/20 bg-orange/5'}`} role="status">
              <div className="flex items-start gap-3">
                {submission.accepted ? <ShieldCheck size={19} className="mt-0.5 text-up" /> : <ShieldAlert size={19} className="mt-0.5 text-orange" />}
                <div>
                  <p className="font-semibold">Submission {submission.screen.verdict}</p>
                  <p className="mt-1 text-sm text-mute">{submission.screen.reason}</p>
                  <p className="mt-1 text-xs text-mute">Source trust {Math.round(submission.screen.trust_score * 100)}% · {submission.screen.trust_signals.join(', ') || 'No additional heuristic flags'}</p>
                </div>
              </div>
            </div>
          )}
          <InlineError message={submitError} />

          <section className="grid gap-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(280px,.75fr)]">
            <Card title="Feed review queue" className="min-w-0">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex rounded-xl bg-slate-50 p-1">
                  {([
                    ['accepted', `Accepted (${market.data.accepted_feed.length})`],
                    ['rejected', `Rejected (${market.data.rejected_feed.length})`],
                    ['quarantined', `Quarantined (${market.data.quarantined.length})`],
                  ] as const).map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={tab === value}
                      onClick={() => setTab(value)}
                      className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${tab === value ? 'bg-white text-blue shadow-sm' : 'text-mute hover:text-ink'}`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <label className="flex items-center gap-2 text-xs text-mute">
                  Company
                  <select className="field !py-2" value={filterCode} onChange={(event) => setFilterCode(event.target.value)}>
                    <option value="all">All companies</option>
                    {market.data.companies.map((company) => <option key={company.code} value={company.code}>{company.code}</option>)}
                  </select>
                </label>
              </div>

              <div className="space-y-3">
                {visibleItems.map((item) => (
                  <article key={item.doc_id} className="rounded-xl border border-line p-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`rounded-lg px-2 py-1 text-[10px] font-bold uppercase tracking-wide ${tab === 'accepted' ? 'bg-up/10 text-up' : tab === 'rejected' ? 'bg-down/10 text-down' : 'bg-orange/10 text-orange'}`}>
                        {tab === 'accepted' ? 'Accepted' : tab === 'rejected' ? 'Rejected' : 'Quarantined'}
                      </span>
                      {item.code && <span className="rounded-lg bg-blue/10 px-2 py-1 text-[10px] font-semibold text-blue">{item.code}</span>}
                      <span className="text-[11px] text-mute">{item.source ?? 'Unknown source'} · {item.doc_id}</span>
                      {item.trust_score !== undefined && (
                        <span className={`ml-auto text-xs font-semibold ${item.trust_score >= 0.55 ? 'text-up' : 'text-orange'}`}>
                          Trust {Math.round(item.trust_score * 100)}%
                        </span>
                      )}
                    </div>
                    <p className="mt-3 text-sm leading-6">{item.text}</p>
                    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line pt-3 text-xs text-mute">
                      <span>Sentiment: {item.sentiment === undefined ? 'not scored' : `${Math.round(item.sentiment * 100)}% positive`}</span>
                      {item.week !== undefined && <span>Sample week {item.week}</span>}
                    </div>
                    {item.reason && <p className="mt-3 rounded-lg bg-orange/5 p-3 text-xs leading-5 text-orange">Screening reason: {item.reason}</p>}
                    {!!item.trust_signals?.length && <p className="mt-2 text-xs text-mute">Signals: {item.trust_signals.join(' · ')}</p>}
                  </article>
                ))}
                {!visibleItems.length && <p className="rounded-xl border border-dashed border-line p-8 text-center text-sm text-mute">No feed items match this view.</p>}
              </div>
            </Card>

            <div className="space-y-5">
              <Card title="Submit an item for screening">
                <form className="space-y-4" onSubmit={handleSubmit}>
                  <label className="block">
                    <span className="mb-1.5 block text-xs font-semibold text-mute">Company</span>
                    <select className="field w-full" value={code} onChange={(event) => setCode(event.target.value)}>
                      {market.data.companies.map((company) => <option key={company.code} value={company.code}>{company.code} · Sector-{company.sector}</option>)}
                    </select>
                  </label>
                  <label className="block">
                    <span className="mb-1.5 block text-xs font-semibold text-mute">News or claim text</span>
                    <textarea
                      className="field min-h-32 w-full resize-y leading-6"
                      required
                      maxLength={2000}
                      value={text}
                      onChange={(event) => setText(event.target.value)}
                      placeholder="Paste a market item to screen; it will be treated as unverified user content."
                    />
                    <span className="mt-1 block text-right text-[11px] text-mute">{text.length}/2000</span>
                  </label>
                  <button type="submit" className="btn w-full" disabled={submitting || !text.trim()}>
                    <Send size={15} /> {submitting ? 'Screening…' : 'Submit for screening'}
                  </button>
                  <p className="text-[11px] leading-5 text-mute">The sender cannot set a trusted source. Prompt-injection and low-trust checks run before any accepted item can reach a research agent.</p>
                </form>
              </Card>

              <Card title="Screening controls">
                <ul className="space-y-3 text-sm">
                  {[
                    'Prompt-injection detection',
                    'Rumour and source-trust scoring',
                    'Coordinated-hype heuristics',
                    'Pressure-language detection',
                    'Citation verification before research output',
                  ].map((control) => (
                    <li key={control} className="flex items-center gap-2.5 border-b border-line pb-3 last:border-0 last:pb-0">
                      <BadgeCheck size={16} className="shrink-0 text-up" /> {control}
                    </li>
                  ))}
                </ul>
                <p className="mt-4 text-[11px] leading-5 text-mute">Heuristic screening reduces obvious manipulation; it is not proof that accepted content is true.</p>
              </Card>
            </div>
          </section>
        </>
      )}
    </div>
  )
}
