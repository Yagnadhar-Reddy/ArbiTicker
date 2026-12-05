"""
Backtester — Test portfolio strategies against historical data.

Strategies:
  1. Equal-weight
  2. Score-weighted (based on stock scores from the analysis engine)
  3. Risk-adjusted (inverse volatility weighting)

Outputs: CAGR, Max Drawdown, Sharpe Ratio, Rolling Returns.
"""
from __future__ import annotations

import math
from typing import Any

from portfolio.portfolio_model import BacktestResult
from portfolio.risk_engine import (
    _fetch_price_history,
    _daily_returns,
    compute_max_drawdown,
    RISK_FREE_RATE,
)

try:
    import numpy as np
except ImportError:
    np = None  # type: ignore


def _compute_strategy_returns(
    tickers: list[str],
    weights: list[float],
    period: str = "1y",
) -> tuple[list[float], list[str]]:
    """
    Compute daily portfolio returns for given tickers and weights.
    Returns (portfolio_daily_returns, dates_list).
    """
    if not np or not tickers or not weights:
        return [], []

    # Fetch price histories
    all_prices: dict[str, list[float]] = {}
    for t in tickers:
        prices = _fetch_price_history(t, period)
        if len(prices) >= 30:
            all_prices[t] = prices

    if not all_prices:
        return [], []

    # Align to valid tickers
    valid_tickers = [t for t in tickers if t in all_prices]
    valid_weights = [w for t, w in zip(tickers, weights) if t in all_prices]

    # Normalize weights
    w_sum = sum(valid_weights)
    if w_sum == 0:
        return [], []
    valid_weights = [w / w_sum for w in valid_weights]

    # Get daily returns aligned to shortest series
    all_rets = {t: _daily_returns(all_prices[t]) for t in valid_tickers}
    min_len = min(len(r) for r in all_rets.values())

    portfolio_returns = [0.0] * min_len
    for t, w in zip(valid_tickers, valid_weights):
        rets = all_rets[t][-min_len:]
        for i in range(min_len):
            portfolio_returns[i] += w * rets[i]

    return portfolio_returns, []


def _compute_cagr(total_return: float, n_days: int) -> float:
    """Compute CAGR from total return and number of trading days."""
    if n_days <= 0 or total_return <= -1:
        return 0.0
    years = n_days / 252
    if years <= 0:
        return 0.0
    cagr = (1 + total_return) ** (1 / years) - 1
    return round(cagr * 100, 2)


def _compute_rolling_returns(
    daily_returns: list[float], window: int = 30
) -> list[dict[str, Any]]:
    """Compute rolling N-day returns."""
    if len(daily_returns) < window:
        return []

    rolling = []
    for i in range(window, len(daily_returns)):
        window_rets = daily_returns[i - window: i]
        cumulative = 1.0
        for r in window_rets:
            cumulative *= (1 + r)
        rolling_return = (cumulative - 1) * 100
        rolling.append({
            "day": i,
            "return_pct": round(rolling_return, 2),
        })

    return rolling


def _build_backtest_result(strategy_name: str, daily_rets: list[float]) -> BacktestResult:
    """Compute summary performance metrics and rolling returns from daily returns."""
    if not daily_rets:
        return BacktestResult(strategy_name=strategy_name)

    cumulative = 1.0
    for r in daily_rets:
        cumulative *= (1 + r)
    total_return = cumulative - 1

    prices = [100.0]
    for r in daily_rets:
        prices.append(prices[-1] * (1 + r))

    max_dd = compute_max_drawdown(prices)
    cagr = _compute_cagr(total_return, len(daily_rets))

    if not np:
        sharpe = 0.0
    else:
        rets_arr = np.array(daily_rets)
        daily_mean = float(rets_arr.mean())
        daily_std = float(rets_arr.std())
        annual_return = daily_mean * 252
        annual_vol = daily_std * math.sqrt(252)
        sharpe = round((annual_return - RISK_FREE_RATE) / annual_vol, 4) if annual_vol > 0 else 0.0

    rolling = _compute_rolling_returns(daily_rets)

    return BacktestResult(
        strategy_name=strategy_name,
        cagr_pct=cagr,
        max_drawdown_pct=max_dd,
        sharpe_ratio=sharpe,
        total_return_pct=round(total_return * 100, 2),
        rolling_returns=rolling,
    )


def backtest_equal_weight(tickers: list[str], period: str = "1y") -> BacktestResult:
    """Backtest with equal weight allocation."""
    n = len(tickers)
    if n == 0:
        return BacktestResult(strategy_name="Equal Weight")

    weights = [1.0 / n] * n
    daily_rets, _ = _compute_strategy_returns(tickers, weights, period)
    return _build_backtest_result("Equal Weight", daily_rets)


def backtest_score_weighted(
    tickers: list[str], scores: list[float], period: str = "1y"
) -> BacktestResult:
    """Backtest with score-weighted allocation (higher score = higher weight)."""
    if not tickers or not scores:
        return BacktestResult(strategy_name="Score Weighted")

    total_score = sum(max(1, s) for s in scores)
    weights = [max(1, s) / total_score for s in scores]

    daily_rets, _ = _compute_strategy_returns(tickers, weights, period)
    return _build_backtest_result("Score Weighted", daily_rets)


def backtest_risk_adjusted(tickers: list[str], period: str = "1y") -> BacktestResult:
    """Backtest with inverse-volatility weighting (lower vol = more weight)."""
    if not tickers:
        return BacktestResult(strategy_name="Risk Adjusted")

    vols = []
    for t in tickers:
        prices = _fetch_price_history(t, period)
        rets = _daily_returns(prices)
        if len(rets) >= 30 and np:
            vol = float(np.std(rets)) * math.sqrt(252)
            vols.append(max(0.01, vol))
        else:
            vols.append(0.3)

    inv_vols = [1.0 / v for v in vols]
    total = sum(inv_vols)
    weights = [iv / total for iv in inv_vols]

    daily_rets, _ = _compute_strategy_returns(tickers, weights, period)
    return _build_backtest_result("Risk Adjusted", daily_rets)
