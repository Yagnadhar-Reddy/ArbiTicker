import { useEffect, useState } from 'react'
import { API_BASE, type Profile } from './api'
import Header from './components/Header'
import TickerInput from './components/TickerInput'
import BearPanel from './components/BearPanel'
import BullPanel from './components/BullPanel'
import QuantSection from './components/QuantSection'
import VerdictSection from './components/VerdictSection'
import ProfileSelector from './components/ProfileSelector'
import WatchlistSection from './components/WatchlistSection'
import TechnicalPanel from './components/TechnicalPanel'
import NewsPanel from './components/NewsPanel'
import OverallScoreGauge from './components/OverallScoreGauge'
import PortfolioTerminal from './components/PortfolioTerminal'
import { fetchAnalysis, type AnalysisResult } from './mockData'

export default function App() {
  const [ticker, setTicker] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<AnalysisResult | null>(null)
  const [analyzeError, setAnalyzeError] = useState<string | null>(null)
  const [selectedProfile, setSelectedProfile] = useState<Profile | null>(null)
  const [apiStatus, setApiStatus] = useState<{ groq: boolean; deepseek: boolean; active_provider: string } | null>(null)
  const [appTab, setAppTab] = useState<'market' | 'portfolio'>('market')

  useEffect(() => {
    fetch(`${API_BASE}/api/check-keys`)
      .then(res => res.json())
      .then(setApiStatus)
      .catch(() => console.error('Failed to fetch API status'))
  }, [])

  const handleAnalyze = async (t: string) => {
    setLoading(true)
    setResult(null)
    setAnalyzeError(null)
    setTicker(t)
    try {
      const data = await fetchAnalysis(t)
      setResult(data)
    } catch (e) {
      setAnalyzeError(e instanceof Error ? e.message : 'Analysis failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-navy-950 selection:bg-accent-500/30">
      <Header ticker={ticker} apiStatus={apiStatus} />

      <main className="mx-auto max-w-6xl px-6 py-12">
        {/* API Key Alert */}
        {apiStatus && !apiStatus.groq && !apiStatus.deepseek && (
          <div className="mb-12 glass-card border-bear/20 bg-bear-dark/5 p-8 animate-in fade-in slide-in-from-top-6 duration-700">
            <div className="flex flex-col md:flex-row items-center gap-8">
              <div className="flex-1">
                <h3 className="text-lg font-black text-white uppercase tracking-wider mb-2 flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-bear animate-pulse" />
                  Intelligence Engine Offline
                </h3>
                <p className="text-sm text-slate-400 leading-relaxed">
                  The Rational Engine requires an LLM provider to run deep-reasoning analysis.
                  Configure your <code className="text-accent-400 bg-white/5 px-1.5 py-0.5 rounded">.env</code> file with a
                  Groq or DeepSeek API key to begin.
                </p>
              </div>
              <div className="flex gap-4">
                <a
                  href="https://console.groq.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="glass-button px-6 py-2.5 rounded-xl bg-white/5 border border-white/10 text-[10px] font-black uppercase tracking-widest text-white hover:bg-white/10"
                >
                  Get Groq Key
                </a>
                <a
                  href="https://platform.deepseek.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="glass-button px-6 py-2.5 rounded-xl bg-white/5 border border-white/10 text-[10px] font-black uppercase tracking-widest text-white hover:bg-white/10"
                >
                  Get DeepSeek Key
                </a>
              </div>
            </div>
          </div>
        )}

        {/* App Tab Navigation */}
        <div className="mb-8 flex gap-1 rounded-xl bg-navy-800/50 p-1 border border-white/5">
          <button onClick={() => setAppTab('market')}
            className={`flex-1 rounded-lg px-4 py-3 text-xs font-black uppercase tracking-widest transition-all ${appTab === 'market' ? 'bg-accent-600 text-white shadow-lg shadow-accent-600/20' : 'text-navy-400 hover:text-white hover:bg-white/5'}`}>
            🔎 Market Terminal
          </button>
          <button onClick={() => setAppTab('portfolio')}
            className={`flex-1 rounded-lg px-4 py-3 text-xs font-black uppercase tracking-widest transition-all ${appTab === 'portfolio' ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/20' : 'text-navy-400 hover:text-white hover:bg-white/5'}`}>
            🧠 Portfolio Terminal
          </button>
        </div>

        {appTab === 'portfolio' && <PortfolioTerminal />}

        {appTab === 'market' && <>
          {/* Top Control Bar */}
          <div className="mb-12 grid grid-cols-1 md:grid-cols-2 gap-8 items-start">
            <div className="space-y-6">
              <div className="flex items-center gap-3">
                <div className="h-8 w-1.5 rounded-full bg-accent-500" />
                <h2 className="text-xl font-black tracking-tight text-white uppercase">Market Terminal</h2>
              </div>
              <TickerInput onAnalyze={handleAnalyze} loading={loading} />
            </div>

            <div className="space-y-6">
              <ProfileSelector
                selectedId={selectedProfile?.id ?? null}
                onSelect={setSelectedProfile}
              />
            </div>
          </div>

          {/* Watchlist Section */}
          <div className="mb-12">
            <WatchlistSection
              profile={selectedProfile}
              onProfileUpdate={setSelectedProfile}
              onAnalyzeTicker={(t) => handleAnalyze(t)}
            />
          </div>

          {/* Status Messages */}
          {analyzeError && (
            <div className="mb-8 rounded-2xl border border-bear/20 bg-bear-dark/10 p-6 backdrop-blur-sm animate-in fade-in slide-in-from-top-4 duration-300">
              <div className="flex items-center gap-3 text-bear-light">
                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
                <span className="font-bold text-sm tracking-wide uppercase">Operational Error</span>
              </div>
              <p className="mt-2 text-sm text-slate-400 ml-8">{analyzeError}</p>
            </div>
          )}

          {loading && (
            <div className="glass-card flex flex-col items-center justify-center p-20 animate-pulse">
              <div className="relative mb-6">
                <div className="h-16 w-16 rounded-full border-4 border-accent-500/20" />
                <div className="absolute top-0 h-16 w-16 rounded-full border-4 border-t-accent-500 animate-spin" />
              </div>
              <h3 className="text-sm font-black uppercase tracking-[0.4em] text-accent-400">Synthesizing Intel</h3>
              <p className="mt-2 text-[10px] text-navy-500 font-bold uppercase tracking-widest">Querying Global Markets & Analysts</p>
            </div>
          )}

          {/* Main Analysis Output */}
          {!loading && result && (
            <div className="space-y-8 animate-in fade-in zoom-in-95 duration-700">
              {/* Overall Score Gauge — the hero metric */}
              {result.overall_score && (
                <OverallScoreGauge data={result.overall_score} />
              )}

              <VerdictSection verdict={result.verdict} />

              <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
                <BearPanel content={result.bear_output} />
                <BullPanel content={result.bull_output} />
              </div>

              <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
                <TechnicalPanel content={result.technical_output} />
                <NewsPanel content={result.news_output} news={result.quant_data.news} />
              </div>

              <QuantSection quant={result.quant_data} />
            </div>
          )}

          {/* Empty State */}
          {!loading && !result && !analyzeError && (
            <div className="glass-card p-24 text-center border-white/5 bg-white/5">
              <div className="mx-auto w-16 h-16 rounded-2xl bg-gradient-to-br from-accent-500/20 to-transparent flex items-center justify-center mb-6">
                <svg className="w-8 h-8 text-accent-400/50" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                </svg>
              </div>
              <h3 className="text-lg font-black text-white uppercase tracking-wider mb-2">Engine Standby</h3>
              <p className="text-sm text-navy-500 max-w-sm mx-auto font-medium">Input a market ticker above to initiate multi-agent critical analysis and quantitative synthesis.</p>
            </div>
          )}
        </>}
      </main>

      <footer className="mt-12 py-8 border-t border-white/5 text-center">
        <p className="text-[10px] font-bold text-navy-700 uppercase tracking-[0.5em]">
          Rational Engine &bull; Terminal v2.0
        </p>
      </footer>
    </div>
  )
}
