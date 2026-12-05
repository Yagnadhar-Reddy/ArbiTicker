import {
  LineChart,
  Line,
  Tooltip,
  ResponsiveContainer,
} from 'recharts'
import type { QuantData } from '../mockData'
import { mockPriceHistory } from '../mockData'

interface QuantSectionProps {
  quant: QuantData
}

function num(v: number | string): number | null {
  if (typeof v === 'number' && !Number.isNaN(v)) return v
  if (typeof v === 'string' && v !== 'N/A') {
    const n = parseFloat(v)
    return Number.isNaN(n) ? null : n
  }
  return null
}

export default function QuantSection({ quant }: QuantSectionProps) {
  const price = num(quant.current_price) ?? 0
  const priceHistory = mockPriceHistory(price)

  const rev = num(quant.revenue_growth_yoy_pct)
  const eps = num(quant.eps_growth_pct)

  const pe = num(quant.pe_ratio)
  const cap = num(quant.market_cap)
  const ret30 = num(quant.return_30d_pct)

  return (
    <section className="glass-card p-8 border-white/5 bg-navy-900/40">
      <div className="flex flex-col lg:flex-row gap-8">

        {/* Left: Key Metrics Grid */}
        <div className="lg:w-1/3 flex flex-col gap-6">
          <div className="flex items-center gap-2 mb-2">
            <div className="h-1 w-8 rounded-full bg-accent-500" />
            <h2 className="text-xs font-black uppercase tracking-[0.2em] text-navy-400">Quantitative Pulse</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-2xl border border-white/5 bg-white/5 p-5 transition-all hover:bg-white/10">
              <p className="text-[10px] font-bold uppercase tracking-wider text-navy-500 mb-1">Price-to-Earnings</p>
              <div className="flex items-baseline gap-1">
                <p className="text-2xl font-black text-white">{pe != null ? pe.toFixed(1) : 'N/A'}</p>
                <span className="text-[10px] font-medium text-navy-500">x</span>
              </div>
            </div>

            <div className="rounded-2xl border border-white/5 bg-white/5 p-5 transition-all hover:bg-white/10">
              <p className="text-[10px] font-bold uppercase tracking-wider text-navy-500 mb-1">Market Capitalization</p>
              <div className="flex items-baseline gap-1">
                <p className="text-2xl font-black text-white">{cap != null ? `${(cap / 1e9).toFixed(1)}B` : 'N/A'}</p>
                <span className="text-[10px] font-medium text-navy-500">USD</span>
              </div>
            </div>

            <div className="rounded-2xl border border-white/5 bg-white/5 p-5 transition-all hover:bg-white/10">
              <p className="text-[10px] font-bold uppercase tracking-wider text-navy-500 mb-1">30D Performance</p>
              <p className={`text-2xl font-black ${ret30 != null && ret30 >= 0 ? 'text-bull' : 'text-bear'}`}>
                {ret30 != null ? `${ret30 > 0 ? '+' : ''}${ret30.toFixed(2)}%` : 'N/A'}
              </p>
            </div>

            <div className="rounded-2xl border border-white/5 bg-white/5 p-5 transition-all hover:bg-white/10">
              <p className="text-[10px] font-bold uppercase tracking-wider text-navy-500 mb-1">Momentum (RSI 14)</p>
              <div className="flex items-baseline gap-1">
                <p className={`text-2xl font-black ${(num(quant.technical_indicators?.rsi_14) ?? 50) > 70 ? 'text-accent-400' :
                  (num(quant.technical_indicators?.rsi_14) ?? 50) < 30 ? 'text-emerald-400' : 'text-white'
                  }`}>
                  {num(quant.technical_indicators?.rsi_14)?.toFixed(1) ?? 'N/A'}
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-white/5 bg-white/5 p-5 transition-all hover:bg-white/10">
              <p className="text-[10px] font-bold uppercase tracking-wider text-navy-500 mb-1">Avg Price (SMA 50)</p>
              <div className="flex items-baseline gap-1">
                <p className="text-2xl font-black text-white">
                  ${num(quant.technical_indicators?.sma_50)?.toFixed(0) ?? 'N/A'}
                </p>
              </div>
            </div>
          </div>

          <div className="mt-2 space-y-3">
            <div className="flex justify-between items-center text-[10px] font-bold uppercase tracking-widest text-navy-500">
              <span>Revenue Growth (YoY)</span>
              <span className="text-bull">{rev != null ? `${rev.toFixed(1)}%` : 'N/A'}</span>
            </div>
            <div className="h-1.5 w-full bg-white/5 rounded-full overflow-hidden">
              <div
                className="h-full bg-bull rounded-full transition-all duration-1000"
                style={{ width: `${Math.min(100, Math.max(0, (rev ?? 0) * 2))}%` }}
              />
            </div>
            <div className="flex justify-between items-center text-[10px] font-bold uppercase tracking-widest text-navy-500 mt-4">
              <span>EPS Growth</span>
              <span className="text-accent-400">{eps != null ? `${eps.toFixed(1)}%` : 'N/A'}</span>
            </div>
            <div className="h-1.5 w-full bg-white/5 rounded-full overflow-hidden">
              <div
                className="h-full bg-accent-500 rounded-full transition-all duration-1000"
                style={{ width: `${Math.min(100, Math.max(0, (eps ?? 0) / 2))}%` }}
              />
            </div>
          </div>
        </div>

        {/* Right: Charts Section */}
        <div className="lg:w-2/3 space-y-8">
          <div className="glass-card !shadow-none border-white/5 bg-navy-950/30 p-6 h-[280px]">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-[10px] font-bold uppercase tracking-widest text-navy-500">Price Dynamics (30-Day Trend)</h3>
              <div className="text-[10px] text-navy-600 italic">Synthetic Data Interpolation</div>
            </div>
            <ResponsiveContainer width="100%" height="80%">
              <LineChart data={priceHistory}>
                <defs>
                  <linearGradient id="lineGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <Tooltip
                  contentStyle={{ backgroundColor: '#0f172a', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '12px', fontSize: '10px' }}
                  itemStyle={{ color: '#fff' }}
                />
                <Line
                  type="monotone"
                  dataKey="close"
                  stroke="#6366f1"
                  strokeWidth={3}
                  dot={false}
                  animationDuration={2000}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>

          <div className="flex gap-4">
            <div className="flex-1 glass-card !shadow-none border-white/5 bg-navy-950/30 p-4 text-center">
              <p className="text-[10px] font-bold text-navy-600 uppercase tracking-widest mb-1">52W Range Position</p>
              <div className="relative h-1.5 w-full bg-white/5 rounded-full mt-4 flex items-center">
                <div className="absolute left-0 top-0 h-full w-full bg-gradient-to-r from-bear-dark/40 via-accent-500/20 to-bull-dark/40 opacity-30" />
                <div
                  className="absolute h-4 w-4 rounded-full bg-white border-2 border-accent-500 shadow-lg shadow-accent-500/50 -translate-x-1/2"
                  style={{ left: `${(num(quant.range_52w_position) ?? 0.5) * 100}%` }}
                />
              </div>
              <div className="flex justify-between mt-2 text-[9px] font-bold text-navy-500">
                <span>${num(quant.range_52w_low)?.toFixed(0) || 'L'}</span>
                <span>${num(quant.range_52w_high)?.toFixed(0) || 'H'}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
