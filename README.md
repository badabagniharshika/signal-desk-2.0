# Signal Desk

Signal Desk is a React/Vite market-research demo with an integrated FastAPI research engine. The supplied market is a seeded, anonymized synthetic dataset; it is not live exchange data, actual issuer filings, or investment advice.

## Run locally

Requires Node.js 18+ and Python 3.11+.

```powershell
npm.cmd install
python -m pip install -r requirements.txt
npm.cmd run dev:backend
```

In a second terminal, from this project directory:

```powershell
npm.cmd run dev
```

- Frontend: <http://127.0.0.1:5173/>
- FastAPI: <http://127.0.0.1:8000/>
- Interactive API docs: <http://127.0.0.1:8000/docs>
- Health check: <http://127.0.0.1:8000/api/health>

Vite proxies `/api` to the local FastAPI service. Keep both terminals running. The Python runtime can be started directly with:

```powershell
python -m uvicorn server:app --app-dir backend --host 127.0.0.1 --port 8000
```

## Configuration and data limits

- No API keys or external market-data subscriptions are required for offline mode.
- `VITE_API_BASE_URL` is optional; leave it empty for local development. For a separately hosted frontend, set it to the backend URL.
- Set `SIGNAL_DESK_CORS_ORIGINS` on the backend to a comma-separated list of exact frontend origins when deploying across domains. The local Vite origins are allowed by default.
- The reference runtime selects a local `z-ai` runtime only when installed; otherwise, all research uses deterministic offline agents. Server voice generation requires that optional local TTS runtime. The UI falls back to browser speech where supported.
- The engine uses 12 anonymized companies and 48 seeded weekly price samples. Company identifiers, filings, news and prices are synthetic. The original browser-local watchlist and portfolio simulator remain separate demo data.
- Replay forecasts use evidence available through week `T-4` and are scored against the following synthetic sample window. Brier score and calibration are computed from the ledger; they are not real-world forecast-performance claims.
- The portfolio is paper-only: maximum position 12%, maximum sector 35%, maximum drawdown 15%, and an overnight `-20%` stress scenario. There is no broker integration or order execution.
- Feed submissions are always untrusted user content. The detector applies injection, rumour, coordinated-hype, pressure-language and source-trust heuristics before research agents can use accepted material.

## Integrated sections

- **Overview:** workspace status, synthetic coverage and entry points to the research engine.
- **Companies:** code/sector search, synthetic fundamentals, weekly price history, quarterly results, annual-report excerpts and earnings-call excerpts.
- **Market feed:** accepted, low-trust rejected and prompt-injection quarantined items, trust scores, screening reasons, sentiment and a working submission flow.
- **AI research:** deterministic quantitative calculations, fundamentals and news agents, independent bull/bear agents, balanced judge, citation gate, and English/Hindi explanations.
- **Forecasts and Evaluation:** historical replay probabilities, appended forecast ledger, Brier scoring, threshold accuracy and calibration.
- **Portfolio and Risk:** risk-limited paper allocation, local sample holdings, performance, Sharpe ratio, drawdown, sector and position limits, overnight stress and automatic de-risking.
- The original `/research`, `/debate`, `/detector` and `/history` routes remain available. The original browser-local portfolio simulator remains available alongside the independent research-engine portfolio.

## Checks

```powershell
python backend\test_desk.py
npm.cmd run typecheck
npm.cmd run build
```

The deterministic backend tests do not call an LLM or rewrite the supplied market dataset.
