"""
Portfolio Risk Engine — Institutional-grade risk analytics.

Computes:
  - Portfolio Volatility (σ_portfolio = sqrt(wᵀ Σ w))
  - Beta vs Benchmark
  - Maximum Drawdown
  - Sharpe Ratio
  - Concentration Risk (HHI)
  - Correlation Matrix
"""
from __future__ import annotations

import math
from typing import Any

try:
    import numpy as np
except ImportError:
    np = None  # type: ignore

try:
    import yfinance as yf
except ImportError:
    yf = None  # type: ignore


# Risk-free rate (annualized). Use 10-year Treasury yield approximation.
RISK_FREE_RATE = 0.05  # 5% — configurable


def _fetch_price_history(ticker: str, period: str = "1y") -> list[float]:
    """Fetch daily close prices for a ticker. Returns list of floats."""
    if not yf:
        return []
    try:
        obj = yf.Ticker(ticker)
        hist = obj.history(period=period)
        if hist is None or hist.empty or "Close" not in hist.columns:
            return []
        return [float(p) for p in hist["Close"].tolist()]
    except Exception:
        return []


def _daily_returns(prices: list[float]) -> list[float]:
    """Compute daily percentage returns from price series."""
    if len(prices) < 2:
        return []
    returns = []
    for i in range(1, len(prices)):
        if prices[i - 1] != 0:
            returns.append((prices[i] - prices[i - 1]) / prices[i - 1])
        else:
            returns.append(0.0)
    return returns


def compute_covariance_matrix(
    tickers: list[str], period: str = "1y"
) -> tuple[list[list[float]], list[str]]:
    """
    Build the covariance matrix of daily returns for the given tickers.
    Returns (matrix, valid_tickers) — tickers with insufficient data are dropped.
    """
    if not np:
        return [], tickers

    all_returns: dict[str, list[float]] = {}
    for t in tickers:
        prices = _fetch_price_history(t, period)
        rets = _daily_returns(prices)
        if len(rets) >= 30:  # Need at least 30 data points
            all_returns[t] = rets

    valid_tickers = list(all_returns.keys())
    if len(valid_tickers) < 2:
        return [], valid_tickers

    # Align lengths (trim to shortest)
    min_len = min(len(r) for r in all_returns.values())
    matrix_data = []
    for t in valid_tickers:
        matrix_data.append(all_returns[t][-min_len:])

    arr = np.array(matrix_data)  # shape: (n_tickers, n_days)
    cov = np.cov(arr)  # shape: (n_tickers, n_tickers)

    return cov.tolist(), valid_tickers


def compute_correlation_matrix(
    tickers: list[str], period: str = "1y"
) -> dict[str, dict[str, float]]:
    """
    Pairwise correlation matrix between holdings.
    Returns dict[ticker_a][ticker_b] = correlation (-1 to 1).
    """
    if not np:
        return {}

    all_returns: dict[str, list[float]] = {}
    for t in tickers:
        prices = _fetch_price_history(t, period)
        rets = _daily_returns(prices)
        if len(rets) >= 30:
            all_returns[t] = rets

    valid_tickers = list(all_returns.keys())
    if len(valid_tickers) < 2:
        return {}

    min_len = min(len(r) for r in all_returns.values())
    matrix_data = []
    for t in valid_tickers:
        matrix_data.append(all_returns[t][-min_len:])

    arr = np.array(matrix_data)
    corr = np.corrcoef(arr)

    result: dict[str, dict[str, float]] = {}
    for i, t1 in enumerate(valid_tickers):
        result[t1] = {}
        for j, t2 in enumerate(valid_tickers):
            result[t1][t2] = round(float(corr[i][j]), 4)

    return result


def compute_portfolio_volatility(
    weights: list[float], cov_matrix: list[list[float]]
) -> float:
    """
    Portfolio volatility: σ = sqrt(wᵀ Σ w)
    Annualized by multiplying daily σ by sqrt(252).
    """
    if not np or not cov_matrix or not weights:
        return 0.0

    w = np.array(weights)
    cov = np.array(cov_matrix)

    if w.shape[0] != cov.shape[0]:
        return 0.0

    variance = float(w.T @ cov @ w)
    daily_vol = math.sqrt(max(0, variance))
    annual_vol = daily_vol * math.sqrt(252)
    return round(annual_vol, 4)


def compute_individual_beta(
    ticker: str, benchmark: str = "^GSPC", period: str = "1y"
) -> float:
    """
    Beta of a single stock vs benchmark.
    β = Cov(stock, benchmark) / Var(benchmark)
    """
    if not np:
        return 1.0

    stock_prices = _fetch_price_history(ticker, period)
    bench_prices = _fetch_price_history(benchmark, period)

    stock_rets = _daily_returns(stock_prices)
    bench_rets = _daily_returns(bench_prices)

    if len(stock_rets) < 30 or len(bench_rets) < 30:
        return 1.0

    min_len = min(len(stock_rets), len(bench_rets))
    s = np.array(stock_rets[-min_len:])
    b = np.array(bench_rets[-min_len:])

    cov = np.cov(s, b)[0][1]
    var_bench = np.var(b)

    if var_bench == 0:
        return 1.0

    return round(float(cov / var_bench), 4)


def compute_portfolio_beta(
    tickers: list[str], weights: list[float], benchmark: str = "^GSPC"
) -> float:
    """
    Weighted portfolio beta: β_portfolio = Σ(weight × beta_stock)
    """
    if not tickers or not weights:
        return 0.0

    total_beta = 0.0
    for ticker, weight in zip(tickers, weights):
        beta = compute_individual_beta(ticker, benchmark)
        total_beta += weight * beta

    return round(total_beta, 4)


def compute_max_drawdown(prices: list[float]) -> float:
    """
    Maximum drawdown: largest peak-to-trough decline as a percentage.
    Returns negative percentage (e.g., -0.25 = -25%).
    """
    if len(prices) < 2:
        return 0.0

    peak = prices[0]
    max_dd = 0.0

    for price in prices:
        if price > peak:
            peak = price
        drawdown = (price - peak) / peak if peak != 0 else 0
        if drawdown < max_dd:
            max_dd = drawdown

    return round(max_dd * 100, 2)  # As percentage


def compute_portfolio_max_drawdown(
    tickers: list[str], weights: list[float], period: str = "1y"
) -> float:
    """
    Compute portfolio-level max drawdown using weighted daily returns.
    """
    if not np or not tickers or not weights:
        return 0.0

    all_returns: dict[str, list[float]] = {}
    for t in tickers:
        prices = _fetch_price_history(t, period)
        rets = _daily_returns(prices)
        if len(rets) >= 30:
            all_returns[t] = rets

    if not all_returns:
        return 0.0

    min_len = min(len(r) for r in all_returns.values())
    valid_tickers = [t for t in tickers if t in all_returns]
    valid_weights = [w for t, w in zip(tickers, weights) if t in all_returns]

    # Normalize weights
    w_sum = sum(valid_weights)
    if w_sum == 0:
        return 0.0
    valid_weights = [w / w_sum for w in valid_weights]

    # Compute portfolio daily returns
    portfolio_returns = [0.0] * min_len
    for t, w in zip(valid_tickers, valid_weights):
        rets = all_returns[t][-min_len:]
        for i in range(min_len):
            portfolio_returns[i] += w * rets[i]

    # Convert to cumulative prices
    prices = [100.0]  # Start at 100
    for r in portfolio_returns:
        prices.append(prices[-1] * (1 + r))

    return compute_max_drawdown(prices)


def compute_sharpe_ratio(
    annual_return: float, annual_volatility: float, risk_free_rate: float = RISK_FREE_RATE
) -> float:
    """
    Sharpe Ratio = (Portfolio Return - Risk Free Rate) / Volatility
    """
    if annual_volatility == 0:
        return 0.0
    return round((annual_return - risk_free_rate) / annual_volatility, 4)


def compute_concentration_hhi(weights: list[float]) -> float:
    """
    Herfindahl–Hirschman Index: HHI = Σ(weight²)
    Range: 1/n (perfectly diversified) to 1.0 (single stock).
    Values > 0.25 = highly concentrated.
    """
    if not weights:
        return 0.0
    return round(sum(w * w for w in weights), 4)


def compute_portfolio_annual_return(
    tickers: list[str], weights: list[float], period: str = "1y"
) -> float:
    """Estimate annualized portfolio return from historical data."""
    if not np or not tickers or not weights:
        return 0.0

    all_returns: dict[str, list[float]] = {}
    for t in tickers:
        prices = _fetch_price_history(t, period)
        rets = _daily_returns(prices)
        if len(rets) >= 30:
            all_returns[t] = rets

    if not all_returns:
        return 0.0

    min_len = min(len(r) for r in all_returns.values())
    valid_tickers = [t for t in tickers if t in all_returns]
    valid_weights = [w for t, w in zip(tickers, weights) if t in all_returns]

    w_sum = sum(valid_weights)
    if w_sum == 0:
        return 0.0
    valid_weights = [w / w_sum for w in valid_weights]

    # Weighted daily return
    daily_avg = 0.0
    for t, w in zip(valid_tickers, valid_weights):
        rets = all_returns[t][-min_len:]
        daily_avg += w * (sum(rets) / len(rets))

    # Annualize
    annual = daily_avg * 252
    return round(annual * 100, 2)  # As percentage


def get_stock_sector(ticker: str) -> str:
    """Fetch the sector for a given ticker from yfinance."""
    if not yf:
        return "Unknown"
    try:
        obj = yf.Ticker(ticker)
        info = obj.info
        return info.get("sector", "Unknown") or "Unknown"
    except Exception:
        return "Unknown"


def get_stock_fundamentals(ticker: str) -> dict[str, Any]:
    """Fetch fundamental data: ROE, D/E, FCF for quality scoring."""
    if not yf:
        return {}
    try:
        obj = yf.Ticker(ticker)
        info = obj.info
        return {
            "roe": info.get("returnOnEquity"),
            "debt_to_equity": info.get("debtToEquity"),
            "free_cash_flow": info.get("freeCashflow"),
            "earnings_growth": info.get("earningsGrowth"),
            "revenue_growth": info.get("revenueGrowth"),
            "sector": info.get("sector", "Unknown"),
            "beta": info.get("beta"),
        }
    except Exception:
        return {}
