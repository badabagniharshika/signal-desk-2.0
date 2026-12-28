export interface MarketCompany {
  code: string
  sector: string
  shares: number
  base_price: number
  drift: number
  vol: number
  quality: number
  earnings_growth: number
}

export interface Filing {
  doc_id: string
  code: string
  kind: string
  week: number
  passages: string[]
}

export interface PriceSeries {
  code: string
  closes: number[]
}

export interface FeedItem {
  doc_id: string
  code?: string
  kind?: string
  week?: number
  source?: string
  sentiment?: number
  text: string
  status?: string
  trust_score?: number
  trust_signals?: string[]
  reason?: string
}

export interface MarketResponse {
  companies: MarketCompany[]
  filings: Filing[]
  prices: PriceSeries[]
  accepted_feed: FeedItem[]
  rejected_feed: FeedItem[]
  quarantined: FeedItem[]
  macro: { doc_id: string; week: number; text: string; mkt_impact: number }[]
  meta: { seed: number; weeks: number; T: number; sealed: boolean; note: string }
  dataset: { type: string; label: string; as_of_week: number; weeks: number }
}

export interface CitedClaim {
  doc_id: string
  quote: string
  fact?: string
  point?: string
  citation_verified?: boolean
}

export interface ResearchAnalysis {
  code: string
  fundamentals: { summary: string; claims: CitedClaim[] }
  news: { sentiment: number; drivers: CitedClaim[] }
  bull: CitedClaim[]
  bear: CitedClaim[]
  judge: { thesis: string; key_facts: CitedClaim[]; confidence: number }
  forecast: {
    metric: string
    p: number
    horizon_weeks: number
    as_of_week: number
    mode: string
  }
  quant: { last: number | null; ret_8w: number; vol_8w: number }
  quarantined: { doc_id: string; reason: string }[]
  citation_audit: { verified: number; rejected: number }
}

export interface AnalysesResponse {
  analyses: ResearchAnalysis[] | null
  note: string
}

export interface RunResponse {
  analyses: ResearchAnalysis[]
  portfolio: PortfolioResponse['portfolio']
  risk: PortfolioResponse['risk']
  stress: PortfolioResponse['stress']
  performance: PortfolioResponse['performance']
  ledger: { run_id: string; forecasts: EvaluationResponse['rows'] }
  elapsed_s: number
  data_mode: string
}

export interface PortfolioResponse {
  note?: string
  data_mode?: string
  performance?: { week: number; value: number }[]
  portfolio?: {
    weights: Record<string, number>
    cash: number
    trades: { code: string; weight: number; basis: string }[]
    limits: {
      max_position: number
      max_sector: number
      max_drawdown: number
    }
    de_risk: {
      triggered: boolean
      max_drawdown_before: number | null
      max_drawdown_after: number | null
      equity_scale: number
    }
    mode: string
  }
  risk?: { sharpe_paper: number; max_drawdown: number; final_value: number | null }
  stress?: {
    scenario: string
    portfolio_hit: number
    survives_dd_limit: boolean
    weights_after: Record<string, number>
    cash_after: number
  }
}

export interface EvaluationResponse {
  note?: string
  rows?: {
    code: string
    p: number
    outcome: number
    brier: number
    run_id: string | null
    committed_at: string | null
    as_of_week: number | null
    mode: string
  }[]
  mean_brier?: number
  accuracy?: number
  calibration?: {
    range: string
    count: number
    mean_probability: number
    observed_frequency: number
  }[]
  n?: number
  mode?: string
}

export interface RuntimeResponse {
  runtime: string
  note: string
}

export interface FeedSubmissionResponse {
  added: FeedItem
  accepted: boolean
  screen: {
    verdict: 'accepted' | 'rejected' | 'quarantined'
    reason: string
    trust_score: number
    trust_signals: string[]
  }
  reanalysis: ResearchAnalysis | null
}

export interface ExplanationResponse {
  code: string
  lang: 'en' | 'hi'
  text: string
  mode: string
}
