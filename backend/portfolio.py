"""SignalDesk portfolio & risk — the risk-managed paper portfolio.

Rules (guardrails the desk enforces on itself):
  - max 12% single-position weight
  - max 35% per sector
  - max 15% portfolio drawdown from peak -> de-risk automatically
  - paper trading only; every trade logged with the citation that motivated it

Also contains the forecast ledger + Brier score evaluator: forecasts are written
before outcomes are known, scored against realised returns when the seal opens
(or against the deterministic replay for the demo).
"""
from __future__ import annotations

import json
import math
import uuid
from datetime import datetime, timezone
from pathlib import Path

DATA = Path(__file__).parent / "market"

LIMITS = {"max_position": 0.12, "max_sector": 0.35, "max_drawdown": 0.15}


def equal_weight_index(prices: dict) -> list[float]:
    """Equal-weight index of all companies (normalised to 100 at start)."""
    series = [p["closes"] for p in prices]
    n = len(series[0])
    idx = []
    for w in range(n):
        rets = [series[c][w] / series[c][w - 1] for c in range(len(series)) if w > 0]
        avg_ret = sum(rets) / len(rets) if rets else 0.0
        idx.append(round((idx[-1] if idx else 100.0) * (1 + avg_ret), 4))
    return idx


def build_portfolio(
    analyses: list[dict],
    companies: list[dict],
    prices: list[dict] | None = None,
) -> dict:
    """From agent outputs, construct the paper portfolio under risk limits.

    Weighting: conviction = p_beat (bounded) scaled by confidence; then capped by
    position/sector limits; cash absorbs whatever is left.
    """
    by_sector = {c["code"]: c["sector"] for c in companies}

    # conviction score: how much p exceeds 0.5, scaled by judge confidence
    scores = {}
    for a in analyses:
        p = a["forecast"]["p"]
        conf = float(a["judge"].get("confidence", 0.5))
        scores[a["code"]] = max(p - 0.5, 0.0) * min(max(conf, 0.0), 1.0)

    total = sum(scores.values())
    weights = {code: (s / total if total > 0 else 0.0) for code, s in scores.items()}

    # cap positions at 12%
    for c in weights:
        weights[c] = min(weights[c], LIMITS["max_position"])

    # cap sectors at 35%
    sector_used: dict[str, float] = {}
    for code in sorted(weights, key=weights.get, reverse=True):
        sec = by_sector[code]
        room = LIMITS["max_sector"] - sector_used.get(sec, 0.0)
        weights[code] = round(min(weights[code], room), 4)
        sector_used[sec] = sector_used.get(sec, 0.0) + weights[code]

    # stress-budget cap: a -20% overnight shock on total equity must stay within
    # the 15% drawdown limit -> stressed exposure budget = 0.75 of equity.
    # 0.75 * 0.20 = 0.15 exactly; keep a small epsilon of safety.
    equity = sum(weights.values())
    if equity * 0.20 > LIMITS["max_drawdown"]:
        budget = (LIMITS["max_drawdown"] / 0.20) * 0.995
        factor = budget / equity if equity > 0 else 1.0
        weights = {c: round(w * factor, 4) for c, w in weights.items()}
        # rounding can leave us a hair over budget — trim the largest position
        while sum(weights.values()) * 0.20 > LIMITS["max_drawdown"]:
            top = max(weights, key=weights.get)
            weights[top] = round(weights[top] - 0.001, 4)
            if weights[top] <= 0:
                del weights[top]
                break

    de_risk = {
        "triggered": False,
        "max_drawdown_before": None,
        "max_drawdown_after": None,
        "equity_scale": 1.0,
    }
    if prices:
        sample_weeks = min(12, max(len(prices[0]["closes"]) - 1, 0))
        before = risk_stats(portfolio_series(weights, prices, sample_weeks))
        de_risk["max_drawdown_before"] = before["max_drawdown"]
        de_risk["max_drawdown_after"] = before["max_drawdown"]
        if before["max_drawdown"] > LIMITS["max_drawdown"]:
            low, high = 0.0, 1.0
            for _ in range(40):
                factor = (low + high) / 2
                scaled = {code: weight * factor for code, weight in weights.items()}
                after = risk_stats(portfolio_series(scaled, prices, sample_weeks))
                if after["max_drawdown"] <= LIMITS["max_drawdown"]:
                    low = factor
                else:
                    high = factor
            factor = low * 0.999
            weights = {
                code: round(weight * factor, 6)
                for code, weight in weights.items()
                if weight * factor >= 0.000001
            }
            after = risk_stats(portfolio_series(weights, prices, sample_weeks))
            de_risk = {
                "triggered": True,
                "max_drawdown_before": before["max_drawdown"],
                "max_drawdown_after": after["max_drawdown"],
                "equity_scale": round(factor, 4),
            }

    cash = round(max(1.0 - sum(weights.values()), 0.0), 6)
    analyses_map = {a["code"]: a for a in analyses}
    trades = [{
        "code": code, "weight": w,
        "basis": f"p_beat={analyses_map[code]['forecast']['p']}, "
                 f"confidence={analyses_map[code]['judge'].get('confidence')}"
    } for code, w in weights.items() if w > 0]
    return {"weights": weights, "cash": cash, "trades": trades,
            "limits": LIMITS, "de_risk": de_risk, "mode": "paper"}


def portfolio_series(weights: dict, prices: dict, n_weeks: int) -> list[float]:
    """Simulate the paper portfolio's value path over the last n_weeks (for Sharpe/drawdown)."""
    price_by_code = {item["code"]: item["closes"] for item in prices}
    code_returns = {
        code: [
            closes[w] / closes[w - 1] - 1
            for w in range(len(closes) - n_weeks, len(closes))
        ]
        for code, closes in price_by_code.items()
        if code in weights
    }
    port, val = [], 100.0
    for w in range(n_weeks):
        week_ret = sum(
            weight * code_returns[code][w]
            for code, weight in weights.items()
            if code in code_returns
        )
        val *= (1 + week_ret)
        port.append(round(val, 4))
    return port


def risk_stats(port: list[float]) -> dict:
    rets = [port[w] / port[w - 1] - 1 for w in range(1, len(port))]
    mean = sum(rets) / len(rets) if rets else 0.0
    sd = math.sqrt(sum((r - mean) ** 2 for r in rets) / len(rets)) if rets else 0.0
    sharpe = round(mean / sd * math.sqrt(52), 3) if sd > 0 else 0.0  # annualised (paper)
    peak, mdd = port[0] if port else 100.0, 0.0
    for v in port:
        peak = max(peak, v)
        mdd = max(mdd, (peak - v) / peak)
    return {"sharpe_paper": sharpe, "max_drawdown": round(mdd, 4),
            "final_value": port[-1] if port else None}


def stress_test(weights: dict, prices: dict) -> dict:
    """Shock scenario: all positions -20% in one week (circuit-breaker style stress)."""
    equity = sum(weights.values())
    shock_loss = equity * 0.20
    post = {c: max(w * 0.8, 0) for c, w in weights.items()}
    return {"scenario": "all positions -20% overnight",
            "portfolio_hit": round(shock_loss, 4),
            "survives_dd_limit": shock_loss <= LIMITS["max_drawdown"] + 1e-9,
            "weights_after": post, "cash_after": round(1 - sum(post.values()), 4)}


# ------------------------------------------------------------------ forecast ledger + Brier
LEDGER = DATA / "forecast_ledger.json"


def record_forecasts(analyses: list[dict]) -> dict:
    """Append a timestamped forecast run to the synthetic replay ledger."""
    ledger = json.loads(LEDGER.read_text()) if LEDGER.exists() else {"forecasts": []}
    existing = ledger.get("forecasts", [])
    as_of_week = analyses[0]["forecast"].get("as_of_week") if analyses else None
    same_snapshot = {
        forecast["code"]: forecast
        for forecast in existing
        if forecast.get("as_of_week") == as_of_week
        and forecast.get("mode") == "synthetic_historical_replay"
        and forecast.get("metric") == "beat_index_4w"
    }
    if analyses and all(item["code"] in same_snapshot for item in analyses):
        entries = [same_snapshot[item["code"]] for item in analyses]
        return {
            "run_id": entries[0].get("run_id"),
            "forecasts": entries,
            "reused": True,
        }

    run_id = uuid.uuid4().hex
    committed_at = datetime.now(timezone.utc).isoformat()
    entries = [{
        "code": item["code"],
        "metric": "beat_index_4w",
        "p": item["forecast"]["p"],
        "run_id": run_id,
        "committed_at": committed_at,
        "as_of_week": item["forecast"].get("as_of_week"),
        "mode": item["forecast"].get("mode", "synthetic_historical_replay"),
    } for item in analyses]
    ledger["forecasts"] = existing + entries
    LEDGER.parent.mkdir(parents=True, exist_ok=True)
    LEDGER.write_text(json.dumps(ledger, indent=1))
    return {"run_id": run_id, "forecasts": entries, "reused": False}


def brier_score(p: float, outcome: int) -> float:
    return (p - outcome) ** 2


def score_forecasts(ledger: dict, outcomes: dict[str, int]) -> dict:
    """Score synthetic replay forecasts; outcome is 1 when the company beat the index."""
    rows, total, correct = [], 0.0, 0
    buckets = [{"count": 0, "probability": 0.0, "observed": 0}
               for _ in range(5)]
    for f in ledger["forecasts"]:
        o = outcomes[f["code"]]
        b = brier_score(f["p"], o)
        total += b
        predicted = int(f["p"] >= 0.5)
        correct += int(predicted == o)
        bucket = buckets[min(int(f["p"] * 5), 4)]
        bucket["count"] += 1
        bucket["probability"] += f["p"]
        bucket["observed"] += o
        rows.append({
            "code": f["code"], "p": f["p"], "outcome": o,
            "brier": round(b, 4), "run_id": f.get("run_id"),
            "committed_at": f.get("committed_at"),
            "as_of_week": f.get("as_of_week"),
            "mode": f.get("mode", "synthetic_reference_ledger"),
        })
    n = len(rows) or 1
    calibration = [{
        "range": f"{index * 20}–{(index + 1) * 20}%",
        "count": bucket["count"],
        "mean_probability": round(bucket["probability"] / bucket["count"], 4),
        "observed_frequency": round(bucket["observed"] / bucket["count"], 4),
    } for index, bucket in enumerate(buckets) if bucket["count"]]
    return {
        "rows": rows,
        "mean_brier": round(total / n, 4),
        "accuracy": round(correct / n, 4),
        "calibration": calibration,
        "n": len(rows),
        "mode": "synthetic historical replay; not live predictive performance",
    }


def realised_outcomes(prices: dict, weeks: int = 4) -> dict[str, int]:
    """Ground truth from the (sealed) price tail — only for evaluation, never shown to agents."""
    idx_ret = None
    series = [p["closes"] for p in prices]
    n = len(series[0])
    idx_rets = []
    for w in range(n - weeks, n):
        rets = [s[w] / s[w - 1] - 1 for s in series]
        idx_rets.append(sum(rets) / len(rets))
    idx_ret = 1.0
    for r in idx_rets:
        idx_ret *= (1 + r)
    out = {}
    for p in prices:
        s = p["closes"]
        r = 1.0
        for w in range(n - weeks, n):
            r *= (s[w] / s[w - 1])
        out[p["code"]] = 1 if r > idx_ret else 0
    return out


if __name__ == "__main__":
    m = json.loads((DATA / "market.json").read_text())
    # deterministic demo analyses: use quant-only conviction (agents run separately)
    demo = []
    for c in m["companies"]:
        closes = next(p["closes"] for p in m["prices"] if p["code"] == c["code"])
        ret4 = closes[-1] / closes[-5] - 1
        p_beat = min(max(0.5 + ret4 * 2, 0.05), 0.95)
        demo.append({"code": c["code"], "forecast": {"p": round(p_beat, 3)},
                     "judge": {"confidence": 0.6}})
    pf = build_portfolio(demo, m["companies"])
    print("weights:", {k: v for k, v in pf["weights"].items() if v > 0})
    print("cash:", pf["cash"])
    port = portfolio_series(pf["weights"], m["prices"], 12)
    print("risk:", risk_stats(port))
    print("stress:", stress_test(pf["weights"], m["prices"])["portfolio_hit"],
          "survives:", stress_test(pf["weights"], m["prices"])["survives_dd_limit"])
    ledger = record_forecasts(demo)
    outcomes = realised_outcomes(m["prices"])
    sc = score_forecasts(ledger, outcomes)
    print("mean_brier:", sc["mean_brier"], "n:", sc["n"])
