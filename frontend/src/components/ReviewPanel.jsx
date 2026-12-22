import { useState } from "react";
import { AlertTriangle, ShieldAlert, Info, CheckCircle2 } from "lucide-react";

const SEVERITY_STYLES = {
  high: {
    badge: "bg-rose-500/15 text-rose-300 border-rose-500/30",
    icon: ShieldAlert,
    label: "High",
  },
  medium: {
    badge: "bg-amber-500/15 text-amber-300 border-amber-500/30",
    icon: AlertTriangle,
    label: "Medium",
  },
  low: {
    badge: "bg-sky-500/15 text-sky-300 border-sky-500/30",
    icon: Info,
    label: "Low",
  },
};

export default function ReviewPanel({ review }) {
  const [filter, setFilter] = useState("all");

  const filteredFindings =
    filter === "all"
      ? review.findings
      : review.findings.filter((f) => f.severity === filter);

  const scoreColor =
    review.score >= 85
      ? "text-emerald-400 border-emerald-500/40 bg-emerald-500/10"
      : review.score >= 70
      ? "text-cyan-400 border-cyan-500/40 bg-cyan-500/10"
      : review.score >= 55
      ? "text-amber-400 border-amber-500/40 bg-amber-500/10"
      : "text-rose-400 border-rose-500/40 bg-rose-500/10";

  return (
    <div className="space-y-4">
      {/* Score & Summary */}
      <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-xl bg-surface-950 border border-surface-700/80">
        <div className="flex items-center gap-4">
          <div
            className={`w-16 h-16 rounded-2xl border-2 flex flex-col items-center justify-center ${scoreColor}`}
          >
            <span className="text-xl font-bold leading-none">{review.score}</span>
            <span className="text-[10px] font-semibold uppercase tracking-wide opacity-80">
              Grade {review.grade}
            </span>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white">
              API Production Readiness Score
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Evaluated for input validation, error handling, rate limiting, and auth boundaries.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {["all", "high", "medium", "low"].map((sev) => (
            <button
              key={sev}
              type="button"
              onClick={() => setFilter(sev)}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium capitalize border transition ${
                filter === sev
                  ? "bg-cyan-500/20 border-cyan-400/50 text-cyan-200"
                  : "bg-surface-850 border-surface-700 text-slate-400 hover:text-slate-200"
              }`}
            >
              {sev} (
              {sev === "all" ? review.summary.total : review.summary[sev] || 0})
            </button>
          ))}
        </div>
      </div>

      {/* Findings list */}
      {filteredFindings.length === 0 ? (
        <div className="p-8 text-center rounded-xl bg-surface-950 border border-surface-800 text-slate-400">
          <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto mb-2" />
          <p className="text-sm font-medium text-slate-200">
            No {filter === "all" ? "" : `${filter}-severity `}findings flagged.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredFindings.map((finding) => {
            const style = SEVERITY_STYLES[finding.severity] || SEVERITY_STYLES.low;
            const Icon = style.icon;
            return (
              <div
                key={finding.id}
                className="p-4 rounded-xl bg-surface-950 border border-surface-700/80 space-y-2.5"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5">
                    <Icon className="w-4 h-4 mt-0.5 shrink-0 text-slate-300" />
                    <div>
                      <h4 className="text-sm font-semibold text-white">
                        {finding.title}
                      </h4>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {finding.category}
                        {finding.line ? ` · Line ${finding.line}` : ""}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${style.badge}`}
                  >
                    {style.label}
                  </span>
                </div>

                <p className="text-xs text-slate-300 leading-relaxed">
                  {finding.description}
                </p>

                <div className="text-xs text-cyan-200/90 bg-cyan-500/5 border border-cyan-500/20 rounded-lg px-3 py-2">
                  <span className="font-semibold text-cyan-300">Fix: </span>
                  {finding.recommendation}
                </div>

                {finding.snippet && (
                  <pre className="p-3 rounded-lg bg-surface-900 border border-surface-800 text-slate-200 overflow-x-auto code-surface">
                    <code>{finding.snippet}</code>
                  </pre>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
