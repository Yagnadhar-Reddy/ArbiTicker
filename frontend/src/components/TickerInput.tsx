import { useState, useRef, useEffect } from 'react'
import { searchTickers, type TickerSuggestion } from '../api'

interface TickerInputProps {
  onAnalyze: (ticker: string) => void
  loading: boolean
}

export default function TickerInput({ onAnalyze, loading }: TickerInputProps) {
  const [query, setQuery] = useState('')
  const [suggestions, setSuggestions] = useState<TickerSuggestion[]>([])
  const [showSuggestions, setShowSuggestions] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const timer = setTimeout(async () => {
      if (query.length >= 2) {
        try {
          const data = await searchTickers(query)
          setSuggestions(data)
          setShowSuggestions(true)
        } catch (e) {
          console.error('Search failed', e)
        }
      } else {
        setSuggestions([])
        setShowSuggestions(false)
      }
    }, 300)

    return () => clearTimeout(timer)
  }, [query])

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setShowSuggestions(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (query.trim()) {
      onAnalyze(query.trim().toUpperCase())
      setShowSuggestions(false)
    }
  }

  const handleSelect = (symbol: string) => {
    setQuery(symbol)
    onAnalyze(symbol)
    setSuggestions([])
    setShowSuggestions(false)
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row items-stretch gap-4 glass-card p-6 border-white/5 bg-white/5 relative">
      <div className="flex-1 relative" ref={containerRef}>
        <label htmlFor="ticker" className="mb-2 block text-[10px] font-bold uppercase tracking-wider text-navy-400 ml-1">
          Stock Identifier
        </label>
        <div className="relative">
          <input
            id="ticker"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onFocus={() => query.length >= 2 && setShowSuggestions(true)}
            placeholder="Search e.g. NVDA, TSLA, RELIANCE.NS"
            className="w-full rounded-xl border border-white/10 bg-navy-950/50 px-5 py-3.5 text-sm font-medium text-white placeholder-navy-500 transition-all focus:border-accent-500/50 focus:outline-none focus:ring-4 focus:ring-accent-500/10"
            disabled={loading}
            autoComplete="off"
          />

          {showSuggestions && suggestions.length > 0 && (
            <div className="absolute z-[60] mt-2 w-full max-h-[320px] overflow-y-auto rounded-xl border border-white/10 bg-navy-900 shadow-2xl backdrop-blur-xl animate-in fade-in slide-in-from-top-2 duration-200 scrollbar-thin scrollbar-thumb-white/10 scrollbar-track-transparent">
              {suggestions.map((s) => (
                <button
                  key={s.symbol}
                  type="button"
                  onClick={() => handleSelect(s.symbol)}
                  className="flex w-full items-center justify-between px-4 py-3 text-left transition-colors hover:bg-white/5 group border-b border-white/5 last:border-0"
                >
                  <div className="flex flex-col">
                    <span className="text-sm font-black text-white group-hover:text-accent-400">{s.symbol}</span>
                    <span className="text-[10px] text-navy-400 truncate max-w-[180px] font-medium uppercase tracking-tight">{s.name}</span>
                  </div>
                  <div className="flex flex-col items-end">
                    <span className="text-[9px] font-bold text-navy-500 uppercase tracking-widest bg-white/5 px-2 py-0.5 rounded">{s.exchange}</span>
                    <span className="text-[8px] text-navy-600 mt-1 uppercase font-bold">{s.type}</span>
                  </div>
                </button>
              ))}
            </div>
          )}

          <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none opacity-20">
            <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </div>
        </div>
        <p className="mt-2 text-[9px] font-medium text-navy-500 uppercase tracking-widest ml-1">
          Tip: Use <span className="text-accent-400">.NS</span> for NSE (e.g. RELIANCE.NS) or <span className="text-accent-400">.BO</span> for BSE.
        </p>
      </div>
      <div className="flex items-end">
        <button
          type="submit"
          disabled={loading || !query.trim()}
          className="glass-button w-full sm:w-auto h-[50px] flex items-center justify-center gap-2 rounded-xl bg-accent-500 px-8 text-sm font-bold text-white hover:bg-accent-400 disabled:bg-navy-800 disabled:text-navy-500 group"
        >
          {loading ? (
            <span className="flex items-center gap-2">
              <svg className="animate-spin h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
              Processing
            </span>
          ) : (
            <>
              Execute Analysis
              <svg className="w-4 h-4 transition-transform group-hover:translate-x-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7l5 5m0 0l-5 5m5-5H6" />
              </svg>
            </>
          )}
        </button>
      </div>
    </form>
  )
}
