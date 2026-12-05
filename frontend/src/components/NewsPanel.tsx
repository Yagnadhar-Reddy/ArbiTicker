import { useRef, useEffect } from 'react'

interface NewsPanelProps {
    content?: string
    news?: { title: string; publisher: string; link: string }[]
}

export default function NewsPanel({ content, news }: NewsPanelProps) {
    const scrollRef = useRef<HTMLDivElement>(null)

    useEffect(() => {
        if (scrollRef.current) {
            scrollRef.current.scrollTop = 0
        }
    }, [content])

    if (!content) return null

    // Parse sentiment score from the "[Score] | [Narrative]" format
    const [scorePart, ...narrativeParts] = content.split('|')
    const score = parseInt(scorePart.replace(/[^0-9]/g, '')) || 50
    const narrative = narrativeParts.join('|').trim()

    const getSentimentColor = (s: number) => {
        if (s >= 70) return 'text-emerald-400'
        if (s <= 30) return 'text-accent-400'
        return 'text-sky-400'
    }

    const getSentimentBg = (s: number) => {
        if (s >= 70) return 'bg-emerald-500/20'
        if (s <= 30) return 'bg-accent-500/20'
        return 'bg-sky-500/20'
    }

    return (
        <div className="glass-card flex flex-col overflow-hidden border-amber-500/20 bg-amber-950/5 h-[400px]">
            <div className="flex items-center justify-between border-b border-white/5 bg-white/5 px-6 py-4">
                <div className="flex items-center gap-3">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/20 text-amber-400">
                        <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 20H5a2 2 0 01-2-2V6a2 2 0 012-2h10a2 2 0 012 2v1m2 13a2 2 0 01-2-2V7m2 13a2 2 0 002-2V9a2 2 0 00-2-2h-2m-4-3H9M7 16h6M7 8h6v4H7V8z" />
                        </svg>
                    </div>
                    <div>
                        <h3 className="text-xs font-black uppercase tracking-wider text-white">Sentiment Pulse</h3>
                        <p className="text-[9px] font-bold uppercase tracking-tight text-amber-500/60">News Intelligence Agent</p>
                    </div>
                </div>
                {!isNaN(score) && (
                    <div className={`flex items-center gap-2 rounded-full px-3 py-1 ${getSentimentBg(score)}`}>
                        <span className={`text-[10px] font-black ${getSentimentColor(score)}`}>{score}%</span>
                    </div>
                )}
            </div>

            <div
                ref={scrollRef}
                className="flex-1 overflow-y-auto p-6 scrollbar-thin scrollbar-thumb-white/10 scrollbar-track-transparent"
            >
                <div className="mb-6 rounded-xl bg-white/5 p-4 border border-white/5">
                    <p className="text-[10px] font-black text-amber-500 uppercase tracking-widest mb-1">Dominant Narrative</p>
                    <p className="text-sm font-medium text-slate-200 leading-relaxed italic">"{narrative}"</p>
                </div>

                <h4 className="text-[9px] font-black text-navy-500 uppercase tracking-widest mb-4">Latest Headlines</h4>
                <div className="space-y-4">
                    {news && news.length > 0 ? (
                        news.map((item, i) => (
                            <a
                                key={i}
                                href={item.link}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="group block rounded-lg border border-white/5 bg-navy-900/50 p-3 transition-all hover:bg-white/5"
                            >
                                <p className="text-xs font-bold text-slate-300 group-hover:text-white transition-colors line-clamp-2 mb-2">{item.title}</p>
                                <div className="flex items-center justify-between">
                                    <span className="text-[8px] font-black text-navy-500 uppercase">{item.publisher}</span>
                                    <svg className="h-3 w-3 text-navy-600 group-hover:translate-x-1 group-hover:text-amber-500 transition-all" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
                                    </svg>
                                </div>
                            </a>
                        ))
                    ) : (
                        <p className="text-xs text-navy-600 italic">No headlines found.</p>
                    )}
                </div>
            </div>

            <div className="border-t border-white/5 bg-navy-900/50 px-6 py-3">
                <div className="flex items-center justify-between text-[8px] font-bold uppercase tracking-widest text-navy-500">
                    <span>Real-time Consensus</span>
                    <span className="text-amber-500/40">Mode: Calibrated</span>
                </div>
            </div>
        </div>
    )
}
