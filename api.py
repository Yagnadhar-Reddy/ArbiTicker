"""
FastAPI server for The Rational Decision Engine.
Exposes /api/analyze?ticker=SYMBOL, profiles, watchlist, and portfolio endpoints.
Run: uvicorn api:app --reload --host 0.0.0.0 --port 8000
"""
import json
import uuid
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from agents import run_portfolio_intelligence_agent
from config import DEEPSEEK_API_KEY, GROQ_API_KEY, LLM_PROVIDER
from orchestrator import compute_rule_based_verdict, run_relay
from portfolio.allocation_optimizer import optimize_allocation
from portfolio.backtester import (
    backtest_equal_weight,
    backtest_risk_adjusted,
    backtest_score_weighted,
)
from portfolio.portfolio_analyzer import analyze_portfolio
from portfolio.portfolio_model import Holding, PortfolioConfig
from portfolio.stress_testing import run_all_stress_tests
from profiles import (
    create_profile as create_profile_store,
    delete_profile as delete_profile_store,
    get_profile as get_profile_store,
    list_profiles as list_profiles_store,
    update_profile_tickers,
)
from quant_tool import fetch_market_data, search_stocks, validate_ticker

app = FastAPI(title="Rational Decision Engine API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:5174",
        "http://127.0.0.1:5174",
        "http://localhost:5175",
        "http://127.0.0.1:5175",
        "http://localhost:5176",
        "http://127.0.0.1:5176",
    ],
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["*"],
)


# --- Request bodies ---
class CreateProfileBody(BaseModel):
    name: str


class UpdateTickersBody(BaseModel):
    add_tickers: list[str] | None = None
    remove_tickers: list[str] | None = None


@app.get("/api/analyze")
def analyze(ticker: str, thesis: str = ""):
    """Run the relay for the given ticker. Only tickers that exist in yfinance can be analyzed."""
    ticker = (ticker or "").strip().upper()
    if not ticker:
        raise HTTPException(status_code=400, detail="ticker is required")
    try:
        ctx = run_relay(ticker, thesis)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
    return {
        "ticker": ctx.ticker,
        "bear_output": ctx.bear_output,
        "bull_output": ctx.bull_output,
        "technical_output": ctx.technical_output,
        "news_output": ctx.news_output,
        "quant_data": ctx.quant_data,
        "verdict": ctx.verdict,
        "overall_score": ctx.overall_score,
    }


# --- Profiles ---
@app.get("/api/profiles")
def list_profiles():
    """List all profiles (id, name, tickers)."""
    return list_profiles_store()


@app.post("/api/profiles")
def create_profile(body: CreateProfileBody):
    """Create a new profile with empty watchlist."""
    return create_profile_store(body.name or "Unnamed profile")


@app.get("/api/profiles/{profile_id}")
def get_profile(profile_id: str):
    """Get a single profile by id."""
    p = get_profile_store(profile_id)
    if not p:
        raise HTTPException(status_code=404, detail="Profile not found")
    return p


@app.patch("/api/profiles/{profile_id}")
def patch_profile(profile_id: str, body: UpdateTickersBody):
    """Add or remove tickers from a profile's watchlist. Only tickers that exist in yfinance can be added."""
    add_tickers = body.add_tickers or []
    invalid = []
    for t in add_tickers:
        ticker = (t or "").strip().upper()
        if not ticker:
            continue
        ok, err = validate_ticker(ticker)
        if not ok:
            invalid.append(f"{ticker}: {err}")
    if invalid:
        raise HTTPException(
            status_code=400,
            detail="Cannot add tickers not found in yfinance: " + "; ".join(invalid[:5])
            + (" …" if len(invalid) > 5 else ""),
        )
    p = update_profile_tickers(
        profile_id,
        add_tickers=body.add_tickers,
        remove_tickers=body.remove_tickers,
    )
    if not p:
        raise HTTPException(status_code=404, detail="Profile not found")
    return p


@app.delete("/api/profiles/{profile_id}")
def delete_profile(profile_id: str):
    """Delete a profile."""
    if not delete_profile_store(profile_id):
        raise HTTPException(status_code=404, detail="Profile not found")
    return {"ok": True}


@app.post("/api/profiles/{profile_id}/check-watchlist")
def check_watchlist(profile_id: str):
    """
    Run the AI analysis (Bear/Bull/Quant/Judge) for each ticker in the profile's watchlist.
    Returns per-ticker results and highlights which tickers have a BUY verdict (good time to invest).
    """
    p = get_profile_store(profile_id)
    if not p:
        raise HTTPException(status_code=404, detail="Profile not found")
    tickers = [t for t in (p.get("tickers") or []) if (t or "").strip()]
    if not tickers:
        return {
            "profile_id": profile_id,
            "profile_name": p.get("name", ""),
            "results": [],
            "good_to_invest": [],
        }
    results = []
    good_to_invest = []
    for ticker in tickers:
        ticker = ticker.strip().upper()
        try:
            ctx = run_relay(ticker, "")
            verdict = ctx.verdict.get("verdict", "HOLD")
            results.append({
                "ticker": ctx.ticker,
                "verdict": verdict,
                "confidence_score": ctx.verdict.get("confidence_score", 0),
                "justification": ctx.verdict.get("justification", []),
                "quant_data": ctx.quant_data,
            })
            if verdict == "BUY":
                good_to_invest.append(ctx.ticker)
        except ValueError as e:
            results.append({
                "ticker": ticker,
                "verdict": "HOLD",
                "confidence_score": 0,
                "justification": [str(e)],
                "quant_data": {},
            })
        except Exception as e:
            results.append({
                "ticker": ticker,
                "verdict": "HOLD",
                "confidence_score": 0,
                "justification": [f"Analysis failed: {e!s}"],
                "quant_data": {},
            })
    return {
        "profile_id": profile_id,
        "profile_name": p.get("name", ""),
        "results": results,
        "good_to_invest": good_to_invest,
    }


@app.get("/api/search")
def search(q: str):
    """Search for stock tickers and names."""
    if not q:
        return []
    return search_stocks(q)


@app.get("/api/check-keys")
def check_keys():
    """Check if API keys are configured."""
    return {
        "groq": bool(GROQ_API_KEY),
        "deepseek": bool(DEEPSEEK_API_KEY),
        "active_provider": LLM_PROVIDER,
    }


@app.get("/health")
def health():
    return {"status": "ok"}


# ══════════════════════════════════════════════════════════════════════════════
# ─── Portfolio Intelligence Engine ────────────────────────────────────────────
# ══════════════════════════════════════════════════════════════════════════════

# ── Portfolio JSON Store ──────────────────────────────────────────────────────

_PORTFOLIO_STORE = Path(__file__).resolve().parent / "data" / "portfolios.json"


def _ensure_portfolio_store() -> None:
    _PORTFOLIO_STORE.parent.mkdir(parents=True, exist_ok=True)
    if not _PORTFOLIO_STORE.exists():
        _PORTFOLIO_STORE.write_text("[]", encoding="utf-8")


def _load_portfolios() -> list[dict]:
    _ensure_portfolio_store()
    raw = _PORTFOLIO_STORE.read_text(encoding="utf-8")
    try:
        return json.loads(raw)
    except json.JSONDecodeError:
        return []


def _save_portfolios(portfolios: list[dict]) -> None:
    _ensure_portfolio_store()
    _PORTFOLIO_STORE.write_text(json.dumps(portfolios, indent=2), encoding="utf-8")


def _find_portfolio(portfolio_id: str) -> dict | None:
    for p in _load_portfolios():
        if p.get("id") == portfolio_id:
            return p
    return None


# ── Request Bodies ────────────────────────────────────────────────────────────

class CreatePortfolioBody(BaseModel):
    name: str = "My Portfolio"
    holdings: list[dict] | None = None
    cash_balance: float = 0
    risk_tolerance: str = "moderate"
    time_horizon: str = "medium"


class UpdatePortfolioBody(BaseModel):
    add_holdings: list[dict] | None = None
    remove_tickers: list[str] | None = None
    cash_balance: float | None = None


# ── Portfolio CRUD ────────────────────────────────────────────────────────────

@app.post("/api/portfolio")
def create_portfolio_endpoint(body: CreatePortfolioBody):
    """Create a new portfolio with holdings."""
    portfolios = _load_portfolios()
    portfolio = {
        "id": str(uuid.uuid4()),
        "name": body.name or "My Portfolio",
        "holdings": body.holdings or [],
        "cash_balance": body.cash_balance,
        "risk_tolerance": body.risk_tolerance,
        "time_horizon": body.time_horizon,
    }
    portfolios.append(portfolio)
    _save_portfolios(portfolios)
    return portfolio


@app.get("/api/portfolio")
def list_portfolios_endpoint():
    """List all portfolios."""
    return _load_portfolios()


@app.get("/api/portfolio/{portfolio_id}")
def get_portfolio_endpoint(portfolio_id: str):
    """Get a single portfolio by ID."""
    p = _find_portfolio(portfolio_id)
    if not p:
        raise HTTPException(status_code=404, detail="Portfolio not found")
    return p


@app.patch("/api/portfolio/{portfolio_id}")
def update_portfolio(portfolio_id: str, body: UpdatePortfolioBody):
    """Update portfolio holdings and/or cash balance."""
    portfolios = _load_portfolios()
    for p in portfolios:
        if p.get("id") != portfolio_id:
            continue
        holdings = list(p.get("holdings", []))

        if body.add_holdings:
            for h in body.add_holdings:
                ticker = (h.get("ticker", "") or "").strip().upper()
                if not ticker:
                    continue
                found = False
                for existing in holdings:
                    if existing.get("ticker", "").upper() == ticker:
                        existing["quantity"] = h.get("quantity", existing.get("quantity", 0))
                        existing["avg_price"] = h.get("avg_price", existing.get("avg_price", 0))
                        found = True
                        break
                if not found:
                    holdings.append({
                        "ticker": ticker,
                        "quantity": h.get("quantity", 0),
                        "avg_price": h.get("avg_price", 0),
                    })

        if body.remove_tickers:
            remove_set = {t.strip().upper() for t in body.remove_tickers}
            holdings = [h for h in holdings if h.get("ticker", "").upper() not in remove_set]

        p["holdings"] = holdings
        if body.cash_balance is not None:
            p["cash_balance"] = body.cash_balance

        _save_portfolios(portfolios)
        return p

    raise HTTPException(status_code=404, detail="Portfolio not found")


@app.delete("/api/portfolio/{portfolio_id}")
def delete_portfolio_endpoint(portfolio_id: str):
    """Delete a portfolio."""
    portfolios = _load_portfolios()
    for i, p in enumerate(portfolios):
        if p.get("id") == portfolio_id:
            portfolios.pop(i)
            _save_portfolios(portfolios)
            return {"ok": True}
    raise HTTPException(status_code=404, detail="Portfolio not found")


# ── Portfolio Analysis ────────────────────────────────────────────────────────

@app.post("/api/portfolio/{portfolio_id}/analyze")
def analyze_portfolio_endpoint(portfolio_id: str):
    """Run full portfolio analysis: metrics, risk, score, LLM intelligence."""
    p = _find_portfolio(portfolio_id)
    if not p:
        raise HTTPException(status_code=404, detail="Portfolio not found")

    holdings = [
        Holding(ticker=h.get("ticker", ""), quantity=h.get("quantity", 0), avg_price=h.get("avg_price", 0))
        for h in p.get("holdings", [])
    ]
    if not holdings:
        raise HTTPException(status_code=400, detail="Portfolio has no holdings")

    config = PortfolioConfig(
        name=p.get("name", "Portfolio"), holdings=holdings,
        cash_balance=p.get("cash_balance", 0), risk_tolerance=p.get("risk_tolerance", "moderate"),
        time_horizon=p.get("time_horizon", "medium"),
    )

    try:
        result = analyze_portfolio(config)
        summary_data = {
            "portfolio_name": result.portfolio_name,
            "total_value": result.total_value, "total_return_pct": result.total_return_pct,
            "portfolio_score": result.portfolio_score.model_dump(),
            "risk_metrics": {
                "volatility": result.risk_metrics.portfolio_volatility,
                "beta": result.risk_metrics.portfolio_beta,
                "sharpe": result.risk_metrics.sharpe_ratio,
                "max_drawdown": result.risk_metrics.max_drawdown_pct,
                "hhi": result.risk_metrics.concentration_hhi,
            },
            "sector_exposure": [s.model_dump() for s in result.sector_exposure],
            "holdings": [
                {"ticker": h.ticker, "weight_pct": h.weight_pct, "pnl_pct": h.pnl_pct, "stock_score": h.stock_score, "sector": h.sector}
                for h in result.holdings_analysis
            ],
        }
        try:
            result.intelligence_summary = run_portfolio_intelligence_agent(summary_data)
        except Exception:
            result.intelligence_summary = "Intelligence summary unavailable."
        return result.model_dump()
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Analysis failed: {e}")


@app.post("/api/portfolio/{portfolio_id}/stress-test")
def stress_test_portfolio(portfolio_id: str):
    """Run all three stress test scenarios."""
    p = _find_portfolio(portfolio_id)
    if not p:
        raise HTTPException(status_code=404, detail="Portfolio not found")
    holdings = [
        Holding(ticker=h.get("ticker", ""), quantity=h.get("quantity", 0), avg_price=h.get("avg_price", 0))
        for h in p.get("holdings", [])
    ]
    if not holdings:
        raise HTTPException(status_code=400, detail="Portfolio has no holdings")
    config = PortfolioConfig(name=p.get("name", "Portfolio"), holdings=holdings, cash_balance=p.get("cash_balance", 0))
    try:
        result = analyze_portfolio(config)
        scenarios = run_all_stress_tests(result.holdings_analysis, result.total_value)
        return [s.model_dump() for s in scenarios]
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Stress test failed: {e}")


@app.post("/api/portfolio/{portfolio_id}/optimize")
def optimize_portfolio(portfolio_id: str):
    """Run mean-variance optimization and return rebalancing suggestions."""
    p = _find_portfolio(portfolio_id)
    if not p:
        raise HTTPException(status_code=404, detail="Portfolio not found")
    holdings = [
        Holding(ticker=h.get("ticker", ""), quantity=h.get("quantity", 0), avg_price=h.get("avg_price", 0))
        for h in p.get("holdings", [])
    ]
    if len(holdings) < 2:
        raise HTTPException(status_code=400, detail="Need at least 2 holdings to optimize")
    config = PortfolioConfig(
        name=p.get("name", "Portfolio"), holdings=holdings,
        cash_balance=p.get("cash_balance", 0), risk_tolerance=p.get("risk_tolerance", "moderate"),
    )
    try:
        result = analyze_portfolio(config)
        tickers = [h.ticker for h in result.holdings_analysis]
        weights = [h.weight_pct / 100 for h in result.holdings_analysis]
        actions = optimize_allocation(tickers, weights, risk_tolerance=config.risk_tolerance)
        return [a.model_dump() for a in actions]
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Optimization failed: {e}")


@app.post("/api/portfolio/{portfolio_id}/backtest")
def backtest_portfolio(portfolio_id: str):
    """Run backtests for equal-weight, score-weighted, and risk-adjusted strategies."""
    p = _find_portfolio(portfolio_id)
    if not p:
        raise HTTPException(status_code=404, detail="Portfolio not found")
    tickers = [(h.get("ticker", "") or "").strip().upper() for h in p.get("holdings", []) if (h.get("ticker", "") or "").strip()]
    if not tickers:
        raise HTTPException(status_code=400, detail="Portfolio has no holdings")
    try:
        scores = []
        for t in tickers:
            try:
                q = fetch_market_data(t)
                v = compute_rule_based_verdict(q)
                scores.append(float(v.get("confidence_score", 50)))
            except Exception:
                scores.append(50.0)
        results = [
            backtest_equal_weight(tickers).model_dump(),
            backtest_score_weighted(tickers, scores).model_dump(),
            backtest_risk_adjusted(tickers).model_dump(),
        ]
        return results
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Backtest failed: {e}")
