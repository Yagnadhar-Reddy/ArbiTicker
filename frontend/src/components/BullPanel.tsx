interface BullPanelProps {
  content: string
}

/** Renders Bull (Growth Advocate) output with green accent and clean bullets. */
export default function BullPanel({ content }: BullPanelProps) {
  const paragraphs = content.split(/\n\n+/).filter(Boolean)

  return (
    <section className="glass-card overflow-hidden border-bull/20 bg-bull-dark/10">
      <div className="flex items-center gap-3 border-b border-white/5 bg-bull-dark/20 px-6 py-4">
        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-bull/20 text-bull">
          <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
          </svg>
        </div>
        <div>
          <h2 className="text-sm font-black uppercase tracking-widest text-bull-light">
            Growth Thesis
          </h2>
          <p className="text-[10px] font-medium text-bull/60">Expansionary Narrative & Potential</p>
        </div>
      </div>
      <div className="p-6">
        <div className="space-y-4 text-sm font-medium leading-relaxed text-slate-300">
          {paragraphs.map((p, i) => (
            <p key={i} className="relative pl-4 border-l-2 border-bull/20">{p.trim()}</p>
          ))}
        </div>
      </div>
    </section>
  )
}
