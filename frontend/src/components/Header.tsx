interface HeaderProps {
  ticker: string | null
  apiStatus: { groq: boolean; deepseek: boolean; active_provider: string } | null
}

export default function Header({ ticker, apiStatus }: HeaderProps) {
  const isConfigured = apiStatus?.groq || apiStatus?.deepseek

  return (
    <header className="sticky top-0 z-50 transition-colors duration-500 backdrop-blur-lg border-b border-white/5 bg-navy-950/80 px-8 py-4">
      <div className="mx-auto flex max-w-6xl items-center justify-between">
        <div className="flex flex-col">
          <h1 className="bg-gradient-to-r from-accent-400 to-accent-200 bg-clip-text text-2xl font-black tracking-tight text-transparent">
            RATIONAL ENGINE
          </h1>
          <div className="flex items-center gap-2 mt-0.5">
            <p className="text-[10px] font-medium uppercase tracking-[0.2em] text-navy-400">
              Intelligent Investment Analysis
            </p>
            {apiStatus && (
              <div className={`flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[8px] font-bold uppercase tracking-widest border ${isConfigured ? 'border-bull/20 bg-bull/5 text-bull-light' : 'border-bear/20 bg-bear/5 text-bear-light'}`}>
                <span className={`h-1 w-1 rounded-full ${isConfigured ? 'bg-bull' : 'bg-bear animate-pulse'}`} />
                {isConfigured ? `API: ${apiStatus.active_provider}` : 'API: MISSING'}
              </div>
            )}
          </div>
        </div>
        <div className="flex items-center gap-4">
          {ticker && (
            <div className="flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-1.5 text-xs font-semibold text-accent-300">
              <span className="h-2 w-2 animate-pulse rounded-full bg-accent-400" />
              Analyzing: {ticker}
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
