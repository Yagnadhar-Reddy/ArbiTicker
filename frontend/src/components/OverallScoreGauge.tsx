import type { OverallScoreData } from '../mockData'

interface OverallScoreGaugeProps {
    data: OverallScoreData
}

const LABEL_COLORS: Record<string, string> = {
    'STRONG BUY': 'text-emerald-400',
    'BUY': 'text-bull-light',
    'HOLD': 'text-amber-400',
    'AVOID': 'text-orange-400',
    'STRONG SELL': 'text-bear-light',
}

const LABEL_BG: Record<string, string> = {
    'STRONG BUY': 'from-emerald-500/30 to-emerald-500/5',
    'BUY': 'from-bull/30 to-bull/5',
    'HOLD': 'from-amber-500/20 to-amber-500/5',
    'AVOID': 'from-orange-500/20 to-orange-500/5',
    'STRONG SELL': 'from-bear/30 to-bear/5',
}

const BREAKDOWN_LABELS: Record<string, string> = {
    quant_fundamentals: 'Quant Fundamentals',
    bear_risk: 'Risk Assessment',
    bull_conviction: 'Bull Conviction',
    technical_signal: 'Technical Signal',
    news_sentiment: 'News Sentiment',
}

const BREAKDOWN_ICONS: Record<string, string> = {
    quant_fundamentals: '📊',
    bear_risk: '🐻',
    bull_conviction: '🐂',
    technical_signal: '📈',
    news_sentiment: '📰',
}

function getScoreColor(score: number): string {
    if (score >= 80) return '#10b981' // emerald
    if (score >= 60) return '#22c55e' // green
    if (score >= 40) return '#f59e0b' // amber
    if (score >= 20) return '#f97316' // orange
    return '#ef4444'                  // red
}

function getBarColor(score: number): string {
    if (score >= 70) return 'bg-emerald-500'
    if (score >= 50) return 'bg-bull'
    if (score >= 40) return 'bg-amber-500'
    if (score >= 25) return 'bg-orange-500'
    return 'bg-bear'
}

export default function OverallScoreGauge({ data }: OverallScoreGaugeProps) {
    const score = data.score
    const label = data.label
    const color = getScoreColor(score)
    const labelColorClass = LABEL_COLORS[label] ?? 'text-white'
    const labelBgClass = LABEL_BG[label] ?? 'from-white/10 to-white/5'

    // SVG arc gauge
    const radius = 80
    const strokeWidth = 12
    const circumference = Math.PI * radius // half circle
    const progress = (score / 100) * circumference

    const breakdownEntries = Object.entries(data.breakdown) as [string, number][]

    return (
        <section className="glass-card overflow-hidden border-white/5 bg-white/[0.02]" id="overall-score-section">
            {/* Header */}
            <div className="px-8 pt-8 pb-2">
                <div className="flex items-center gap-3 mb-1">
                    <div className="h-6 w-1 rounded-full" style={{ backgroundColor: color }} />
                    <h3 className="text-xs font-black uppercase tracking-[0.3em] text-white/50">
                        Overall Score
                    </h3>
                </div>
            </div>

            <div className="flex flex-col lg:flex-row items-center gap-8 px-8 pb-8">
                {/* Gauge */}
                <div className="flex flex-col items-center justify-center min-w-[220px]">
                    <svg width="200" height="120" viewBox="0 0 200 120" className="overflow-visible">
                        {/* Background arc */}
                        <path
                            d={`M 10 110 A ${radius} ${radius} 0 0 1 190 110`}
                            fill="none"
                            stroke="rgba(255,255,255,0.06)"
                            strokeWidth={strokeWidth}
                            strokeLinecap="round"
                        />
                        {/* Progress arc */}
                        <path
                            d={`M 10 110 A ${radius} ${radius} 0 0 1 190 110`}
                            fill="none"
                            stroke={color}
                            strokeWidth={strokeWidth}
                            strokeLinecap="round"
                            strokeDasharray={`${progress} ${circumference}`}
                            style={{
                                filter: `drop-shadow(0 0 8px ${color}40)`,
                                transition: 'stroke-dasharray 1.5s cubic-bezier(0.4, 0, 0.2, 1)',
                            }}
                        />
                        {/* Score text */}
                        <text
                            x="100"
                            y="95"
                            textAnchor="middle"
                            className="font-black"
                            style={{ fill: color, fontSize: '36px', fontFamily: 'inherit' }}
                        >
                            {Math.round(score)}
                        </text>
                        <text
                            x="100"
                            y="75"
                            textAnchor="middle"
                            className="font-bold uppercase"
                            style={{ fill: 'rgba(255,255,255,0.3)', fontSize: '8px', letterSpacing: '0.3em', fontFamily: 'inherit' }}
                        >
                            out of 100
                        </text>
                        {/* Min / Max labels */}
                        <text x="10" y="118" textAnchor="middle" style={{ fill: 'rgba(255,255,255,0.2)', fontSize: '8px', fontFamily: 'inherit' }}>0</text>
                        <text x="190" y="118" textAnchor="middle" style={{ fill: 'rgba(255,255,255,0.2)', fontSize: '8px', fontFamily: 'inherit' }}>100</text>
                    </svg>

                    {/* Label badge */}
                    <div className={`mt-2 px-5 py-2 rounded-xl bg-gradient-to-r ${labelBgClass} border border-white/5`}>
                        <span className={`text-sm font-black tracking-widest uppercase ${labelColorClass}`}>
                            {label}
                        </span>
                    </div>

                    <p className="mt-3 text-[9px] text-white/20 font-bold uppercase tracking-widest text-center">
                        100 = Strong Buy · 0 = Strong Sell
                    </p>
                </div>

                {/* Breakdown bars */}
                <div className="flex-1 w-full space-y-4">
                    <h4 className="text-[10px] font-black uppercase tracking-widest text-white/30 mb-4">
                        Agent Breakdown
                    </h4>
                    {breakdownEntries.map(([key, value]) => (
                        <div key={key} className="group">
                            <div className="flex items-center justify-between mb-1.5">
                                <div className="flex items-center gap-2">
                                    <span className="text-sm">{BREAKDOWN_ICONS[key] ?? '📌'}</span>
                                    <span className="text-xs font-bold text-white/70 group-hover:text-white transition-colors">
                                        {BREAKDOWN_LABELS[key] ?? key}
                                    </span>
                                    <span className="text-[9px] font-bold text-white/20 uppercase">
                                        ({data.weights[key as keyof typeof data.weights]})
                                    </span>
                                </div>
                                <span className="text-xs font-black tabular-nums" style={{ color: getScoreColor(value) }}>
                                    {value}
                                </span>
                            </div>
                            <div className="h-2 rounded-full bg-white/5 overflow-hidden">
                                <div
                                    className={`h-full rounded-full ${getBarColor(value)} transition-all duration-1000 ease-out`}
                                    style={{
                                        width: `${value}%`,
                                        boxShadow: `0 0 12px ${getScoreColor(value)}30`,
                                    }}
                                />
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </section>
    )
}
