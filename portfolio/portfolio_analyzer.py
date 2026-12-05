"""
Portfolio Analyzer — The core brain of the Portfolio Intelligence Engine.

Computes per-holding metrics, portfolio-level aggregation, and the composite
Portfolio Score (0–100) using a 4-component system:
  - Quality Score (40%): ROE, Debt/Equity, FCF, earnings stability
  - Diversification Score (20%): HHI, sector spread, correlation clustering
  - Risk Score (20%): Volatility, Beta, Max Drawdown
  - Momentum Score (20%): Weighted 6M/12M returns
"""
from __future__ import annotations

from typing import Any

from portfolio.portfolio_model import (
    Holding,
    HoldingAnalysis,
    PortfolioAnalysisResult,
    PortfolioConfig,
    PortfolioScoreBreakdown,
    RiskMetrics,
    SectorExposure,
)
from portfolio.risk_engine import (
    compute_concentration_hhi,
    compute_correlation_matrix,
    compute_covariance_matrix,
    compute_portfolio_annual_return,
    compute_portfolio_beta,
    compute_portfolio_max_drawdown,
    compute_portfolio_volatility,
    compute_sharpe_ratio,
    get_stock_fundamentals,
)
from quant_tool import fetch_market_data
from orchestrator import compute_rule_based_verdict


# ── Helpers ────────────────────────────────────────────────────────────────────

def _safe_float(val: Any) -> float:
    """Convert to float, returning 0.0 for N/A or invalid values."""
    if val is None or val == "N/A":
        return 0.0
    try:
        return float(val)
    except (TypeError, ValueError):
        return 0.0


def _opt_float(val: Any) -> float | None:
    """Convert to float, returning None when missing or invalid."""
    if val is None or val == "N/A":
        return None
    try:
        return float(val)
    except (TypeError, ValueError):
        return None


# ── Per-Holding Analysis ───────────────────────────────────────────────────────

def analyze_holding(holding: Holding) -> HoldingAnalysis:
    """Analyze a single holding: fetch current data and compute metrics."""
    ticker = holding.ticker.strip().upper()
    quant = fetch_market_data(ticker)
    fundamentals = get_stock_fundamentals(ticker)

    current_price = _safe_float(quant.get("current_price"))
    current_value = current_price * holding.quantity
    cost_basis = holding.avg_price * holding.quantity
    pnl = current_value - cost_basis if cost_basis > 0 else 0
    pnl_pct = (pnl / cost_basis * 100) if cost_basis > 0 else 0

    # Individual stock score from existing engine
    verdict = compute_rule_based_verdict(quant)
    stock_score = float(verdict.get("confidence_score", 50))

    return HoldingAnalysis(
        ticker=ticker,
        quantity=holding.quantity,
        avg_price=holding.avg_price,
        current_price=current_price,
        current_value=round(current_value, 2),
        cost_basis=round(cost_basis, 2),
        pnl=round(pnl, 2),
        pnl_pct=round(pnl_pct, 2),
        weight_pct=0,  # Filled later by portfolio-level calc
        stock_score=stock_score,
        sector=fundamentals.get("sector", "Unknown") or "Unknown",
        pe_ratio=quant.get("pe_ratio", "N/A"),
        beta=fundamentals.get("beta", "N/A"),
        roe=fundamentals.get("roe", "N/A"),
        debt_to_equity=fundamentals.get("debt_to_equity", "N/A"),
        free_cash_flow=fundamentals.get("free_cash_flow", "N/A"),
    )


# ── Sector Exposure ───────────────────────────────────────────────────────────

def _compute_sector_exposure(holdings_analysis: list[HoldingAnalysis]) -> list[SectorExposure]:
    """Group holdings by sector and compute weight percentages."""
    sector_map: dict[str, dict[str, Any]] = {}
    for h in holdings_analysis:
        sector = h.sector or "Unknown"
        if sector not in sector_map:
            sector_map[sector] = {"weight": 0.0, "count": 0}
        sector_map[sector]["weight"] += h.weight_pct
        sector_map[sector]["count"] += 1

    return [
        SectorExposure(sector=s, weight_pct=round(d["weight"], 2), count=d["count"])
        for s, d in sorted(sector_map.items(), key=lambda x: -x[1]["weight"])
    ]


# ── Portfolio Scoring System ──────────────────────────────────────────────────

def _compute_quality_score(holdings_analysis: list[HoldingAnalysis]) -> float:
    """
    Quality Score (0–100): Weighted average of fundamental quality metrics.
    Factors: ROE, Debt/Equity, FCF, Earnings stability.
    """
    if not holdings_analysis:
        return 50.0

    total_weight = 0.0
    weighted_score = 0.0

    for h in holdings_analysis:
        w = h.weight_pct / 100 if h.weight_pct > 0 else 0
        if w == 0:
            continue

        score = 50.0  # Neutral start

        # ROE contribution
        roe = _opt_float(h.roe)
        if roe is not None:
            if roe > 0.20:
                score += 15
            elif roe > 0.10:
                score += 8
            elif roe > 0:
                score += 3
            else:
                score -= 10

        # Debt/Equity contribution (lower is better)
        de = _opt_float(h.debt_to_equity)
        if de is not None:
            if de < 50:
                score += 10
            elif de < 100:
                score += 5
            elif de < 200:
                score -= 5
            else:
                score -= 15

        # FCF contribution
        fcf = _opt_float(h.free_cash_flow)
        if fcf is not None:
            if fcf > 0:
                score += 10
            else:
                score -= 10

        score = max(0, min(100, score))
        weighted_score += w * score
        total_weight += w

    return round(weighted_score / total_weight, 1) if total_weight > 0 else 50.0


def _compute_diversification_score(
    weights: list[float],
    sector_exposure: list[SectorExposure],
    correlation_matrix: dict[str, dict[str, float]],
) -> float:
    """
    Diversification Score (0–100): Based on HHI, sector spread, and correlation.
    Lower HHI + more sectors + lower avg correlation = higher score.
    """
    score = 50.0

    # HHI penalty (0 to 1, where 1 = single stock)
    hhi = compute_concentration_hhi(weights)
    if hhi < 0.1:
        score += 20  # Very well diversified
    elif hhi < 0.15:
        score += 10
    elif hhi < 0.25:
        score += 0
    elif hhi < 0.5:
        score -= 15
    else:
        score -= 25  # Heavily concentrated

    # Sector spread bonus
    n_sectors = len(sector_exposure)
    if n_sectors >= 5:
        score += 15
    elif n_sectors >= 3:
        score += 8
    elif n_sectors >= 2:
        score += 3
    else:
        score -= 10

    # Max sector concentration penalty
    if sector_exposure:
        max_sector_weight = max(s.weight_pct for s in sector_exposure)
        if max_sector_weight > 60:
            score -= 15
        elif max_sector_weight > 40:
            score -= 5

    # Correlation clustering penalty
    if correlation_matrix:
        corr_values = []
        tickers = list(correlation_matrix.keys())
        for i, t1 in enumerate(tickers):
            for j, t2 in enumerate(tickers):
                if i < j:
                    corr_values.append(abs(correlation_matrix[t1].get(t2, 0)))
        if corr_values:
            avg_corr = sum(corr_values) / len(corr_values)
            if avg_corr > 0.7:
                score -= 15
            elif avg_corr > 0.5:
                score -= 5
            elif avg_corr < 0.3:
                score += 10

    return round(max(0, min(100, score)), 1)


def _compute_risk_score(
    volatility: float, beta: float, max_drawdown: float
) -> float:
    """
    Risk Score (0–100): Lower risk = higher score.
    Based on portfolio volatility, beta, and max drawdown.
    """
    score = 70.0  # Start optimistic

    # Volatility penalty
    if volatility > 0.5:
        score -= 30
    elif volatility > 0.35:
        score -= 20
    elif volatility > 0.25:
        score -= 10
    elif volatility < 0.15:
        score += 10

    # Beta penalty (>1 = more volatile than market)
    if beta > 1.5:
        score -= 20
    elif beta > 1.2:
        score -= 10
    elif beta < 0.8:
        score += 10

    # Max drawdown penalty
    dd = abs(max_drawdown)
    if dd > 30:
        score -= 20
    elif dd > 20:
        score -= 10
    elif dd > 10:
        score -= 5
    elif dd < 5:
        score += 10

    return round(max(0, min(100, score)), 1)


def _compute_momentum_score(
    tickers: list[str], weights: list[float]
) -> float:
    """
    Momentum Score (0–100): Based on weighted 6M/12M returns.
    Higher positive returns = higher score.
    """
    if not tickers or not weights:
        return 50.0

    try:
        import yfinance as yf_local
    except ImportError:
        return 50.0

    total_weight = 0.0
    weighted_momentum = 0.0

    for ticker, weight in zip(tickers, weights):
        if weight <= 0:
            continue
        try:
            obj = yf_local.Ticker(ticker)
            hist_6m = obj.history(period="6mo")
            hist_1y = obj.history(period="1y")

            ret_6m = 0.0
            ret_12m = 0.0

            if hist_6m is not None and not hist_6m.empty and len(hist_6m) >= 2:
                first = float(hist_6m["Close"].iloc[0])
                last = float(hist_6m["Close"].iloc[-1])
                if first > 0:
                    ret_6m = (last - first) / first

            if hist_1y is not None and not hist_1y.empty and len(hist_1y) >= 2:
                first = float(hist_1y["Close"].iloc[0])
                last = float(hist_1y["Close"].iloc[-1])
                if first > 0:
                    ret_12m = (last - first) / first

            # Weighted momentum: 60% × 6M + 40% × 12M
            momentum = 0.6 * ret_6m + 0.4 * ret_12m

            # Convert to 0-100 scale: -50% → 0, 0% → 50, +50% → 100
            momentum_score = 50 + momentum * 100
            momentum_score = max(0, min(100, momentum_score))

            weighted_momentum += weight * momentum_score
            total_weight += weight
        except Exception:
            continue

    return round(weighted_momentum / total_weight, 1) if total_weight > 0 else 50.0


def compute_portfolio_score(
    quality: float, diversification: float, risk: float, momentum: float
) -> PortfolioScoreBreakdown:
    """
    Composite Portfolio Score:
      Quality (40%) + Diversification (20%) + Risk (20%) + Momentum (20%)
    """
    composite = (
        quality * 0.40 +
        diversification * 0.20 +
        risk * 0.20 +
        momentum * 0.20
    )
    composite = round(max(0, min(100, composite)), 1)

    if composite >= 80:
        label = "STRONG BUY"
    elif composite >= 65:
        label = "BUY"
    elif composite >= 45:
        label = "NEUTRAL"
    elif composite >= 30:
        label = "CAUTION"
    else:
        label = "HIGH RISK"

    return PortfolioScoreBreakdown(
        quality_score=quality,
        diversification_score=diversification,
        risk_score=risk,
        momentum_score=momentum,
        composite_score=composite,
        label=label,
    )


# ── Full Portfolio Analysis ───────────────────────────────────────────────────

def analyze_portfolio(config: PortfolioConfig) -> PortfolioAnalysisResult:
    """
    Run the complete portfolio analysis pipeline:
    1. Per-holding analysis
    2. Weight computation
    3. Sector exposure
    4. Risk metrics (covariance, volatility, beta, Sharpe, drawdown, HHI)
    5. Correlation matrix
    6. Portfolio Score (4-component)
    """
    if not config.holdings:
        return PortfolioAnalysisResult(portfolio_name=config.name, cash_balance=config.cash_balance)

    # 1. Analyze each holding
    holdings_analysis: list[HoldingAnalysis] = []
    for h in config.holdings:
        analysis = analyze_holding(h)
        holdings_analysis.append(analysis)

    # 2. Compute total value and weights
    total_value = sum(h.current_value for h in holdings_analysis) + config.cash_balance
    total_cost_basis = sum(h.cost_basis for h in holdings_analysis)

    if total_value > 0:
        for h in holdings_analysis:
            h.weight_pct = round(h.current_value / total_value * 100, 2)

    total_return_pct = 0.0
    if total_cost_basis > 0:
        total_invested_value = sum(h.current_value for h in holdings_analysis)
        total_return_pct = round((total_invested_value - total_cost_basis) / total_cost_basis * 100, 2)

    # 3. Sector exposure
    sector_exposure = _compute_sector_exposure(holdings_analysis)

    # 4. Risk metrics
    tickers = [h.ticker for h in holdings_analysis]

    # Normalize weights (portfolio stocks only, exclude cash)
    stock_value = total_value - config.cash_balance
    stock_weights = []
    if stock_value > 0:
        stock_weights = [h.current_value / stock_value for h in holdings_analysis]
    else:
        stock_weights = [1.0 / len(tickers)] * len(tickers) if tickers else []

    cov_matrix, valid_tickers_cov = compute_covariance_matrix(tickers)

    # Align weights for covariance matrix (only valid tickers)
    cov_weights = []
    for t in valid_tickers_cov:
        idx = tickers.index(t) if t in tickers else -1
        if idx >= 0 and idx < len(stock_weights):
            cov_weights.append(stock_weights[idx])
        else:
            cov_weights.append(0.0)
    # Renormalize
    cw_sum = sum(cov_weights)
    if cw_sum > 0:
        cov_weights = [w / cw_sum for w in cov_weights]

    portfolio_vol = compute_portfolio_volatility(cov_weights, cov_matrix)
    portfolio_beta = compute_portfolio_beta(tickers, stock_weights)
    max_dd = compute_portfolio_max_drawdown(tickers, stock_weights)
    annual_return = compute_portfolio_annual_return(tickers, stock_weights) / 100  # Convert from %
    sharpe = compute_sharpe_ratio(annual_return, portfolio_vol)
    hhi = compute_concentration_hhi(stock_weights)
    correlation = compute_correlation_matrix(tickers)

    risk_metrics = RiskMetrics(
        portfolio_volatility=round(portfolio_vol, 4),
        portfolio_beta=portfolio_beta,
        sharpe_ratio=sharpe,
        max_drawdown_pct=max_dd,
        concentration_hhi=round(hhi, 4),
        correlation_matrix=correlation,
    )

    # 5. Portfolio Score
    quality = _compute_quality_score(holdings_analysis)
    diversification = _compute_diversification_score(stock_weights, sector_exposure, correlation)
    risk_score = _compute_risk_score(portfolio_vol, portfolio_beta, max_dd)
    momentum = _compute_momentum_score(tickers, stock_weights)

    portfolio_score = compute_portfolio_score(quality, diversification, risk_score, momentum)

    return PortfolioAnalysisResult(
        portfolio_name=config.name,
        total_value=round(total_value, 2),
        total_cost_basis=round(total_cost_basis, 2),
        total_return_pct=total_return_pct,
        cash_balance=config.cash_balance,
        holdings_analysis=holdings_analysis,
        sector_exposure=sector_exposure,
        risk_metrics=risk_metrics,
        portfolio_score=portfolio_score,
    )
