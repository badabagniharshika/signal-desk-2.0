"""Signal Desk API for the deterministic synthetic-market research demo."""
from __future__ import annotations

import os
import json
import subprocess
import sys
import tempfile
import time
import uuid
from pathlib import Path
from typing import Literal

sys.path.insert(0, str(Path(__file__).parent))
import agents
import portfolio as pf
from data_layer import load_market
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, Response
from pydantic import BaseModel, Field, field_validator
from guardrails import assess_source

MARKET = load_market()
app = FastAPI(title="Signal Desk Research API", version="1.0.0")

default_origins = {"http://localhost:5173", "http://127.0.0.1:5173"}
configured_origins = {
    origin.strip().rstrip("/")
    for origin in os.getenv("SIGNAL_DESK_CORS_ORIGINS", "").split(",")
    if origin.strip()
}
app.add_middleware(
    CORSMiddleware,
    allow_origins=sorted(default_origins | configured_origins),
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)


@app.middleware("http")
async def security_headers(request, call_next):
    """Baseline security headers on every response."""
    resp = await call_next(request)
    resp.headers["X-Content-Type-Options"] = "nosniff"
    resp.headers["X-Frame-Options"] = "DENY"
    resp.headers["Referrer-Policy"] = "no-referrer"
    resp.headers["Permissions-Policy"] = "geolocation=(), camera=(), microphone=()"
    resp.headers["Content-Security-Policy"] = (
        "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; "
        "media-src 'self' blob:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'"
    )
    return resp


_cache: dict = {"analyses": {}, "fingerprints": {}, "feed": list(MARKET["news"])}


def feed_fingerprint(code: str) -> str:
    accepted, _ = agents.screen_feed(_cache["feed"])
    return "|".join(sorted(
        item["doc_id"] for item in accepted if item.get("code") in (None, code)
    ))


def analyses_for(codes: list[str]) -> list[dict]:
    """Run agents per company, refreshing only analyses affected by accepted feed."""
    market = dict(MARKET)
    market["news"] = list(_cache["feed"])
    out = []
    for code in codes:
        fingerprint = feed_fingerprint(code)
        if (_cache["fingerprints"].get(code) != fingerprint
                or code not in _cache["analyses"]):
            _cache["analyses"][code] = agents.run_agents_for(code, market)
            _cache["fingerprints"][code] = fingerprint
        out.append(_cache["analyses"][code])
    return out


class FeedItem(BaseModel):
    code: str = Field(pattern=r"^A(?:0[1-9]|1[0-2])$")
    text: str = Field(min_length=1, max_length=2000)
    source: Literal["User submission"] = "User submission"

    @field_validator("text")
    @classmethod
    def trim_text(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("feed text cannot be blank")
        return value


class ExplainReq(BaseModel):
    code: str = Field(pattern=r"^A(?:0[1-9]|1[0-2])$")
    lang: Literal["en", "hi"] = "en"


# In-process demo limiter: 30 feed submissions per minute.
_rate_window: list[float] = []
_RATE_LIMIT = 30


def _rate_limit_ok() -> bool:
    now = time.time()
    while _rate_window and now - _rate_window[0] > 60:
        _rate_window.pop(0)
    if len(_rate_window) >= _RATE_LIMIT:
        return False
    _rate_window.append(now)
    return True


@app.get("/")
def index():
    return {
        "service": "Signal Desk Research API",
        "docs": "/docs",
        "frontend": "Run the React app with npm run dev.",
    }


@app.get("/api/health")
def health():
    return {
        "ok": True,
        "ts": time.time(),
        "runtime": agents.RUNTIME,
        "data_mode": "synthetic demonstration dataset",
    }


@app.get("/api/runtime")
def runtime_info():
    return {
        "runtime": agents.RUNTIME,
        "note": (
            "local z-ai runtime detected"
            if agents.RUNTIME == "host"
            else "deterministic offline runtime; no model API key or external market feed is used"
        ),
    }


@app.get("/api/market")
def market_info():
    accepted, quarantined = agents.screen_feed(_cache["feed"])
    accepted_feed = [
        {
            **{key: value for key, value in item.items() if not key.startswith("_")},
            "status": "accepted",
            "trust_score": item["_trust"],
            "trust_signals": item["_signals"],
        }
        for item in accepted
    ]
    rejected_feed = []
    quarantined_feed = []
    for item in quarantined:
        trust = assess_source(item)
        screening_reason = item["_reason"]
        record = {
            "doc_id": item["doc_id"],
            "code": item.get("code"),
            "kind": item.get("kind"),
            "week": item.get("week"),
            "source": item.get("source"),
            "sentiment": item.get("sentiment"),
            "text": item["text"],
            "status": "quarantined" if screening_reason.startswith("prompt-injection") else "rejected",
            "reason": screening_reason,
            "trust_score": trust["score"],
            "trust_signals": trust["signals"],
        }
        (quarantined_feed if record["status"] == "quarantined" else rejected_feed).append(record)
    return {
        "companies": MARKET["companies"],
        "filings": MARKET["filings"],
        "prices": MARKET["prices"],
        "accepted_feed": accepted_feed,
        "rejected_feed": rejected_feed,
        "quarantined": quarantined_feed,
        "macro": MARKET["macro"],
        "meta": MARKET["meta"],
        "dataset": {
            "type": "synthetic",
            "label": "Synthetic demonstration data · Not live market information",
            "as_of_week": MARKET["meta"]["T"],
            "weeks": MARKET["meta"]["weeks"],
        },
    }


@app.post("/api/run")
def run_desk():
    started_at = time.time()
    codes = [company["code"] for company in MARKET["companies"]]
    analyses = analyses_for(codes)
    portfolio = pf.build_portfolio(analyses, MARKET["companies"], MARKET["prices"])
    portfolio_values = pf.portfolio_series(portfolio["weights"], MARKET["prices"], 12)
    performance = [
        {"week": MARKET["meta"]["T"] - len(portfolio_values), "value": 100.0},
        *[
            {"week": MARKET["meta"]["T"] - len(portfolio_values) + index + 1, "value": value}
            for index, value in enumerate(portfolio_values)
        ],
    ]
    risk = pf.risk_stats(portfolio_values)
    stress = pf.stress_test(portfolio["weights"], MARKET["prices"])
    ledger = pf.record_forecasts(analyses)
    return {
        "analyses": analyses,
        "portfolio": portfolio,
        "risk": risk,
        "stress": stress,
        "performance": performance,
        "ledger": ledger,
        "elapsed_s": round(time.time() - started_at, 2),
        "data_mode": "synthetic historical replay",
    }


@app.get("/api/analyses")
def get_analyses():
    analyses = list(_cache["analyses"].values())
    return {
        "analyses": analyses or None,
        "note": "POST /api/run to populate" if not analyses else "",
    }


@app.get("/api/portfolio")
def get_portfolio():
    analyses = list(_cache["analyses"].values())
    if not analyses:
        return {"note": "Run AI research to generate the paper portfolio."}
    portfolio = pf.build_portfolio(analyses, MARKET["companies"], MARKET["prices"])
    series = pf.portfolio_series(portfolio["weights"], MARKET["prices"], 12)
    performance = [
        {"week": MARKET["meta"]["T"] - len(series), "value": 100.0},
        *[
            {"week": MARKET["meta"]["T"] - len(series) + index + 1, "value": value}
            for index, value in enumerate(series)
        ],
    ]
    return {
        "portfolio": portfolio,
        "risk": pf.risk_stats(series),
        "stress": pf.stress_test(portfolio["weights"], MARKET["prices"]),
        "performance": performance,
        "data_mode": "synthetic historical replay",
    }


@app.post("/api/feed")
def add_feed(item: FeedItem):
    """Submit untrusted feed text for screening; never trust a client-supplied source."""
    if not _rate_limit_ok():
        return JSONResponse(
            {"error": "Rate limit reached: maximum 30 feed submissions per minute."},
            status_code=429,
        )
    entry = {
        "doc_id": f"USER-{uuid.uuid4().hex[:12].upper()}",
        "code": item.code,
        "kind": "social",
        "week": MARKET["meta"]["T"],
        "sentiment": 0.5,
        "source": "User submission",
        "text": f"Company {item.code}: {item.text}",
    }
    _cache["feed"].append(entry)
    accepted, quarantined = agents.screen_feed([entry])
    trust = assess_source(entry)
    is_accepted = bool(accepted)
    reason = quarantined[0]["_reason"] if quarantined else "Source passed screening."
    verdict = (
        "accepted" if is_accepted
        else "quarantined" if reason.startswith("prompt-injection")
        else "rejected"
    )
    analysis = analyses_for([item.code])[0] if is_accepted else None
    return {
        "added": entry,
        "accepted": is_accepted,
        "screen": {
            "verdict": verdict,
            "reason": reason,
            "trust_score": trust["score"],
            "trust_signals": trust["signals"],
        },
        "reanalysis": analysis,
    }


@app.get("/api/eval")
def evaluate():
    ledger = json.loads(pf.LEDGER.read_text()) if pf.LEDGER.exists() else {"forecasts": []}
    if not ledger.get("forecasts"):
        return {"note": "No forecasts committed yet — run AI research first."}
    outcomes = pf.realised_outcomes(MARKET["prices"])
    return pf.score_forecasts(ledger, outcomes)


def _explanation(req: ExplainReq) -> dict | JSONResponse:
    analysis = _cache["analyses"].get(req.code)
    if not analysis:
        return JSONResponse(
            {"error": "Run AI research before requesting an explanation."},
            status_code=404,
        )
    probability = analysis["forecast"]["p"]
    return_8w = analysis["quant"]["ret_8w"] * 100
    volatility = analysis["quant"]["vol_8w"] * 100
    sentiment = analysis["news"]["sentiment"] * 100
    fact = next(iter(analysis["judge"].get("key_facts", [])), None)
    citation = (
        f"“{fact['quote']}” [{fact['doc_id']}]" if fact
        else "No supporting excerpt passed the citation check."
    )
    if req.lang == "hi":
        text = (
            f"{req.code} के लिए डेस्क ने अगले चार सप्ताह में कृत्रिम बराबर-वज़न सूचकांक से "
            f"बेहतर प्रदर्शन की {probability * 100:.0f}% ऐतिहासिक-पुनरावलोकन संभावना दी है। "
            f"इस निष्कर्ष में आठ नमूना सप्ताह का {return_8w:.1f}% रिटर्न, "
            f"{volatility:.2f}% अस्थिरता, {sentiment:.0f}% स्क्रीन किए गए समाचार संकेत "
            f"और बुल-बेयर साक्ष्य को तौला गया। सत्यापित स्रोत का एक अंश: {citation}। "
            "सीमित डेटा और अस्थिरता के कारण नतीजा अनिश्चित है; यह गारंटी नहीं है। "
            "डेटा कृत्रिम है और यह जानकारी केवल शिक्षा के लिए है, निवेश सलाह नहीं।"
        )
    else:
        text = (
            f"For {req.code}, the desk assigned a {probability * 100:.0f}% historical-replay "
            "probability of beating the synthetic equal-weight index over four weeks. "
            f"It weighed an eight-week sample return of {return_8w:.1f}%, "
            f"{volatility:.2f}% volatility, {sentiment:.0f}% screened-news sentiment, "
            "and the independently cited bull and bear evidence. A verified source excerpt: "
            f"{citation}. The limited synthetic sample and volatility mean the result is "
            "uncertain, not a guarantee or live prediction. This is educational information, "
            "not investment advice."
        )
    return {
        "code": req.code,
        "lang": req.lang,
        "text": text,
        "mode": "deterministic evidence-based explanation",
    }


@app.post("/api/explain")
def explain(req: ExplainReq):
    return _explanation(req)


@app.post("/api/voice")
def voice(req: ExplainReq):
    """Return speech audio when the optional local z-ai TTS runtime is available."""
    if agents.RUNTIME != "host":
        return JSONResponse(
            {
                "error": (
                    "Server voice output is unavailable: the optional local z-ai TTS runtime "
                    "is not installed. Browser speech playback may still be available."
                )
            },
            status_code=501,
        )
    explanation = _explanation(req)
    if isinstance(explanation, JSONResponse):
        return explanation
    text = str(explanation["text"])[:1000]
    try:
        with tempfile.TemporaryDirectory(prefix="signaldesk-voice-") as directory:
            output = Path(directory) / "explanation.wav"
            result = subprocess.run(
                ["z-ai", "tts", "--input", text, "--output", str(output)],
                capture_output=True,
                timeout=120,
                check=False,
            )
            if result.returncode != 0:
                detail = result.stderr.decode(errors="replace")[:500]
                return JSONResponse(
                    {"error": f"Voice generation failed: {detail or 'TTS runtime error'}"},
                    status_code=500,
                )
            if not output.is_file():
                return JSONResponse(
                    {"error": "Voice generation completed without producing an audio file."},
                    status_code=500,
                )
            audio = output.read_bytes()
    except subprocess.TimeoutExpired:
        return JSONResponse({"error": "Voice generation timed out."}, status_code=504)
    except OSError as exc:
        return JSONResponse({"error": f"Voice generation failed: {exc}"}, status_code=500)
    return Response(content=audio, media_type="audio/wav")


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="127.0.0.1", port=8000)
