import { useRef, useEffect } from 'react'

interface TechnicalPanelProps {
    content?: string
}

export default function TechnicalPanel({ content }: TechnicalPanelProps) {
    const scrollRef = useRef<HTMLDivElement>(null)

    useEffect(() => {
        if (scrollRef.current) {
            scrollRef.current.scrollTop = 0
        }
    }, [content])

    if (!content) return null

    return (
        <div className="glass-card flex flex-col overflow-hidden border-sky-500/20 bg-sky-950/5 h-[400px]">
            <div className="flex items-center gap-3 border-b border-white/5 bg-white/5 px-6 py-4">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-500/20 text-sky-400">
                    <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
                    </svg>
                </div>
                <div>
                    <h3 className="text-xs font-black uppercase tracking-wider text-white">Momentum Signals</h3>
                    <p className="text-[9px] font-bold uppercase tracking-tight text-sky-500/60">Technical Analysis Agent</p>
                </div>
            </div>

            <div
                ref={scrollRef}
                className="flex-1 overflow-y-auto p-6 scrollbar-thin scrollbar-thumb-white/10 scrollbar-track-transparent"
            >
                <div className="prose prose-invert prose-sm max-w-none">
                    {content.split('\n').map((line, i) => {
                        const trimmed = line.trim()
                        if (!trimmed) return <div key={i} className="h-4" />

                        let colorClass = "text-slate-300"
                        if (trimmed.includes('BULLISH')) colorClass = "text-emerald-400 font-bold"
                        if (trimmed.includes('BEARISH')) colorClass = "text-accent-400 font-bold"
                        if (trimmed.includes('NEUTRAL')) colorClass = "text-sky-400 font-bold"

                        return (
                            <p key={i} className={`mb-3 flex items-start gap-3 leading-relaxed ${colorClass}`}>
                                <span className="mt-1.5 h-1.5 w-1.5 flex-shrink-0 rounded-full bg-sky-500/40" />
                                <span>{trimmed.replace(/^- /, '')}</span>
                            </p>
                        )
                    })}
                </div>
            </div>

            <div className="border-t border-white/5 bg-navy-900/50 px-6 py-3">
                <div className="flex items-center justify-between text-[8px] font-bold uppercase tracking-widest text-navy-500">
                    <span>RSI & SMA Analysis</span>
                    <span className="text-sky-500/40">Status: Active</span>
                </div>
            </div>
        </div>
    )
}
