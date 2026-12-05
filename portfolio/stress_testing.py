"""
Stress Testing Module — Simulate portfolio impact under adverse scenarios.

Scenarios:
  1. Market Crash: -20% shock, beta-adjusted per holding
  2. Interest Rate Hike: Penalize high-debt companies
  3. Sector Shock: Concentrated sector drop (-15% for dominant sector)
"""
from __future__ import annotations

from typing import Any

from portfolio.portfolio_model import HoldingAnalysis, StressScenario


def _safe_float(val: Any) -> float:
    if val is None or val == "N/A":
        return 0.0
    try:
        return float(val)
    except (TypeError, ValueError):
        return 0.0


def stress_market_crash(
    holdings: list[HoldingAnalysis], total_value: float, crash_pct: float = -20.0
) -> StressScenario:
    """
    Scenario 1: Market Crash — broad -20% decline, beta-adjusted per holding.
    Stocks with higher beta lose more; lower beta lose less.
    """
    per_holding_impact: list[dict[str, Any]] = []
    total_loss = 0.0

    for h in holdings:
        beta = _safe_float(h.beta)
        if beta == 0:
            beta = 1.0  # Assume market-neutral if no data

        # Beta-adjusted loss
        holding_loss_pct = crash_pct * beta
        holding_loss_value = h.current_value * (holding_loss_pct / 100)

        per_holding_impact.append({
            "ticker": h.ticker,
            "beta": round(beta, 2),
            "projected_loss_pct": round(holding_loss_pct, 2),
            "projected_loss_value": round(holding_loss_value, 2),
        })
        total_loss += holding_loss_value

    projected_loss_pct = round((total_loss / total_value) * 100, 2) if total_value > 0 else 0

    # Recovery estimate: ~6-18 months based on severity
    recovery_months = 12 if abs(projected_loss_pct) > 15 else (8 if abs(projected_loss_pct) > 10 else 6)

    return StressScenario(
        scenario_name="Market Crash",
        description=f"Broad market decline of {crash_pct}%, adjusted for each holding's beta sensitivity.",
        projected_loss_pct=projected_loss_pct,
        projected_loss_value=round(total_loss, 2),
        recovery_estimate_months=recovery_months,
        per_holding_impact=per_holding_impact,
    )


def stress_interest_rate_hike(
    holdings: list[HoldingAnalysis], total_value: float
) -> StressScenario:
    """
    Scenario 2: Interest Rate Hike — penalize companies with high debt.
    High D/E stocks lose more; low D/E stocks are more resilient.
    """
    per_holding_impact: list[dict[str, Any]] = []
    total_loss = 0.0

    for h in holdings:
        de = _safe_float(h.debt_to_equity)

        # Higher debt = larger loss
        if de > 200:
            loss_pct = -12.0
        elif de > 100:
            loss_pct = -8.0
        elif de > 50:
            loss_pct = -5.0
        elif de > 0:
            loss_pct = -2.0
        else:
            loss_pct = -3.0  # Unknown debt = small penalty

        holding_loss_value = h.current_value * (loss_pct / 100)

        per_holding_impact.append({
            "ticker": h.ticker,
            "debt_to_equity": round(de, 2) if de else "N/A",
            "projected_loss_pct": round(loss_pct, 2),
            "projected_loss_value": round(holding_loss_value, 2),
        })
        total_loss += holding_loss_value

    projected_loss_pct = round((total_loss / total_value) * 100, 2) if total_value > 0 else 0

    recovery_months = 10 if abs(projected_loss_pct) > 8 else 6

    return StressScenario(
        scenario_name="Interest Rate Hike",
        description="Simulates impact of rising interest rates, penalizing high-debt companies proportionally.",
        projected_loss_pct=projected_loss_pct,
        projected_loss_value=round(total_loss, 2),
        recovery_estimate_months=recovery_months,
        per_holding_impact=per_holding_impact,
    )


def stress_sector_shock(
    holdings: list[HoldingAnalysis],
    total_value: float,
    sector_drop_pct: float = -15.0,
) -> StressScenario:
    """
    Scenario 3: Sector Shock — dominant sector drops by sector_drop_pct.
    If portfolio is 40% in one sector, that sector gets a -15% hit.
    Non-dominant sector stocks get -3% collateral damage.
    """
    # Find dominant sector
    sector_weights: dict[str, float] = {}
    for h in holdings:
        sector = h.sector or "Unknown"
        sector_weights[sector] = sector_weights.get(sector, 0) + h.weight_pct

    if not sector_weights:
        return StressScenario(
            scenario_name="Sector Shock",
            description="Insufficient sector data to simulate sector shock.",
        )

    dominant_sector = max(sector_weights, key=sector_weights.get)  # type: ignore
    dominant_weight = sector_weights[dominant_sector]

    per_holding_impact: list[dict[str, Any]] = []
    total_loss = 0.0

    for h in holdings:
        sector = h.sector or "Unknown"
        if sector == dominant_sector:
            loss_pct = sector_drop_pct
        else:
            loss_pct = -3.0  # Collateral damage

        holding_loss_value = h.current_value * (loss_pct / 100)

        per_holding_impact.append({
            "ticker": h.ticker,
            "sector": sector,
            "in_dominant_sector": sector == dominant_sector,
            "projected_loss_pct": round(loss_pct, 2),
            "projected_loss_value": round(holding_loss_value, 2),
        })
        total_loss += holding_loss_value

    projected_loss_pct = round((total_loss / total_value) * 100, 2) if total_value > 0 else 0

    recovery_months = 8 if abs(projected_loss_pct) > 10 else 5

    return StressScenario(
        scenario_name="Sector Shock",
        description=f"Dominant sector '{dominant_sector}' ({dominant_weight:.1f}% of portfolio) drops {sector_drop_pct}%. Other sectors: -3% collateral.",
        projected_loss_pct=projected_loss_pct,
        projected_loss_value=round(total_loss, 2),
        recovery_estimate_months=recovery_months,
        per_holding_impact=per_holding_impact,
    )


def run_all_stress_tests(
    holdings: list[HoldingAnalysis], total_value: float
) -> list[StressScenario]:
    """Run all three stress test scenarios and return results."""
    return [
        stress_market_crash(holdings, total_value),
        stress_interest_rate_hike(holdings, total_value),
        stress_sector_shock(holdings, total_value),
    ]
