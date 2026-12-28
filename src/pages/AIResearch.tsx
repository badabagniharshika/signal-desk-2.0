import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowRight, AudioLines, BadgeCheck, BrainCircuit, LoaderCircle, Play, Scale, ShieldAlert, Sparkles, TrendingDown, TrendingUp } from 'lucide-react'
import { apiPost, explainCompany, requestVoice } from '../api/client'
import { ApiState, InlineError } from '../components/ApiState'
import { Card, Demo } from '../components/ui'
import type { AnalysesResponse, ExplanationResponse, MarketResponse, ResearchAnalysis, RunResponse, RuntimeResponse } from '../api/types'
import { useApiResource } from '../hooks/useApiResource'

function claimText(claim: { fact?: string; point?: string }) {
  return claim.fact ?? claim.point ?? 'Evidence item'
}

export default function AIResearch() {
  const [searchParams, setSearchParams] = useSearchParams()
  const initialCode = searchParams.get('code') ?? 'A01'
  const [code, setCode] = useState(initialCode)
  const market = useApiResource<MarketResponse>('/api/market')
  const saved = useApiResource<AnalysesResponse>('/api/analyses')
  const runtime = useApiResource<RuntimeResponse>('/api/runtime')
  const [runResult, setRunResult] = useState<RunResponse | null>(null)
  const [running, setRunning] = useState(false)
  const [runError, setRunError] = useState<string | null>(null)
  const [explanation, setExplanation] = useState<ExplanationResponse | null>(null)
  const [explainLang, setExplainLang] = useState<'en' | 'hi'>('en')
  const [explainError, setExplainError] = useState<string | null>(null)
  const [voiceStatus, setVoiceStatus] = useState<string | null>(null)
  const [speaking, setSpeaking] = useState(false)

  useEffect(() => {
    const requested = searchParams.get('code')
    if (requested && requested !== code) setCode(requested)
  }, [searchParams, code])

  const allAnalyses = runResult?.analyses ?? saved.data?.analyses ?? []
  const analysis = allAnalyses.find((item) => item.code === code)
  const company = market.data?.companies.find((item) => item.code === code)
  const sortedCompanies = useMemo(
    () => market.data?.companies ?? Array.from({ length: 12 }, (_, index) => ({
      code: `A${String(index + 1).padStart(2, '0')}`,
      sector: 'Demo',
    })),
    [market.data],
  )

  async function runResearch() {
    setRunning(true)
    setRunError(null)
    setExplanation(null)
    setVoiceStatus(null)
    try {
      const result = await apiPost<RunResponse>('/api/run', {})
      setRunResult(result)
      saved.refresh()
    } catch (error) {
      setRunError(error instanceof Error ? error.message : 'Research could not be completed.')
    } finally {
      setRunning(false)
    }
  }

  async function getExplanation(language: 'en' | 'hi') {
    setExplainLang(language)
    setExplainError(null)
    setVoiceStatus(null)
    try {
      const result = await explainCompany(code, language)
      setExplanation(result)
    } catch (error) {
      setExplainError(error instanceof Error ? error.message : 'The explanation could not be generated.')
    }
  }

  async function playExplanation() {
    if (!analysis) return
    setVoiceStatus(null)
    setSpeaking(true)
    try {
      const audioBlob = await requestVoice(code, explainLang)
      const audioUrl = URL.createObjectURL(audioBlob)
      const audio = new Audio(audioUrl)
      audio.onended = () => {
        URL.revokeObjectURL(audioUrl)
        setSpeaking(false)
      }
      audio.onerror = () => {
        URL.revokeObjectURL(audioUrl)
        setVoiceStatus('Audio playback failed in this browser.')
        setSpeaking(false)
      }
      await audio.play()
      setVoiceStatus('Playing server-generated audio.')
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Voice playback is unavailable.'
      if (!message.includes('(501)')) {
        setVoiceStatus(message)
        setSpeaking(false)
        return
      }
      try {
        const result = explanation?.lang === explainLang
          ? explanation
          : await explainCompany(code, explainLang)
        setExplanation(result)
        if (!('speechSynthesis' in window)) {
          setVoiceStatus('This device does not support browser speech playback.')
          setSpeaking(false)
          return
        }
        window.speechSynthesis.cancel()
        const utterance = new SpeechSynthesisUtterance(result.text)
        utterance.lang = explainLang === 'hi' ? 'hi-IN' : 'en-IN'
        utterance.onend = () => setSpeaking(false)
        utterance.onerror = () => {
          setVoiceStatus('Browser speech playback failed.')
          setSpeaking(false)
        }
        window.speechSynthesis.speak(utterance)
        setVoiceStatus('Playing with browser speech; server TTS is not installed.')
      } catch (fallbackError) {
        setVoiceStatus(fallbackError instanceof Error ? fallbackError.message : 'Voice playback is unavailable.')
        setSpeaking(false)
      }
    }
  }

  function selectCompany(nextCode: string) {
    setCode(nextCode)
    setSearchParams({ code: nextCode })
    setExplanation(null)
    setVoiceStatus(null)
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow mb-2">Evidence-led research</p>
          <h1 className="text-2xl font-semibold tracking-tight md:text-[30px]">AI research desk</h1>
          <p className="mt-1 text-sm text-mute">Fundamentals, screened news and deterministic quant feed an independent bull/bear debate.</p>
        </div>
        <Demo />
      </header>

      <ApiState loading={market.loading} error={market.error} onRetry={market.refresh} />
      {market.data && (
        <>
          <section className="card flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <label htmlFor="research-company" className="text-sm font-semibold">Research company</label>
              <select id="research-company" className="field min-w-44" value={code} onChange={(event) => selectCompany(event.target.value)}>
                {sortedCompanies.map((item) => <option key={item.code} value={item.code}>{item.code} · Sector-{item.sector}</option>)}
              </select>
              {company && <span className="text-xs text-mute">Synthetic company · Sector-{company.sector}</span>}
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-2 rounded-full bg-slate-50 px-3 py-2 text-xs text-mute">
                <span className={`h-2 w-2 rounded-full ${runtime.data?.runtime === 'offline' ? 'bg-up' : 'bg-violet'}`} />
                {runtime.data?.runtime === 'offline' ? 'Deterministic offline engine' : runtime.data?.runtime === 'host' ? 'Local model runtime' : 'Checking research runtime'}
              </span>
              <button type="button" className="btn" disabled={running} onClick={runResearch}>
                {running ? <LoaderCircle size={16} className="animate-spin" /> : <Sparkles size={16} />}
                {running ? 'Running all agents…' : 'Run full research'}
              </button>
            </div>
            {runtime.data && <p className="w-full text-xs text-mute">{runtime.data.note} · {market.data.dataset.label}</p>}
            {runtime.error && <p className="w-full text-xs text-orange">Runtime status unavailable: {runtime.error}</p>}
          </section>
          <InlineError message={runError} />
          <ApiState loading={saved.loading} error={saved.error} onRetry={saved.refresh} />

          {analysis ? (
            <>
              <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                <article className="card">
                  <div className="flex items-center gap-2 text-xs font-semibold text-mute"><Sparkles size={15} className="text-blue" />Four-week replay probability</div>
                  <p className="mt-4 text-3xl font-semibold">{Math.round(analysis.forecast.p * 100)}%</p>
                  <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-gradient-to-r from-blue to-violet" style={{ width: `${analysis.forecast.p * 100}%` }} /></div>
                  <p className="mt-2 text-[11px] leading-5 text-mute">Chance of beating the synthetic equal-weight index in this historical replay.</p>
                </article>
                <article className="card">
                  <div className="flex items-center gap-2 text-xs font-semibold text-mute"><BrainCircuit size={15} className="text-violet" />Research confidence</div>
                  <p className="mt-4 text-3xl font-semibold">{Math.round(analysis.judge.confidence * 100)}%</p>
                  <p className="mt-2 text-[11px] leading-5 text-mute">Judge confidence in the evidence synthesis, not a guarantee of forecast accuracy.</p>
                </article>
                <article className="card">
                  <div className="flex items-center gap-2 text-xs font-semibold text-mute"><BadgeCheck size={15} className="text-up" />Citation gate</div>
                  <p className="mt-4 text-3xl font-semibold">{analysis.citation_audit.verified}</p>
                  <p className="mt-2 text-[11px] leading-5 text-mute">{analysis.citation_audit.rejected} unsupported citations removed before the judge.</p>
                </article>
                <article className="card">
                  <div className="flex items-center gap-2 text-xs font-semibold text-mute"><Scale size={15} className="text-orange" />Quant engine</div>
                  <p className="mt-4 text-3xl font-semibold">{(analysis.quant.ret_8w * 100).toFixed(1)}%</p>
                  <p className="mt-2 text-[11px] leading-5 text-mute">Eight-week sample return · volatility {(analysis.quant.vol_8w * 100).toFixed(2)}% · computed in Python.</p>
                </article>
              </section>

              <section className="rounded-2xl border border-blue/15 bg-gradient-to-r from-blue/[.045] via-violet/[.035] to-transparent p-5 md:p-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="max-w-4xl">
                    <div className="mb-2 flex flex-wrap items-center gap-2">
                      <h2 className="text-base font-semibold">Judge’s balanced conclusion · {analysis.code}</h2>
                      <span className="rounded-full bg-orange/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-orange">Historical replay · not live</span>
                    </div>
                    <p className="text-sm leading-6 text-mute">{analysis.judge.thesis}</p>
                    <p className="mt-2 text-xs text-mute">Forecast snapshot: week {analysis.forecast.as_of_week} · outcome window: subsequent four synthetic weeks.</p>
                    {!!analysis.judge.key_facts.length && (
                      <div className="mt-4 grid gap-2 md:grid-cols-3">
                        {analysis.judge.key_facts.map((fact, index) => (
                          <div key={`${fact.doc_id}-${index}`} className="rounded-xl border border-line bg-panel/80 p-3">
                            <p className="text-xs leading-5">{claimText(fact)}</p>
                            <p className="mt-2 text-[10px] font-semibold text-up">Verified · {fact.doc_id}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                  <Link to="/forecasts" className="inline-flex items-center gap-1 text-sm font-semibold text-blue">Forecast ledger <ArrowRight size={15} /></Link>
                </div>
              </section>

              <section className="grid gap-4 xl:grid-cols-3">
                {([
                  { title: 'Fundamentals agent', Icon: BrainCircuit, color: 'text-blue', claims: analysis.fundamentals.claims, intro: analysis.fundamentals.summary },
                  { title: 'Bull advocate', Icon: TrendingUp, color: 'text-up', claims: analysis.bull, intro: 'Independent case for the strongest supported upside evidence.' },
                  { title: 'Bear advocate', Icon: TrendingDown, color: 'text-down', claims: analysis.bear, intro: 'Independent case for the risks and evidence limitations.' },
                ]).map(({ title, Icon, color, claims, intro }) => (
                  <Card key={title} title={title} className="min-w-0">
                    <div className="mb-4 flex items-start gap-3">
                      <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-slate-50 ${color}`}><Icon size={18} /></span>
                      <p className="text-xs leading-5 text-mute">{intro}</p>
                    </div>
                    <div className="space-y-3">
                      {claims.map((claim, index) => (
                        <article key={`${claim.doc_id}-${index}`} className="rounded-xl border border-line p-3">
                          <p className="text-sm leading-5">{claimText(claim)}</p>
                          <blockquote className="mt-2 border-l-2 border-blue/25 pl-2.5 text-xs leading-5 text-mute">{claim.quote}</blockquote>
                          <p className="mt-2 flex items-center gap-1 text-[10px] font-semibold text-up"><BadgeCheck size={12} />Verified · {claim.doc_id}</p>
                        </article>
                      ))}
                      {!claims.length && <p className="rounded-xl bg-slate-50 p-3 text-xs leading-5 text-mute">No supporting claim passed the citation gate.</p>}
                    </div>
                  </Card>
                ))}
              </section>

              <section className="grid gap-5 xl:grid-cols-[minmax(0,1.15fr)_minmax(280px,.85fr)]">
                <Card title="News and sentiment">
                  <div className="mb-4 flex items-center justify-between gap-3 rounded-xl bg-violet/5 p-4">
                    <div><p className="text-xs text-mute">Screened-news sentiment</p><p className="mt-1 text-xl font-semibold">{Math.round(analysis.news.sentiment * 100)} / 100</p></div>
                    <div className="h-2 w-32 overflow-hidden rounded-full bg-slate-200"><div className="h-full rounded-full bg-violet" style={{ width: `${analysis.news.sentiment * 100}%` }} /></div>
                  </div>
                  <div className="space-y-3">
                    {analysis.news.drivers.map((item, index) => (
                      <div key={`${item.doc_id}-${index}`} className="border-t border-line pt-3 first:border-0 first:pt-0">
                        <p className="text-sm leading-5">{claimText(item)}</p>
                        <p className="mt-1 text-[10px] font-semibold text-up">Citation verified · {item.doc_id}</p>
                      </div>
                    ))}
                    {!analysis.news.drivers.length && <p className="text-sm text-mute">No screened company-specific news available for this replay window.</p>}
                  </div>
                  {!!analysis.quarantined.length && (
                    <p className="mt-4 flex items-start gap-2 rounded-xl bg-orange/5 p-3 text-xs leading-5 text-orange">
                      <ShieldAlert size={15} className="mt-0.5 shrink-0" />
                      {analysis.quarantined.length} untrusted item(s) excluded from this company’s agents.
                    </p>
                  )}
                </Card>

                <Card title="Explain this research">
                  <p className="text-sm leading-6 text-mute">Generate a simple-English or Hindi explanation. Browser speech is used if the optional server TTS runtime is not installed.</p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <button type="button" className={`btn-secondary ${explainLang === 'en' ? '!border-blue/30 !bg-blue/5 !text-blue' : ''}`} onClick={() => getExplanation('en')}>Explain in English</button>
                    <button type="button" className={`btn-secondary ${explainLang === 'hi' ? '!border-blue/30 !bg-blue/5 !text-blue' : ''}`} onClick={() => getExplanation('hi')}>हिंदी में समझाएँ</button>
                  </div>
                  {explanation && <p className="mt-4 rounded-xl bg-slate-50 p-4 text-sm leading-6" lang={explanation.lang}>{explanation.text}</p>}
                  <InlineError message={explainError} />
                  <button type="button" className="btn mt-4 w-full" disabled={speaking} onClick={playExplanation}>
                    {speaking ? <LoaderCircle size={15} className="animate-spin" /> : <AudioLines size={15} />}
                    {speaking ? 'Preparing voice…' : <><Play size={13} /> Play explanation</>}
                  </button>
                  {voiceStatus && <p className="mt-2 text-xs leading-5 text-mute" role="status">{voiceStatus}</p>}
                  <p className="mt-3 text-[11px] leading-5 text-mute">Education only · not investment advice.</p>
                </Card>
              </section>
            </>
          ) : (
            <section className="card flex min-h-56 flex-col items-center justify-center px-5 text-center">
              <BrainCircuit size={28} className="text-violet" />
              <h2 className="mt-4 font-semibold">No research run loaded</h2>
              <p className="mt-1 max-w-lg text-sm leading-6 text-mute">Run the full desk once to generate citation-checked agent responses, deterministic quant metrics, replay forecasts and the paper portfolio.</p>
              {saved.data?.note && <p className="mt-2 text-xs text-mute">{saved.data.note}</p>}
              <button type="button" className="btn mt-4" disabled={running} onClick={runResearch}>
                {running ? <LoaderCircle size={16} className="animate-spin" /> : <Sparkles size={16} />}
                {running ? 'Running all agents…' : 'Run full research'}
              </button>
            </section>
          )}
        </>
      )}
    </div>
  )
}
