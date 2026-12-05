import { useEffect, useRef, useState } from 'react'
import type { Profile, CheckWatchlistResponse, TickerSuggestion } from '../api'
import { checkWatchlist, searchTickers, updateProfileTickers } from '../api'

interface WatchlistSectionProps {
  profile: Profile | null
  onProfileUpdate: (profile: Profile) => void
  onAnalyzeTicker: (ticker: string) => void
}

const VERDICT_COLORS: Record<string, string> = {
  BUY: 'bg-emerald-600 text-white border-emerald-500',
  HOLD: 'bg-amber-600 text-white border-amber-500',
  SELL: 'bg-accent-600 text-white border-accent-500',
}

export default function WatchlistSection({
  profile,
  onProfileUpdate,
  onAnalyzeTicker,
}: WatchlistSectionProps) {
  const [checking, setChecking] = useState(false)
  const [checkResult, setCheckResult] = useState<CheckWatchlistResponse | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [suggestions, setSuggestions] = useState<TickerSuggestion[]>([])
  const [showSuggestions, setShowSuggestions] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  // Clear previous results when switching profile
  useEffect(() => {
    setCheckResult(null)
    setError(null)
  }, [profile?.id])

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

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault()
    const t = query.trim().toUpperCase()
    if (!t || !profile) return
    setError(null)
    try {
      const updated = await updateProfileTickers(profile.id, [t], undefined)
      onProfileUpdate(updated)
      setQuery('')
      setShowSuggestions(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add ticker. Is the backend running?')
    }
  }

  const handleSelect = async (symbol: string) => {
    if (!profile) return
    setQuery('')
    setShowSuggestions(false)
    try {
      const updated = await updateProfileTickers(profile.id, [symbol], undefined)
      onProfileUpdate(updated)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add ticker.')
    }
  }

  const handleRemove = async (ticker: string) => {
    if (!profile) return
    setError(null)
    try {
      const updated = await updateProfileTickers(profile.id, undefined, [ticker])
      onProfileUpdate(updated)
      setCheckResult((prev) =>
        prev
          ? {
            ...prev,
            results: prev.results.filter((r) => r.ticker !== ticker),
            good_to_invest: prev.good_to_invest.filter((t) => t !== ticker),
          }
          : null
      )
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to remove ticker.')
    }
  }

  const handleCheckWatchlist = async () => {
    if (!profile) return
    setChecking(true)
    setCheckResult(null)
    setError(null)
    try {
      const res = await checkWatchlist(profile.id)
      setCheckResult(res)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to check watchlist. Is the backend running?')
    } finally {
      setChecking(false)
    }
  }

  if (!profile) return null

  return (
    <div className="rounded-lg border border-navy-600 bg-navy-800/50 p-4">
      <h2 className="mb-3 text-lg font-semibold text-slate-200">Watchlist</h2>
      <p className="mb-3 text-sm text-navy-400">
        Add tickers to track. The AI will analyze them and notify when any have a <strong>BUY</strong> verdict.
      </p>

      {error && (
        <div className="mb-3 rounded border border-accent-500/80 bg-accent-900/40 px-3 py-2 text-sm text-accent-300">
          {error}
        </div>
      )}

      <form onSubmit={handleAdd} className="mb-4 flex flex-wrap items-end gap-2 relative">
        <div className="min-w-[120px] relative" ref={containerRef}>
          <label className="mb-1 block text-xs text-slate-400 font-bold uppercase tracking-wider">Add ticker</label>
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onFocus={() => query.length >= 2 && setShowSuggestions(true)}
            placeholder="e.g. AAPL, RELIANCE.NS"
            className="w-full rounded border border-navy-600 bg-navy-800 px-3 py-2 text-sm text-white placeholder-navy-400 focus:border-accent-500 focus:outline-none focus:ring-1 focus:ring-accent-500"
            autoComplete="off"
          />

          {showSuggestions && suggestions.length > 0 && (
            <div className="absolute z-[70] mt-1 w-full max-h-[240px] overflow-y-auto rounded-lg border border-white/10 bg-navy-900 shadow-2xl backdrop-blur-xl scrollbar-thin scrollbar-thumb-white/10 scrollbar-track-transparent">
              {suggestions.map((s) => (
                <button
                  key={s.symbol}
                  type="button"
                  onClick={() => handleSelect(s.symbol)}
                  className="flex w-full items-center justify-between px-3 py-2 text-left transition-colors hover:bg-white/5 border-b border-white/5 last:border-0 group"
                >
                  <div className="flex flex-col">
                    <span className="text-xs font-black text-white group-hover:text-accent-400">{s.symbol}</span>
                    <span className="text-[9px] text-navy-400 truncate max-w-[100px] font-medium uppercase tracking-tight">{s.name}</span>
                  </div>
                  <div className="flex flex-col items-end">
                    <span className="text-[8px] font-bold text-navy-500 uppercase tracking-widest bg-white/5 px-1.5 py-0.5 rounded">{s.exchange}</span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
        <button
          type="submit"
          className="rounded bg-accent-600 px-3 py-2 text-sm font-medium text-white hover:bg-accent-500"
        >
          Add
        </button>
      </form>

      {profile.tickers.length > 0 && (
        <>
          <ul className="mb-3 flex flex-wrap gap-2">
            {profile.tickers.map((t) => (
              <li
                key={t}
                className="flex items-center gap-1 rounded bg-navy-700 px-2 py-1 text-sm text-slate-200"
              >
                <button
                  type="button"
                  onClick={() => onAnalyzeTicker(t)}
                  className="font-medium hover:text-sky-400 hover:underline"
                >
                  {t}
                </button>
                <button
                  type="button"
                  onClick={() => handleRemove(t)}
                  className="ml-1 text-navy-400 hover:text-accent-400"
                  aria-label={`Remove ${t}`}
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
          <button
            type="button"
            onClick={handleCheckWatchlist}
            disabled={checking}
            className="rounded bg-accent-600 px-4 py-2 text-sm font-medium text-white hover:bg-accent-500 disabled:opacity-50"
          >
            {checking ? 'Checking watchlist…' : 'Check watchlist (run AI analysis)'}
          </button>
        </>
      )}

      {checkResult && (
        <div className="mt-4 space-y-3 border-t border-navy-600 pt-4">
          {checkResult.good_to_invest.length > 0 && (
            <div className="rounded-lg border-2 border-accent-600 bg-accent-900/30 p-4">
              <h3 className="mb-2 font-semibold text-accent-300">
                Good time to invest (BUY verdict)
              </h3>
              <p className="text-sm text-slate-200">
                The engine suggests these tickers may be a good time to consider:{' '}
                <strong className="text-accent-300">
                  {checkResult.good_to_invest.join(', ')}
                </strong>
              </p>
              <p className="mt-2 text-xs text-navy-400">
                Click a ticker above to see full analysis. This is decision support only, not financial advice.
              </p>
            </div>
          )}
          {checkResult.results.length > 0 && (
            <div>
              <h3 className="mb-2 text-sm font-medium text-navy-400">All results</h3>
              <ul className="space-y-2">
                {checkResult.results.map((r) => (
                  <li
                    key={r.ticker}
                    className="flex flex-wrap items-center gap-2 rounded border border-navy-600 bg-navy-800/80 px-3 py-2 text-sm"
                  >
                    <button
                      type="button"
                      onClick={() => onAnalyzeTicker(r.ticker)}
                      className="font-medium text-accent-400 hover:underline"
                    >
                      {r.ticker}
                    </button>
                    <span
                      className={`rounded border px-2 py-0.5 text-xs font-medium ${VERDICT_COLORS[r.verdict] ?? 'bg-navy-600'
                        }`}
                    >
                      {r.verdict}
                    </span>
                    <span className="text-navy-400">({r.confidence_score})</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
