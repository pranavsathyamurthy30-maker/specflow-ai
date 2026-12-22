import { Sparkles, PackageCheck, Activity, ShieldCheck } from "lucide-react";

export default function Header({ health, hasResult, exporting, onExportAll }) {
  const isLive = health?.mode === "llm-live";

  return (
    <header className="border-b border-surface-700/80 bg-surface-900/90 backdrop-blur sticky top-0 z-30">
      <div className="max-w-[1600px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-cyan-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-cyan-900/30 shrink-0">
            <Sparkles className="w-5 h-5 text-white" />
          </div>
          <div className="min-w-0">
            <h1 className="text-base sm:text-lg font-bold tracking-tight text-white truncate">
              SpecFlow <span className="text-cyan-400">AI</span>
            </h1>
            <p className="text-[11px] text-slate-400 truncate hidden sm:block">
              API Analyzer &amp; Interactive Test / OpenAPI Studio
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 sm:gap-3">
          <div
            className={`hidden md:flex items-center gap-2 px-3 py-1.5 rounded-full border text-xs font-medium ${
              isLive
                ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                : "bg-amber-500/10 border-amber-500/30 text-amber-300"
            }`}
            title={
              isLive
                ? `Connected to ${health.provider} (${health.model || "default"})`
                : "No LLM API key detected — running deterministic static AST analyzer"
            }
          >
            {isLive ? (
              <ShieldCheck className="w-3.5 h-3.5" />
            ) : (
              <Activity className="w-3.5 h-3.5" />
            )}
            <span>
              {isLive
                ? `Live LLM · ${health.provider.toUpperCase()}`
                : "Demo Mode · Static Engine"}
            </span>
          </div>

          <button
            type="button"
            onClick={onExportAll}
            disabled={!hasResult || exporting}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold bg-cyan-500 hover:bg-cyan-400 text-slate-950 transition disabled:opacity-40 disabled:cursor-not-allowed shadow-sm"
          >
            <PackageCheck className="w-4 h-4" />
            <span>{exporting ? "Packing ZIP..." : "One-Click Export"}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
