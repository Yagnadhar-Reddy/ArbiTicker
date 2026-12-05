"""
Allocation Optimizer — Mean-variance optimization for portfolio rebalancing.

Uses scipy.optimize to find optimal weights that:
  - Maximize risk-adjusted return (Sharpe Ratio)
  - Subject to constraints: max 25% per stock, no short selling, risk tolerance

Output: Suggested rebalancing actions.
"""
from __future__ import annotations

from typing import Any

from portfolio.portfolio_model import RebalanceAction
from portfolio.risk_engine import (
    compute_covariance_matrix,
    RISK_FREE_RATE,
)

try:
    import numpy as np
except ImportError:
    np = None  # type: ignore

try:
    from scipy.optimize import minimize  # type: ignore
except ImportError:
    minimize = None  # type: ignore


def _negative_sharpe(
    weights: Any,
    mean_returns: Any,
    cov_matrix: Any,
    risk_free_rate: float,
) -> float:
    """Negative Sharpe ratio (for minimization)."""
    port_return = float(np.dot(weights, mean_returns))
    port_vol = float(np.sqrt(weights.T @ cov_matrix @ weights)) * np.sqrt(252)
    if port_vol == 0:
        return 0.0
    sharpe = (port_return * 252 - risk_free_rate) / port_vol
    return -sharpe


def optimize_allocation(
    tickers: list[str],
    current_weights: list[float],
    risk_tolerance: str = "moderate",
    max_weight_per_stock: float = 0.25,
) -> list[RebalanceAction]:
    """
    Run mean-variance optimization and return rebalancing suggestions.

    Args:
        tickers: List of ticker symbols in the portfolio
        current_weights: Current weight for each ticker (0-1, sum to 1)
        risk_tolerance: 'low', 'moderate', or 'high'
        max_weight_per_stock: Maximum allowed weight per stock

    Returns:
        List of RebalanceAction with suggested changes
    """
    if not np or minimize is None:
        return []

    if len(tickers) < 2:
        return []

    # Adjust max weight based on risk tolerance
    if risk_tolerance == "low":
        max_weight = min(max_weight_per_stock, 0.20)
    elif risk_tolerance == "high":
        max_weight = min(max_weight_per_stock + 0.10, 0.40)
    else:
        max_weight = max_weight_per_stock

    # Fetch covariance matrix
    cov_matrix, valid_tickers = compute_covariance_matrix(tickers)
    if not cov_matrix or len(valid_tickers) < 2:
        return []

    n = len(valid_tickers)
    cov = np.array(cov_matrix)

    # Compute mean daily returns
    try:
        import yfinance as yf
    except ImportError:
        return []

    mean_returns = []
    for t in valid_tickers:
        try:
            obj = yf.Ticker(t)
            hist = obj.history(period="1y")
            if hist is not None and not hist.empty and len(hist) >= 30:
                daily_rets = hist["Close"].pct_change().dropna()
                mean_returns.append(float(daily_rets.mean()))
            else:
                mean_returns.append(0.0)
        except Exception:
            mean_returns.append(0.0)

    mean_returns_arr = np.array(mean_returns)

    # Optimization
    constraints = [{"type": "eq", "fun": lambda w: np.sum(w) - 1.0}]
    bounds = [(0.02, max_weight)] * n  # Min 2% per stock, no short selling

    # Initial guess: equal weight
    x0 = np.array([1.0 / n] * n)

    try:
        result = minimize(
            _negative_sharpe,
            x0,
            args=(mean_returns_arr, cov, RISK_FREE_RATE),
            method="SLSQP",
            bounds=bounds,
            constraints=constraints,
            options={"maxiter": 1000, "ftol": 1e-10},
        )

        if not result.success:
            return []

        optimal_weights = result.x
    except Exception:
        return []

    # Map back to original tickers and compute rebalancing actions
    actions: list[RebalanceAction] = []
    for i, t in enumerate(valid_tickers):
        # Find current weight for this ticker
        curr_w = 0.0
        if t in tickers:
            idx = tickers.index(t)
            if idx < len(current_weights):
                curr_w = current_weights[idx]

        opt_w = float(optimal_weights[i])
        delta = opt_w - curr_w

        if abs(delta) < 0.005:  # Less than 0.5% change — skip
            continue

        action = "INCREASE" if delta > 0 else "DECREASE"

        actions.append(RebalanceAction(
            ticker=t,
            current_weight_pct=round(curr_w * 100, 2),
            suggested_weight_pct=round(opt_w * 100, 2),
            action=action,
            delta_pct=round(delta * 100, 2),
        ))

    # Sort by absolute delta (biggest changes first)
    actions.sort(key=lambda a: abs(a.delta_pct), reverse=True)

    return actions
