interface BearPanelProps {
  content: string
}

/** Renders Bear (Risk Analyst) output with red accent and clean bullets. */
export default function BearPanel({ content }: BearPanelProps) {
  const lines = content.split('\n').filter(Boolean)

  return (
    <section className="glass-card overflow-hidden border-bear/20 bg-bear-dark/10">
      <div className="flex items-center gap-3 border-b border-white/5 bg-bear-dark/20 px-6 py-4">
        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-bear/20 text-bear">
          <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 17h8m0 0V9m0 8l-8-8-4 4-6-6" />
          </svg>
        </div>
        <div>
          <h2 className="text-sm font-black uppercase tracking-widest text-bear-light">
            Risk Assessment
          </h2>
          <p className="text-[10px] font-medium text-bear/60">Bearish Outlook & Vulnerabilities</p>
        </div>
      </div>
      <div className="p-6">
        <ul className="space-y-4">
          {lines.map((line, i) => {
            const text = line.replace(/^\s*[\*\+\-\u2022]\s*/, '').trim()
            if (!text) return null
            return (
              <li key={i} className="flex items-start gap-4">
                <div className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-bear/40" />
                <span className="text-sm font-medium leading-relaxed text-slate-300">
                  {text}
                </span>
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}
