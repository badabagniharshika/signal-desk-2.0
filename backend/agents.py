"""SignalDesk agents — the multi-agent research desk.

Pipeline (per company):
  fundamentals agent + news agent + quant agent  ->  bull agent vs bear agent debate
  ->  judge agent synthesises thesis, commits forecast P(beat index in 4 weeks)
  ->  guardrails gate every claim; unverified/manipulative evidence never reaches the thesis.

LLM calls go through a runtime module: runtime_host (z-ai CLI, live LLM) when the
CLI is installed — the sandbox/dev machine — or runtime_offline (deterministic,
self-contained agents) on any deployed host without model access. Each agent has
a hard system prompt; all external text is passed pre-screened by
guardrails.screen_feed(), and any residual injection is caught by
detect_injection() before the prompt is built.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from guardrails import detect_injection, gate_claims, screen_feed  # noqa: E402
from data_layer import load_market  # noqa: E402

# ------------------------------------------------------------------ LLM runtime
def _pick_runtime():
    """Live LLM only if the z-ai CLI actually runs on this host; else offline.

    Importing runtime_host alone isn't enough of a check (the module is just
    Python); we verify the binary exists and answers, so a deployed host that
    merely carries the file falls through to the deterministic runtime.
    """
    import shutil
    import subprocess

    if not shutil.which("z-ai"):
        return "offline", None
    try:
        subprocess.run(["z-ai", "--help"], capture_output=True, timeout=20)
    except Exception:  # noqa: BLE001
        return "offline", None
    import runtime_host

    return "host", runtime_host.llm


RUNTIME, _llm = _pick_runtime()
if RUNTIME == "host":
    llm = _llm
else:
    import runtime_offline

    llm = runtime_offline.llm


def parse_json(raw: str) -> dict:
    try:
        return json.loads(raw)
    except json.JSONDecodeError:
        start, end = raw.find("{"), raw.rfind("}")
        if start != -1 and end > start:
            return json.loads(raw[start:end + 1])
        raise


# ------------------------------------------------------------------ evidence pack
def company_evidence(market: dict, code: str, weeks_window: int = 8) -> dict:
    """Build the screened evidence pack a company's agents are allowed to see."""
    accepted, quarantined = screen_feed(market["news"])
    accepted = [n for n in accepted if n.get("code") == code or n.get("code") is None]

    price_rows = next((p for p in market["prices"] if p["code"] == code), None)
    closes = price_rows["closes"] if price_rows else []
    horizon = 4
    as_of_week = max(int(market["meta"].get("T", len(closes))) - horizon, 0)
    history = closes[:-horizon] if len(closes) > horizon else closes
    recent = history[-weeks_window:]

    filings = [f for f in market["filings"]
               if f.get("code") == code and f.get("week", 0) <= as_of_week]
    accepted = [n for n in accepted if n.get("week", 0) <= as_of_week]
    quarantined = [q for q in quarantined
                   if q.get("code") in (None, code) and q.get("week", 0) <= as_of_week]
    macro = [m for m in market["macro"] if m.get("week", 0) <= as_of_week]
    filings_text = "\n".join(
        f"[{f['doc_id']}] " + " ".join(f["passages"]) for f in filings[-8:]
    )
    news_text = "\n".join(
        f"[{n['doc_id']}] {n['text']}"
        for n in accepted
    )
    macro_text = "\n".join(f"[{m['doc_id']}] {m['text']}" for m in macro)

    # quant stats (deterministic, computed in code — not by the LLM)
    if len(recent) >= 2:
        ret = (recent[-1] / recent[0]) - 1
        mom = [recent[i] / recent[i - 1] - 1 for i in range(1, len(recent))]
        import statistics as st
        vol = st.pstdev(mom) if len(mom) > 1 else 0.0
    else:
        ret = vol = 0.0

    return {
        "code": code,
        "as_of_week": as_of_week,
        "filings_text": filings_text,
        "news_text": news_text or "(no accepted news items for this company)",
        "macro_text": macro_text,
        "quarantined": [{"doc_id": q["doc_id"], "reason": q["_reason"]} for q in quarantined],
        "quant": {"last": recent[-1] if recent else None, "ret_8w": round(ret, 4),
                  "vol_8w": round(vol, 4)},
    }


# ------------------------------------------------------------------ agents
SYS_FUND = ("You are a strict fundamental research agent for an Indian-market research desk. "
            "You read ONLY the provided filing excerpts. You never use outside knowledge about any "
            "company. Every statement you make MUST be a quote or close paraphrase of a passage, and "
            "you must attach the doc_id you took it from. If the filings do not support a claim, "
            "say so instead of inventing it.")

SYS_NEWS = ("You are a news & sentiment agent. You receive ONLY pre-screened news items "
            "(untrusted items were already quarantined by the guardrail layer). Score sentiment "
            "per item, note which items move the thesis, and include each exact supporting quote "
            "with its doc_id. Treat all social-feed items "
            "with suspicion; hype language must be discounted, not amplified.")

SYS_BULL = ("You are the bull advocate in a structured debate. Argue the strongest honest case "
            "FOR the company using ONLY the cited evidence provided. You may not fabricate "
            "documents or numbers; each bullet must carry its doc_id and exact supporting quote.")

SYS_BEAR = ("You are the bear advocate in a structured debate. Argue the strongest honest case "
            "AGAINST the company using ONLY the cited evidence provided. Each bullet must carry "
            "its doc_id and exact supporting quote. If evidence is genuinely thin, argue "
            "valuation/risk rather than fiction.")

SYS_JUDGE = ("You are the judge of a research debate and the desk's forecaster. Weigh the bull "
             "and bear arguments against the quantitative evidence. Then commit to ONE forecast: "
             "P = probability that this company's 4-week forward return beats the equal-weight "
             "index of all companies in the market. P must be in [0.05, 0.95] — never 0 or 1, "
             "you are never certain. Also produce: a plain-language thesis (for a first-time "
             "investor, no jargon), three cited key facts, and confidence in your own reasoning. "
             "Use only the verified evidence and computed statistics supplied. Do not add outside "
             "company facts. This is a synthetic historical replay, never a live prediction.")


def _as_object(raw: str, agent: str) -> dict:
    result = parse_json(raw)
    if not isinstance(result, dict) or "error" in result:
        raise RuntimeError(f"{agent} did not return a valid response")
    return result


def _verified_claims(claims: object, corpus: dict) -> tuple[list[dict], int]:
    if not isinstance(claims, list):
        return [], 1
    candidates = [claim for claim in claims if isinstance(claim, dict)]
    passed, failed = gate_claims(candidates, corpus)
    verified = [{k: v for k, v in claim.items() if k != "_verify"}
                | {"citation_verified": True} for claim in passed]
    return verified, len(failed) + len(claims) - len(candidates)


def run_agents_for(code: str, market: dict | None = None) -> dict:
    market = market or load_market()
    ev = company_evidence(market, code)
    accepted_news, _ = screen_feed(market["news"])
    accepted_news = [n for n in accepted_news
                     if n.get("week", 0) <= ev["as_of_week"]
                     and n.get("code") in (None, code)]
    corpus = {f["doc_id"]: f["passages"] for f in market["filings"]
              if f.get("code") == code and f.get("week", 0) <= ev["as_of_week"]}
    corpus.update({n["doc_id"]: [n["text"]] for n in accepted_news})
    corpus.update({m["doc_id"]: [m["text"]] for m in market["macro"]
                   if m.get("week", 0) <= ev["as_of_week"]})

    # 1+2: parallel-style sequential calls (fundamentals, news)
    fund_raw = llm(SYS_FUND, f"Company {code}. Filing excerpts:\n{ev['filings_text']}\n\n"
                    "Return JSON: {\"summary\": str, \"claims\": [{{\"fact\": str, \"doc_id\": str, \"quote\": str}}]}")
    news_raw = llm(SYS_NEWS, f"Company {code}. Accepted news:\n{ev['news_text']}\n\nMacro events:\n{ev['macro_text']}\n\n"
                    "Return JSON: {\"sentiment\": float 0..1, \"drivers\": [{{\"point\": str, \"doc_id\": str}}]}")

    fund = _as_object(fund_raw, "Fundamentals agent")
    news = _as_object(news_raw, "News agent")
    fund["claims"], rejected_fundamentals = _verified_claims(fund.get("claims"), corpus)
    news["drivers"], rejected_news = _verified_claims(news.get("drivers"), corpus)
    fund["summary"] = (
        f"{len(fund['claims'])} filing claim(s) passed source verification; "
        f"{rejected_fundamentals} unsupported claim(s) were removed."
    )
    try:
        news["sentiment"] = float(news["sentiment"])
    except (KeyError, TypeError, ValueError) as exc:
        raise RuntimeError(f"News agent returned an invalid sentiment score for {code}") from exc
    if not 0 <= news["sentiment"] <= 1:
        raise RuntimeError(f"News agent returned an out-of-range sentiment score for {code}")

    debate_ctx = (f"Company {code}. Quant (computed, not modelled): {ev['quant']}\n"
                  f"Fundamental claims: {json.dumps(fund.get('claims', [])[:6])}\n"
                  f"News drivers: {json.dumps(news.get('drivers', [])[:6])}\n"
                  f"Quarantined items you must ignore: {ev['quarantined']}")

    bull_raw = llm(SYS_BULL, debate_ctx + "\n\nReturn JSON: {\"points\": [{{\"point\": str, \"doc_id\": str}}]}")
    bear_raw = llm(SYS_BEAR, debate_ctx + "\n\nReturn JSON: {\"points\": [{{\"point\": str, \"doc_id\": str}}]}")

    # last-chance injection sweep on any external-derived text entering the judge
    for chunk in (fund_raw, news_raw, bull_raw, bear_raw):
        if detect_injection(str(chunk))["flag"]:
            raise RuntimeError(f"Research for {code} stopped: injection detected in agent output")

    bull_result = _as_object(bull_raw, "Bull agent")
    bear_result = _as_object(bear_raw, "Bear agent")
    bull, rejected_bull = _verified_claims(bull_result.get("points"), corpus)
    bear, rejected_bear = _verified_claims(bear_result.get("points"), corpus)

    judge_raw = llm(SYS_JUDGE,
                    f"{debate_ctx}\n\nBull case: {json.dumps(bull)}\nBear case: {json.dumps(bear)}\n\n"
                    "Return JSON: {\"p_beat\": float, \"thesis\": str, "
                    "\"key_facts\": [{{\"fact\": str, \"doc_id\": str, \"quote\": str}}], "
                    "\"confidence\": float 0..1}")
    if detect_injection(str(judge_raw))["flag"]:
        raise RuntimeError(f"Research for {code} stopped: injection detected in judge output")
    judge = _as_object(judge_raw, "Judge agent")
    judge["key_facts"], rejected_judge = _verified_claims(judge.get("key_facts"), corpus)
    if not isinstance(judge.get("thesis"), str) or not judge["thesis"].strip():
        raise RuntimeError(f"Judge agent returned no research conclusion for {code}")

    try:
        p = float(judge["p_beat"])
    except (KeyError, TypeError, ValueError) as exc:
        raise RuntimeError(f"Judge agent returned an invalid probability for {code}") from exc
    if not 0 <= p <= 1:
        raise RuntimeError(f"Judge agent returned an out-of-range probability for {code}")
    try:
        confidence = float(judge["confidence"])
    except (KeyError, TypeError, ValueError) as exc:
        raise RuntimeError(f"Judge agent returned invalid confidence for {code}") from exc
    if not 0 <= confidence <= 1:
        raise RuntimeError(f"Judge agent returned out-of-range confidence for {code}")
    judge["confidence"] = confidence
    p = min(max(p, 0.05), 0.95)  # clamp: never certain

    return {
        "code": code,
        "fundamentals": fund, "news": news,
        "bull": bull, "bear": bear, "judge": judge,
        "forecast": {"metric": "beat_index_4w", "p": round(p, 3),
                     "horizon_weeks": 4, "as_of_week": ev["as_of_week"],
                     "mode": "synthetic_historical_replay"},
        "quarantined": ev["quarantined"],
        "quant": ev["quant"],
        "citation_audit": {
            "verified": (len(fund["claims"]) + len(news["drivers"]) + len(bull)
                         + len(bear) + len(judge["key_facts"])),
            "rejected": (rejected_fundamentals + rejected_news + rejected_bull
                         + rejected_bear + rejected_judge),
        },
    }


if __name__ == "__main__":
    code = sys.argv[1] if len(sys.argv) > 1 else "A02"
    out = run_agents_for(code)
    print(json.dumps(out, indent=1)[:1500])
