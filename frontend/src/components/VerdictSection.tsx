import type { VerdictData } from '../mockData'

interface VerdictSectionProps {
  verdict: VerdictData
}

const VERDICT_THEMES: Record<string, { bg: string; text: string; border: string; glow: string }> = {
  BUY: { bg: 'bg-bull/20', text: 'text-bull-light', border: 'border-bull/30', glow: 'shadow-bull/20' },
  HOLD: { bg: 'bg-amber-500/10', text: 'text-amber-400', border: 'border-amber-500/20', glow: 'shadow-amber-500/10' },
  SELL: { bg: 'bg-bear/20', text: 'text-bear-light', border: 'border-bear/30', glow: 'shadow-bear/20' },
}

export default function VerdictSection({ verdict }: VerdictSectionProps) {
  const theme = VERDICT_THEMES[verdict.verdict] ?? { bg: 'bg-navy-800', text: 'text-white', border: 'border-navy-700', glow: '' }

  return (
    <section className="glass-card overflow-hidden border-white/5 bg-accent-500/5">
      <div className="flex flex-col md:flex-row items-stretch">
        {/* Main Verdict Badge */}
        <div className={`flex flex-col justify-center items-center px-12 py-10 md:border-r border-white/5 ${theme.bg}`}>
          <span className="text-[10px] font-black uppercase tracking-[0.3em] text-white/40 mb-2">Final Verdict</span>
          <div className={`text-5xl font-black tracking-tighter ${theme.text} drop-shadow-lg`}>
            {verdict.verdict}
          </div>
          <div className="mt-4 flex items-center gap-2 rounded-full bg-black/20 px-4 py-1.5 text-[10px] font-bold uppercase tracking-widest text-white/60">
            Confidence: {verdict.confidence_score}%
          </div>
        </div>

        {/* Details & Reasoning */}
        <div className="flex-1 p-10">
          <div className="mb-6">
            <h3 className="text-xs font-black uppercase tracking-widest text-navy-400 mb-4">Core Reasoning</h3>
            {verdict.justification?.length > 0 ? (
              <ul className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-3">
                {verdict.justification.map((j, i) => (
                  <li key={i} className="flex items-start gap-3">
                    <svg className={`h-4 w-4 shrink-0 mt-0.5 ${theme.text}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                    </svg>
                    <span className="text-sm font-medium leading-normal text-slate-300">{j}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm italic text-navy-500">No specific justifications provided.</p>
            )}
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-6 mt-6 border-t border-white/5">
            <div>
              <h4 className="text-[10px] font-black uppercase tracking-widest text-navy-500 mb-1">Assessment Basis</h4>
              <p className="text-xs font-medium text-navy-400 opacity-60 leading-relaxed">{verdict.confidence_basis}</p>
            </div>
            <div className="max-w-[200px] text-[10px] leading-relaxed italic text-navy-600">
              * Disclaimer: Not financial advice. Decision support only.
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
