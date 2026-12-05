import { useState, useEffect } from 'react'
import {
    type PortfolioData, type PortfolioAnalysisResult, type StressScenario,
    type RebalanceAction, type BacktestResult,
    fetchPortfolios, createPortfolio, updatePortfolioHoldings, deletePortfolio,
    analyzePortfolio, stressTestPortfolio, optimizePortfolio, backtestPortfolio,
} from '../api'
import { PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, LineChart, Line } from 'recharts'

const COLORS = ['#06d6a0', '#118ab2', '#ffd166', '#ef476f', '#073b4c', '#8338ec', '#ff006e', '#3a86ff']

export default function PortfolioTerminal() {
    const [portfolios, setPortfolios] = useState<PortfolioData[]>([])
    const [selected, setSelected] = useState<PortfolioData | null>(null)
    const [analysis, setAnalysis] = useState<PortfolioAnalysisResult | null>(null)
    const [stressResults, setStressResults] = useState<StressScenario[] | null>(null)
    const [rebalanceActions, setRebalanceActions] = useState<RebalanceAction[] | null>(null)
    const [backtestResults, setBacktestResults] = useState<BacktestResult[] | null>(null)
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [newName, setNewName] = useState('')
    const [addTicker, setAddTicker] = useState('')
    const [addQty, setAddQty] = useState('')
    const [addPrice, setAddPrice] = useState('')
    const [activeTab, setActiveTab] = useState<'overview' | 'risk' | 'stress' | 'optimize' | 'backtest'>('overview')

    useEffect(() => { fetchPortfolios().then(setPortfolios).catch(() => { }) }, [])

    const handleCreate = async () => {
        if (!newName.trim()) return
        try {
            const p = await createPortfolio(newName.trim())
            setPortfolios(prev => [...prev, p])
            setNewName('')
            setSelected(p)
        } catch { setError('Failed to create portfolio') }
    }

    const handleAddHolding = async () => {
        if (!selected || !addTicker.trim()) return
        try {
            const updated = await updatePortfolioHoldings(selected.id, [{
                ticker: addTicker.trim().toUpperCase(),
                quantity: parseFloat(addQty) || 0,
                avg_price: parseFloat(addPrice) || 0,
            }])
            setSelected(updated)
            setPortfolios(prev => prev.map(p => p.id === updated.id ? updated : p))
            setAddTicker(''); setAddQty(''); setAddPrice('')
        } catch { setError('Failed to add holding') }
    }

    const handleRemoveHolding = async (ticker: string) => {
        if (!selected) return
        try {
            const updated = await updatePortfolioHoldings(selected.id, undefined, [ticker])
            setSelected(updated)
            setPortfolios(prev => prev.map(p => p.id === updated.id ? updated : p))
        } catch { setError('Failed to remove holding') }
    }

    const handleAnalyze = async () => {
        if (!selected) return
        setLoading(true); setError(null); setAnalysis(null)
        setStressResults(null); setRebalanceActions(null); setBacktestResults(null)
        try {
            const result = await analyzePortfolio(selected.id)
            setAnalysis(result)
        } catch (e) { setError(e instanceof Error ? e.message : 'Analysis failed') }
        finally { setLoading(false) }
    }

    const handleStressTest = async () => {
        if (!selected) return
        setLoading(true); setError(null)
        try { setStressResults(await stressTestPortfolio(selected.id)) }
        catch (e) { setError(e instanceof Error ? e.message : 'Stress test failed') }
        finally { setLoading(false) }
    }

    const handleOptimize = async () => {
        if (!selected) return
        setLoading(true); setError(null)
        try { setRebalanceActions(await optimizePortfolio(selected.id)) }
        catch (e) { setError(e instanceof Error ? e.message : 'Optimization failed') }
        finally { setLoading(false) }
    }

    const handleBacktest = async () => {
        if (!selected) return
        setLoading(true); setError(null)
        try { setBacktestResults(await backtestPortfolio(selected.id)) }
        catch (e) { setError(e instanceof Error ? e.message : 'Backtest failed') }
        finally { setLoading(false) }
    }

    const handleDelete = async () => {
        if (!selected) return
        try {
            await deletePortfolio(selected.id)
            setPortfolios(prev => prev.filter(p => p.id !== selected.id))
            setSelected(null)
            setAnalysis(null)
            setStressResults(null)
            setRebalanceActions(null)
            setBacktestResults(null)
            setActiveTab('overview')
        } catch { setError('Failed to delete') }
    }

    const scoreColor = (score: number) => score >= 65 ? '#06d6a0' : score >= 45 ? '#ffd166' : '#ef476f'

    return (
        <div className="space-y-8">
            {/* Portfolio Selector */}
            <div className="glass-card p-6">
                <div className="flex items-center gap-3 mb-4">
                    <div className="h-8 w-1.5 rounded-full bg-emerald-500" />
                    <h2 className="text-xl font-black tracking-tight text-white uppercase">Portfolio Terminal</h2>
                </div>

                <div className="flex flex-wrap gap-4 items-end mb-4">
                    <div className="flex-1 min-w-[200px]">
                        <label className="mb-1 block text-xs text-slate-400 font-bold uppercase tracking-wider">Select Portfolio</label>
                        <select
                            value={selected?.id ?? ''}
                            onChange={e => {
                                const p = portfolios.find(x => x.id === e.target.value)
                                setSelected(p ?? null)
                                setAnalysis(null)
                                setStressResults(null)
                                setRebalanceActions(null)
                                setBacktestResults(null)
                                setError(null)
                                setActiveTab('overview')
                            }}
                            className="w-full rounded border border-navy-600 bg-navy-800 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
                        >
                            <option value="">— Select —</option>
                            {portfolios.map(p => <option key={p.id} value={p.id}>{p.name} ({(p.holdings || []).length} holdings)</option>)}
                        </select>
                    </div>
                    <div className="flex gap-2 items-end">
                        <input type="text" value={newName} onChange={e => setNewName(e.target.value)} placeholder="New portfolio name"
                            className="rounded border border-navy-600 bg-navy-800 px-3 py-2 text-sm text-white placeholder-navy-400 focus:border-emerald-500 focus:outline-none" />
                        <button onClick={handleCreate} className="rounded bg-emerald-600 px-4 py-2 text-sm font-bold text-white hover:bg-emerald-500 uppercase tracking-wider">Create</button>
                    </div>
                </div>

                {/* Add Holding */}
                {selected && (
                    <div className="border-t border-white/5 pt-4">
                        <h3 className="text-xs font-black text-slate-400 uppercase tracking-wider mb-2">Holdings</h3>
                        <div className="flex flex-wrap gap-2 mb-3">
                            {(selected.holdings || []).map(h => (
                                <span key={h.ticker} className="flex items-center gap-1 rounded bg-navy-700 px-2 py-1 text-sm text-slate-200">
                                    <span className="font-bold">{h.ticker}</span>
                                    <span className="text-navy-400 text-xs">{h.quantity}@${h.avg_price}</span>
                                    <button onClick={() => handleRemoveHolding(h.ticker)} className="ml-1 text-navy-400 hover:text-red-400">×</button>
                                </span>
                            ))}
                            {(selected.holdings || []).length === 0 && <span className="text-xs text-navy-500">No holdings yet. Add some below.</span>}
                        </div>
                        <div className="flex flex-wrap gap-2 items-end">
                            <input type="text" value={addTicker} onChange={e => setAddTicker(e.target.value)} placeholder="Ticker (e.g. AAPL)"
                                className="w-28 rounded border border-navy-600 bg-navy-800 px-2 py-1.5 text-sm text-white placeholder-navy-400 focus:border-emerald-500 focus:outline-none" />
                            <input type="number" value={addQty} onChange={e => setAddQty(e.target.value)} placeholder="Qty"
                                className="w-20 rounded border border-navy-600 bg-navy-800 px-2 py-1.5 text-sm text-white placeholder-navy-400 focus:border-emerald-500 focus:outline-none" />
                            <input type="number" value={addPrice} onChange={e => setAddPrice(e.target.value)} placeholder="Avg Price"
                                className="w-28 rounded border border-navy-600 bg-navy-800 px-2 py-1.5 text-sm text-white placeholder-navy-400 focus:border-emerald-500 focus:outline-none" />
                            <button onClick={handleAddHolding} className="rounded bg-emerald-600 px-3 py-1.5 text-sm font-bold text-white hover:bg-emerald-500">Add</button>
                        </div>
                        <div className="flex gap-2 mt-4">
                            <button onClick={handleAnalyze} disabled={loading || (selected.holdings || []).length === 0}
                                className="rounded bg-accent-600 px-4 py-2 text-sm font-bold text-white hover:bg-accent-500 disabled:opacity-50 uppercase tracking-wider">
                                {loading ? 'Analyzing…' : '🧠 Analyze Portfolio'}
                            </button>
                            <button onClick={handleDelete} className="rounded border border-red-500/30 px-3 py-2 text-xs font-bold text-red-400 hover:bg-red-500/10 uppercase tracking-wider">Delete</button>
                        </div>
                    </div>
                )}
            </div>

            {error && (
                <div className="rounded-2xl border border-red-500/20 bg-red-900/10 p-4 text-sm text-red-300">{error}</div>
            )}

            {loading && (
                <div className="glass-card flex flex-col items-center justify-center p-16 animate-pulse">
                    <div className="relative mb-4">
                        <div className="h-12 w-12 rounded-full border-4 border-emerald-500/20" />
                        <div className="absolute top-0 h-12 w-12 rounded-full border-4 border-t-emerald-500 animate-spin" />
                    </div>
                    <h3 className="text-sm font-black uppercase tracking-[0.4em] text-emerald-400">Computing Intelligence</h3>
                    <p className="mt-1 text-[10px] text-navy-500 font-bold uppercase tracking-widest">Risk Engine · Covariance Matrix · Scoring</p>
                </div>
            )}

            {/* Analysis Results */}
            {analysis && !loading && (
                <div className="space-y-6 animate-in fade-in zoom-in-95 duration-700">
                    {/* Top Row — Key Metrics */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                        <MetricCard label="Total Value" value={`$${analysis.total_value.toLocaleString()}`} />
                        <MetricCard label="Total Return" value={`${analysis.total_return_pct >= 0 ? '+' : ''}${analysis.total_return_pct}%`}
                            color={analysis.total_return_pct >= 0 ? '#06d6a0' : '#ef476f'} />
                        <MetricCard label="Portfolio Score" value={`${analysis.portfolio_score.composite_score}`}
                            subtitle={analysis.portfolio_score.label} color={scoreColor(analysis.portfolio_score.composite_score)} />
                        <MetricCard label="Risk Level" value={analysis.risk_metrics.portfolio_volatility > 0.35 ? 'HIGH' : analysis.risk_metrics.portfolio_volatility > 0.2 ? 'MODERATE' : 'LOW'}
                            color={analysis.risk_metrics.portfolio_volatility > 0.35 ? '#ef476f' : analysis.risk_metrics.portfolio_volatility > 0.2 ? '#ffd166' : '#06d6a0'} />
                    </div>

                    {/* Tab Navigation */}
                    <div className="flex gap-1 rounded-xl bg-navy-800/50 p-1 border border-white/5">
                        {(['overview', 'risk', 'stress', 'optimize', 'backtest'] as const).map(tab => (
                            <button key={tab} onClick={() => { setActiveTab(tab); if (tab === 'stress' && !stressResults) handleStressTest(); if (tab === 'optimize' && !rebalanceActions) handleOptimize(); if (tab === 'backtest' && !backtestResults) handleBacktest(); }}
                                className={`flex-1 rounded-lg px-3 py-2 text-[10px] font-black uppercase tracking-widest transition-all ${activeTab === tab ? 'bg-emerald-600 text-white' : 'text-navy-400 hover:text-white hover:bg-white/5'}`}>
                                {tab === 'overview' ? '📊 Overview' : tab === 'risk' ? '🛡 Risk' : tab === 'stress' ? '⚡ Stress Test' : tab === 'optimize' ? '🎯 Optimize' : '📈 Backtest'}
                            </button>
                        ))}
                    </div>

                    {/* Tab Content */}
                    {activeTab === 'overview' && (
                        <div className="space-y-6">
                            {/* Score Breakdown */}
                            <div className="glass-card p-6">
                                <h3 className="text-xs font-black text-slate-400 uppercase tracking-wider mb-4">Portfolio Score Breakdown</h3>
                                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                    <ScoreBar label="Quality" value={analysis.portfolio_score.quality_score} weight="40%" />
                                    <ScoreBar label="Diversification" value={analysis.portfolio_score.diversification_score} weight="20%" />
                                    <ScoreBar label="Risk" value={analysis.portfolio_score.risk_score} weight="20%" />
                                    <ScoreBar label="Momentum" value={analysis.portfolio_score.momentum_score} weight="20%" />
                                </div>
                            </div>

                            {/* Allocation & Sector */}
                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                                <div className="glass-card p-6">
                                    <h3 className="text-xs font-black text-slate-400 uppercase tracking-wider mb-4">Holdings Allocation</h3>
                                    <ResponsiveContainer width="100%" height={250}>
                                        <PieChart>
                                            <Pie data={analysis.holdings_analysis.map(h => ({ name: h.ticker, value: h.weight_pct }))}
                                                cx="50%" cy="50%" outerRadius={90} innerRadius={50} dataKey="value" stroke="none">
                                                {analysis.holdings_analysis.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                                            </Pie>
                                            <Tooltip contentStyle={{ background: '#0d1b2a', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px', color: '#fff' }} />
                                        </PieChart>
                                    </ResponsiveContainer>
                                    <div className="flex flex-wrap gap-2 mt-2 justify-center">
                                        {analysis.holdings_analysis.map((h, i) => (
                                            <span key={h.ticker} className="flex items-center gap-1 text-xs text-slate-300">
                                                <span className="w-2 h-2 rounded-full" style={{ background: COLORS[i % COLORS.length] }} />
                                                {h.ticker} ({h.weight_pct}%)
                                            </span>
                                        ))}
                                    </div>
                                </div>

                                <div className="glass-card p-6">
                                    <h3 className="text-xs font-black text-slate-400 uppercase tracking-wider mb-4">Sector Exposure</h3>
                                    <ResponsiveContainer width="100%" height={250}>
                                        <BarChart data={analysis.sector_exposure} layout="vertical">
                                            <XAxis type="number" domain={[0, 100]} tick={{ fill: '#64748b', fontSize: 10 }} />
                                            <YAxis type="category" dataKey="sector" tick={{ fill: '#94a3b8', fontSize: 10 }} width={100} />
                                            <Tooltip contentStyle={{ background: '#0d1b2a', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px', color: '#fff' }} />
                                            <Bar dataKey="weight_pct" radius={[0, 4, 4, 0]}>
                                                {analysis.sector_exposure.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                                            </Bar>
                                        </BarChart>
                                    </ResponsiveContainer>
                                </div>
                            </div>

                            {/* Holdings Table */}
                            <div className="glass-card p-6 overflow-x-auto">
                                <h3 className="text-xs font-black text-slate-400 uppercase tracking-wider mb-4">Holdings Detail</h3>
                                <table className="w-full text-sm">
                                    <thead>
                                        <tr className="text-[10px] font-bold text-navy-400 uppercase tracking-wider border-b border-white/5">
                                            <th className="py-2 text-left">Ticker</th><th className="py-2 text-right">Price</th><th className="py-2 text-right">Value</th>
                                            <th className="py-2 text-right">P&L</th><th className="py-2 text-right">Weight</th><th className="py-2 text-right">Score</th><th className="py-2 text-left">Sector</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {analysis.holdings_analysis.map(h => (
                                            <tr key={h.ticker} className="border-b border-white/5 hover:bg-white/5 transition-colors">
                                                <td className="py-2 font-bold text-white">{h.ticker}</td>
                                                <td className="py-2 text-right text-slate-300">${h.current_price.toFixed(2)}</td>
                                                <td className="py-2 text-right text-slate-300">${h.current_value.toLocaleString()}</td>
                                                <td className={`py-2 text-right font-medium ${h.pnl >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>{h.pnl >= 0 ? '+' : ''}{h.pnl_pct.toFixed(1)}%</td>
                                                <td className="py-2 text-right text-slate-300">{h.weight_pct.toFixed(1)}%</td>
                                                <td className="py-2 text-right"><span className="px-2 py-0.5 rounded text-xs font-bold" style={{ background: `${scoreColor(h.stock_score)}20`, color: scoreColor(h.stock_score) }}>{h.stock_score}</span></td>
                                                <td className="py-2 text-slate-400 text-xs">{h.sector}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>

                            {/* Intelligence Summary */}
                            {analysis.intelligence_summary && (
                                <div className="glass-card p-6 border-emerald-500/20">
                                    <h3 className="text-xs font-black text-emerald-400 uppercase tracking-wider mb-3">🧠 Intelligence Summary</h3>
                                    <p className="text-sm text-slate-300 leading-relaxed whitespace-pre-wrap">{analysis.intelligence_summary}</p>
                                </div>
                            )}
                        </div>
                    )}

                    {activeTab === 'risk' && (
                        <div className="space-y-6">
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                <MetricCard label="Volatility (σ)" value={`${(analysis.risk_metrics.portfolio_volatility * 100).toFixed(1)}%`}
                                    color={analysis.risk_metrics.portfolio_volatility > 0.35 ? '#ef476f' : '#06d6a0'} />
                                <MetricCard label="Beta (β)" value={analysis.risk_metrics.portfolio_beta.toFixed(2)}
                                    color={analysis.risk_metrics.portfolio_beta > 1.2 ? '#ef476f' : '#06d6a0'} />
                                <MetricCard label="Sharpe Ratio" value={analysis.risk_metrics.sharpe_ratio.toFixed(2)}
                                    color={analysis.risk_metrics.sharpe_ratio > 1 ? '#06d6a0' : analysis.risk_metrics.sharpe_ratio > 0 ? '#ffd166' : '#ef476f'} />
                                <MetricCard label="Max Drawdown" value={`${analysis.risk_metrics.max_drawdown_pct.toFixed(1)}%`}
                                    color={Math.abs(analysis.risk_metrics.max_drawdown_pct) > 20 ? '#ef476f' : '#ffd166'} />
                            </div>
                            <div className="glass-card p-6">
                                <h3 className="text-xs font-black text-slate-400 uppercase tracking-wider mb-2">Concentration (HHI)</h3>
                                <div className="flex items-center gap-4">
                                    <div className="flex-1 h-3 rounded-full bg-navy-700 overflow-hidden">
                                        <div className="h-full rounded-full transition-all" style={{
                                            width: `${Math.min(100, analysis.risk_metrics.concentration_hhi * 100)}%`,
                                            background: analysis.risk_metrics.concentration_hhi > 0.25 ? '#ef476f' : analysis.risk_metrics.concentration_hhi > 0.15 ? '#ffd166' : '#06d6a0',
                                        }} />
                                    </div>
                                    <span className="text-sm font-bold text-white">{(analysis.risk_metrics.concentration_hhi * 100).toFixed(0)}%</span>
                                </div>
                                <p className="text-[10px] text-navy-500 mt-1">{analysis.risk_metrics.concentration_hhi > 0.25 ? 'Highly concentrated — diversification needed' : analysis.risk_metrics.concentration_hhi > 0.15 ? 'Moderately concentrated' : 'Well diversified'}</p>
                            </div>
                            {/* Correlation Heatmap */}
                            {Object.keys(analysis.risk_metrics.correlation_matrix).length > 0 && (
                                <div className="glass-card p-6">
                                    <h3 className="text-xs font-black text-slate-400 uppercase tracking-wider mb-4">Correlation Heatmap</h3>
                                    <CorrelationHeatmap matrix={analysis.risk_metrics.correlation_matrix} />
                                </div>
                            )}
                        </div>
                    )}

                    {activeTab === 'stress' && stressResults && (
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            {stressResults.map(s => (
                                <div key={s.scenario_name} className="glass-card p-6 border-red-500/10">
                                    <h3 className="text-xs font-black text-red-400 uppercase tracking-wider mb-2">{s.scenario_name === 'Market Crash' ? '💥' : s.scenario_name === 'Interest Rate Hike' ? '📈' : '🏭'} {s.scenario_name}</h3>
                                    <p className="text-[10px] text-navy-400 mb-3">{s.description}</p>
                                    <div className="text-3xl font-black text-red-400 mb-1">{s.projected_loss_pct.toFixed(1)}%</div>
                                    <div className="text-xs text-slate-400">Loss: ${Math.abs(s.projected_loss_value).toLocaleString()}</div>
                                    <div className="text-xs text-slate-500 mt-1">Est. recovery: ~{s.recovery_estimate_months} months</div>
                                </div>
                            ))}
                        </div>
                    )}

                    {activeTab === 'optimize' && rebalanceActions && (
                        <div className="glass-card p-6">
                            <h3 className="text-xs font-black text-slate-400 uppercase tracking-wider mb-4">Rebalancing Suggestions</h3>
                            {rebalanceActions.length === 0 ? (
                                <p className="text-sm text-navy-400">Portfolio is already near optimal allocation. No changes suggested.</p>
                            ) : (
                                <div className="space-y-2">
                                    {rebalanceActions.map(a => (
                                        <div key={a.ticker} className="flex items-center gap-3 rounded-lg border border-white/5 bg-white/5 px-4 py-3">
                                            <span className="font-bold text-white text-sm w-16">{a.ticker}</span>
                                            <span className={`text-xs font-bold px-2 py-0.5 rounded ${a.action === 'INCREASE' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-red-500/20 text-red-400'}`}>{a.action}</span>
                                            <div className="flex-1 flex items-center gap-2">
                                                <span className="text-xs text-navy-400">{a.current_weight_pct.toFixed(1)}%</span>
                                                <span className="text-navy-500">→</span>
                                                <span className="text-xs text-white font-bold">{a.suggested_weight_pct.toFixed(1)}%</span>
                                            </div>
                                            <span className={`text-sm font-bold ${a.delta_pct > 0 ? 'text-emerald-400' : 'text-red-400'}`}>{a.delta_pct > 0 ? '+' : ''}{a.delta_pct.toFixed(1)}%</span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}

                    {activeTab === 'backtest' && backtestResults && (
                        <div className="space-y-4">
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                {backtestResults.map(b => (
                                    <div key={b.strategy_name} className="glass-card p-6">
                                        <h3 className="text-xs font-black text-accent-400 uppercase tracking-wider mb-3">{b.strategy_name}</h3>
                                        <div className="grid grid-cols-2 gap-3">
                                            <div><span className="text-[9px] text-navy-400 uppercase">CAGR</span><div className={`text-lg font-black ${b.cagr_pct >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>{b.cagr_pct}%</div></div>
                                            <div><span className="text-[9px] text-navy-400 uppercase">Total Return</span><div className={`text-lg font-black ${b.total_return_pct >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>{b.total_return_pct}%</div></div>
                                            <div><span className="text-[9px] text-navy-400 uppercase">Max DD</span><div className="text-lg font-black text-red-400">{b.max_drawdown_pct}%</div></div>
                                            <div><span className="text-[9px] text-navy-400 uppercase">Sharpe</span><div className="text-lg font-black text-white">{b.sharpe_ratio}</div></div>
                                        </div>
                                        {b.rolling_returns.length > 0 && (
                                            <ResponsiveContainer width="100%" height={100} className="mt-3">
                                                <LineChart data={b.rolling_returns}>
                                                    <Line type="monotone" dataKey="return_pct" stroke="#06d6a0" strokeWidth={1.5} dot={false} />
                                                </LineChart>
                                            </ResponsiveContainer>
                                        )}
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            )}
        </div>
    )
}

// ── Sub-components ────────────────────────────────────────────────────────────

function MetricCard({ label, value, subtitle, color }: { label: string; value: string; subtitle?: string; color?: string }) {
    return (
        <div className="glass-card p-4 text-center">
            <div className="text-[9px] font-bold text-navy-400 uppercase tracking-widest mb-1">{label}</div>
            <div className="text-2xl font-black" style={{ color: color || '#fff' }}>{value}</div>
            {subtitle && <div className="text-[10px] font-bold text-navy-500 uppercase mt-0.5">{subtitle}</div>}
        </div>
    )
}

function ScoreBar({ label, value, weight }: { label: string; value: number; weight: string }) {
    const color = value >= 65 ? '#06d6a0' : value >= 45 ? '#ffd166' : '#ef476f'
    return (
        <div>
            <div className="flex justify-between text-[9px] font-bold uppercase tracking-wider mb-1">
                <span className="text-slate-400">{label} <span className="text-navy-500">({weight})</span></span>
                <span style={{ color }}>{value.toFixed(0)}</span>
            </div>
            <div className="h-2 rounded-full bg-navy-700 overflow-hidden">
                <div className="h-full rounded-full transition-all duration-700" style={{ width: `${value}%`, background: color }} />
            </div>
        </div>
    )
}

function CorrelationHeatmap({ matrix }: { matrix: Record<string, Record<string, number>> }) {
    const tickers = Object.keys(matrix)
    const getColor = (v: number) => {
        if (v >= 0.7) return '#ef476f'
        if (v >= 0.4) return '#ffd166'
        if (v >= 0) return '#06d6a0'
        return '#118ab2'
    }
    return (
        <div className="overflow-x-auto">
            <table className="text-[10px]">
                <thead>
                    <tr>
                        <th className="p-1" />
                        {tickers.map(t => <th key={t} className="p-1 text-navy-400 font-bold">{t}</th>)}
                    </tr>
                </thead>
                <tbody>
                    {tickers.map(t1 => (
                        <tr key={t1}>
                            <td className="p-1 text-navy-400 font-bold text-right pr-2">{t1}</td>
                            {tickers.map(t2 => {
                                const val = matrix[t1]?.[t2] ?? 0
                                return (
                                    <td key={t2} className="p-0.5">
                                        <div className="w-10 h-10 rounded flex items-center justify-center text-[9px] font-bold text-white/80"
                                            style={{ background: getColor(val), opacity: Math.max(0.3, Math.abs(val)) }}>
                                            {val.toFixed(2)}
                                        </div>
                                    </td>
                                )
                            })}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    )
}
