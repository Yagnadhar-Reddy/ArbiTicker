"""
Portfolio Data Models — Pydantic models for the Portfolio Intelligence Engine.
"""
from __future__ import annotations

from pydantic import BaseModel, Field
from typing import Any


# ── Core Input Models ──────────────────────────────────────────────────────────

class Holding(BaseModel):
    """A single holding in a portfolio."""
    ticker: str
    quantity: float = Field(default=0, ge=0, description="Number of shares held")
    avg_price: float = Field(default=0, ge=0, description="Average purchase price per share")


class PortfolioConfig(BaseModel):
    """User-defined portfolio configuration."""
    name: str = "My Portfolio"
    holdings: list[Holding] = Field(default_factory=list)
    cash_balance: float = Field(default=0, ge=0, description="Cash not invested")
    risk_tolerance: str = Field(default="moderate", description="low | moderate | high")
    time_horizon: str = Field(default="medium", description="short | medium | long")


# ── Per-Holding Analysis Output ────────────────────────────────────────────────

class HoldingAnalysis(BaseModel):
    """Analysis results for a single holding."""
    ticker: str
    quantity: float = 0
    avg_price: float = 0
    current_price: float = 0
    current_value: float = 0
    cost_basis: float = 0
    pnl: float = 0
    pnl_pct: float = 0
    weight_pct: float = 0
    stock_score: float = 0  # Individual stock score from existing engine (0-100)
    sector: str = "Unknown"
    pe_ratio: float | str = "N/A"
    beta: float | str = "N/A"
    roe: float | str = "N/A"
    debt_to_equity: float | str = "N/A"
    free_cash_flow: float | str = "N/A"


# ── Portfolio-Level Metrics ────────────────────────────────────────────────────

class PortfolioScoreBreakdown(BaseModel):
    """Composite portfolio score with 4-component breakdown."""
    quality_score: float = 0       # 40% weight — ROE, D/E, FCF, earnings stability
    diversification_score: float = 0  # 20% weight — HHI, sector spread, correlation
    risk_score: float = 0          # 20% weight — volatility, beta, drawdown
    momentum_score: float = 0     # 20% weight — 6M/12M weighted returns
    composite_score: float = 0    # Final 0-100 score
    label: str = "NEUTRAL"        # STRONG BUY / BUY / NEUTRAL / CAUTION / HIGH RISK


class RiskMetrics(BaseModel):
    """Institutional-grade risk analytics."""
    portfolio_volatility: float = 0          # Annualized σ
    portfolio_beta: float = 0                # vs benchmark
    sharpe_ratio: float = 0                  # (Return - Rf) / σ
    max_drawdown_pct: float = 0              # Historical peak-to-trough %
    concentration_hhi: float = 0              # Herfindahl–Hirschman Index
    correlation_matrix: dict[str, dict[str, float]] = Field(default_factory=dict)
    benchmark_ticker: str = "^GSPC"          # Default: S&P 500


class SectorExposure(BaseModel):
    """Sector allocation breakdown."""
    sector: str
    weight_pct: float
    count: int


class StressScenario(BaseModel):
    """Result of a single stress test scenario."""
    scenario_name: str
    description: str
    projected_loss_pct: float = 0
    projected_loss_value: float = 0
    recovery_estimate_months: int = 0
    per_holding_impact: list[dict[str, Any]] = Field(default_factory=list)


class RebalanceAction(BaseModel):
    """A single rebalancing suggestion."""
    ticker: str
    current_weight_pct: float = 0
    suggested_weight_pct: float = 0
    action: str = ""  # "INCREASE", "DECREASE", "ADD", "REMOVE"
    delta_pct: float = 0


class BacktestResult(BaseModel):
    """Backtesting output for a strategy."""
    strategy_name: str
    cagr_pct: float = 0
    max_drawdown_pct: float = 0
    sharpe_ratio: float = 0
    total_return_pct: float = 0
    rolling_returns: list[dict[str, Any]] = Field(default_factory=list)  # [{date, return}]


# ── Full Portfolio Analysis Response ───────────────────────────────────────────

class PortfolioAnalysisResult(BaseModel):
    """Complete portfolio analysis output."""
    portfolio_name: str = ""
    total_value: float = 0
    total_cost_basis: float = 0
    total_return_pct: float = 0
    cash_balance: float = 0
    holdings_analysis: list[HoldingAnalysis] = Field(default_factory=list)
    sector_exposure: list[SectorExposure] = Field(default_factory=list)
    risk_metrics: RiskMetrics = Field(default_factory=RiskMetrics)
    portfolio_score: PortfolioScoreBreakdown = Field(default_factory=PortfolioScoreBreakdown)
    intelligence_summary: str = ""  # LLM-generated narrative
