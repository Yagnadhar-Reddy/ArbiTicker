/**
 * API client for profiles, watchlist, search, and portfolio endpoints.
 */

export const API_BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:8000'

export interface TickerSuggestion {
  symbol: string
  name: string
  exchange: string
  type: string
}

export interface Profile {
  id: string
  name: string
  tickers: string[]
}

export interface WatchlistCheckResult {
  ticker: string
  verdict: 'BUY' | 'HOLD' | 'SELL'
  confidence_score: number
  justification: string[]
  quant_data: Record<string, unknown>
}

export interface CheckWatchlistResponse {
  profile_id: string
  profile_name: string
  results: WatchlistCheckResult[]
  good_to_invest: string[]
}

async function request<T>(
  path: string,
  options?: Omit<RequestInit, 'body'> & { method?: string; body?: unknown }
): Promise<T> {
  const { method = 'GET', body, ...rest } = options ?? {}
  const res = await fetch(`${API_BASE}${path}`, {
    ...rest,
    method,
    headers: {
      'Content-Type': 'application/json',
      ...rest.headers,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })
  if (!res.ok) {
    const text = await res.text()
    throw new Error(text || res.statusText)
  }
  return res.json() as Promise<T>
}

export async function searchTickers(query: string): Promise<TickerSuggestion[]> {
  return request<TickerSuggestion[]>(`/api/search?q=${encodeURIComponent(query)}`)
}

export async function fetchProfiles(): Promise<Profile[]> {
  return request<Profile[]>('/api/profiles')
}

export async function createProfile(name: string): Promise<Profile> {
  return request<Profile>('/api/profiles', { method: 'POST', body: { name } })
}

export async function getProfile(profileId: string): Promise<Profile> {
  return request<Profile>(`/api/profiles/${profileId}`)
}

export async function updateProfileTickers(
  profileId: string,
  addTickers?: string[],
  removeTickers?: string[]
): Promise<Profile> {
  return request<Profile>(`/api/profiles/${profileId}`, {
    method: 'PATCH',
    body: { add_tickers: addTickers, remove_tickers: removeTickers },
  })
}

export async function deleteProfile(profileId: string): Promise<void> {
  await request(`/api/profiles/${profileId}`, { method: 'DELETE' })
}

export async function checkWatchlist(profileId: string): Promise<CheckWatchlistResponse> {
  return request<CheckWatchlistResponse>(`/api/profiles/${profileId}/check-watchlist`, {
    method: 'POST',
  })
}

// ── Portfolio Intelligence Engine API ──────────────────────────────────

export interface PortfolioHolding {
  ticker: string
  quantity: number
  avg_price: number
}

export interface PortfolioData {
  id: string
  name: string
  holdings: PortfolioHolding[]
  cash_balance: number
  risk_tolerance: string
  time_horizon: string
}

export interface HoldingAnalysis {
  ticker: string
  quantity: number
  avg_price: number
  current_price: number
  current_value: number
  cost_basis: number
  pnl: number
  pnl_pct: number
  weight_pct: number
  stock_score: number
  sector: string
  pe_ratio: number | string
  beta: number | string
  roe: number | string
  debt_to_equity: number | string
  free_cash_flow: number | string
}

export interface PortfolioScoreBreakdown {
  quality_score: number
  diversification_score: number
  risk_score: number
  momentum_score: number
  composite_score: number
  label: string
}

export interface RiskMetrics {
  portfolio_volatility: number
  portfolio_beta: number
  sharpe_ratio: number
  max_drawdown_pct: number
  concentration_hhi: number
  correlation_matrix: Record<string, Record<string, number>>
  benchmark_ticker: string
}

export interface SectorExposure {
  sector: string
  weight_pct: number
  count: number
}

export interface PortfolioAnalysisResult {
  portfolio_name: string
  total_value: number
  total_cost_basis: number
  total_return_pct: number
  cash_balance: number
  holdings_analysis: HoldingAnalysis[]
  sector_exposure: SectorExposure[]
  risk_metrics: RiskMetrics
  portfolio_score: PortfolioScoreBreakdown
  intelligence_summary: string
}

export interface StressScenario {
  scenario_name: string
  description: string
  projected_loss_pct: number
  projected_loss_value: number
  recovery_estimate_months: number
  per_holding_impact: Record<string, unknown>[]
}

export interface RebalanceAction {
  ticker: string
  current_weight_pct: number
  suggested_weight_pct: number
  action: string
  delta_pct: number
}

export interface BacktestResult {
  strategy_name: string
  cagr_pct: number
  max_drawdown_pct: number
  sharpe_ratio: number
  total_return_pct: number
  rolling_returns: { day: number; return_pct: number }[]
}

// Portfolio CRUD
export async function fetchPortfolios(): Promise<PortfolioData[]> {
  return request<PortfolioData[]>('/api/portfolio')
}

export async function createPortfolio(
  name: string,
  holdings?: PortfolioHolding[],
  cashBalance?: number,
  riskTolerance?: string,
): Promise<PortfolioData> {
  return request<PortfolioData>('/api/portfolio', {
    method: 'POST',
    body: { name, holdings, cash_balance: cashBalance ?? 0, risk_tolerance: riskTolerance ?? 'moderate' },
  })
}

export async function getPortfolio(portfolioId: string): Promise<PortfolioData> {
  return request<PortfolioData>(`/api/portfolio/${portfolioId}`)
}

export async function updatePortfolioHoldings(
  portfolioId: string, addHoldings?: PortfolioHolding[], removeTickers?: string[], cashBalance?: number
): Promise<PortfolioData> {
  return request<PortfolioData>(`/api/portfolio/${portfolioId}`, {
    method: 'PATCH',
    body: { add_holdings: addHoldings, remove_tickers: removeTickers, cash_balance: cashBalance },
  })
}

export async function deletePortfolio(portfolioId: string): Promise<void> {
  await request(`/api/portfolio/${portfolioId}`, { method: 'DELETE' })
}

// Portfolio Analysis
export async function analyzePortfolio(portfolioId: string): Promise<PortfolioAnalysisResult> {
  return request<PortfolioAnalysisResult>(`/api/portfolio/${portfolioId}/analyze`, { method: 'POST' })
}

export async function stressTestPortfolio(portfolioId: string): Promise<StressScenario[]> {
  return request<StressScenario[]>(`/api/portfolio/${portfolioId}/stress-test`, { method: 'POST' })
}

export async function optimizePortfolio(portfolioId: string): Promise<RebalanceAction[]> {
  return request<RebalanceAction[]>(`/api/portfolio/${portfolioId}/optimize`, { method: 'POST' })
}

export async function backtestPortfolio(portfolioId: string): Promise<BacktestResult[]> {
  return request<BacktestResult[]>(`/api/portfolio/${portfolioId}/backtest`, { method: 'POST' })
}
