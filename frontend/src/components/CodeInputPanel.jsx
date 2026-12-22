import { useRef, useState } from "react";
import { Play, Upload, Code2, Sparkles, Loader2 } from "lucide-react";

const FRAMEWORKS = [
  { value: "auto", label: "Auto-detect" },
  { value: "express", label: "Express.js" },
  { value: "fastapi", label: "FastAPI" },
  { value: "flask", label: "Flask" },
];

export default function CodeInputPanel({
  code,
  setCode,
  framework,
  setFramework,
  apiTitle,
  setApiTitle,
  baseUrl,
  setBaseUrl,
  samples,
  onSelectSample,
  onAnalyze,
  onUploadFile,
  loading,
}) {
  const fileInputRef = useRef(null);
  const [dragging, setDragging] = useState(false);

  const lineCount = Math.max(1, code.split("\n").length);

  const handleDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) onUploadFile(file);
  };

  return (
    <section className="flex flex-col bg-surface-900 border border-surface-700/80 rounded-2xl overflow-hidden shadow-xl min-h-[640px]">
      {/* Panel header */}
      <div className="px-4 py-3 border-b border-surface-700/80 bg-surface-850/70 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
          <Code2 className="w-4 h-4 text-cyan-400" />
          <span>Backend Source Input</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-surface-800 hover:bg-surface-700 border border-surface-700 text-slate-200 transition"
          >
            <Upload className="w-3.5 h-3.5" />
            Upload File
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".js,.mjs,.cjs,.ts,.py,.txt"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onUploadFile(file);
              e.target.value = "";
            }}
          />
        </div>
      </div>

      {/* Controls row */}
      <div className="p-3.5 border-b border-surface-700/70 bg-surface-900 space-y-2.5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <label className="block">
            <span className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">
              Load Sample
            </span>
            <select
              onChange={(e) => onSelectSample(e.target.value)}
              defaultValue=""
              className="mt-1 w-full bg-surface-950 border border-surface-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-100 focus:outline-none focus:ring-2 focus:ring-cyan-500/50"
            >
              <option value="" disabled>
                Choose a sample API...
              </option>
              {samples.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">
              Framework
            </span>
            <select
              value={framework}
              onChange={(e) => setFramework(e.target.value)}
              className="mt-1 w-full bg-surface-950 border border-surface-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-100 focus:outline-none focus:ring-2 focus:ring-cyan-500/50"
            >
              {FRAMEWORKS.map((f) => (
                <option key={f.value} value={f.value}>
                  {f.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <input
            type="text"
            value={apiTitle}
            onChange={(e) => setApiTitle(e.target.value)}
            placeholder="API Title (e.g. Order Management API)"
            className="bg-surface-950 border border-surface-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/50"
          />
          <input
            type="text"
            value={baseUrl}
            onChange={(e) => setBaseUrl(e.target.value)}
            placeholder="Base URL (e.g. http://localhost:4000)"
            className="bg-surface-950 border border-surface-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/50"
          />
        </div>
      </div>

      {/* Line-numbered code editor with drag-and-drop */}
      <div
        className={`relative flex-1 flex overflow-auto bg-surface-950 transition ${
          dragging ? "ring-2 ring-inset ring-cyan-400 bg-cyan-950/10" : ""
        }`}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
      >
        <div
          aria-hidden="true"
          className="select-none py-3.5 px-3 text-right text-slate-600 bg-surface-950 border-r border-surface-800/80 code-surface shrink-0"
        >
          {Array.from({ length: lineCount }, (_, idx) => (
            <div key={idx}>{idx + 1}</div>
          ))}
        </div>
        <textarea
          value={code}
          onChange={(e) => setCode(e.target.value)}
          spellCheck={false}
          placeholder="Paste your Express.js, FastAPI, or Flask route/controller code here, or drag & drop a .js / .py file..."
          className="flex-1 min-h-[380px] p-3.5 bg-transparent text-slate-100 placeholder:text-slate-600 resize-none focus:outline-none code-surface whitespace-pre overflow-x-auto"
        />
        {dragging && (
          <div className="absolute inset-0 bg-surface-950/80 flex items-center justify-center pointer-events-none">
            <div className="px-4 py-2.5 rounded-xl border border-cyan-400/50 bg-cyan-500/10 text-cyan-200 text-sm font-medium flex items-center gap-2">
              <Sparkles className="w-4 h-4" /> Drop source file to analyze
            </div>
          </div>
        )}
      </div>

      {/* Footer action */}
      <div className="p-3.5 border-t border-surface-700/80 bg-surface-850/60 flex items-center justify-between gap-3">
        <span className="text-[11px] text-slate-400">
          {lineCount} lines · Supports `.js`, `.ts`, `.py`
        </span>
        <button
          type="button"
          onClick={onAnalyze}
          disabled={loading || code.trim().length < 10}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold bg-indigo-500 hover:bg-indigo-400 text-white transition disabled:opacity-40 disabled:cursor-not-allowed shadow-md shadow-indigo-900/40"
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Analyzing...
            </>
          ) : (
            <>
              <Play className="w-4 h-4 fill-current" />
              Analyze &amp; Generate
            </>
          )}
        </button>
      </div>
    </section>
  );
}
