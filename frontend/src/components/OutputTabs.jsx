import { useState } from "react";
import {
  FileJson,
  Send,
  TestTube2,
  ShieldAlert,
  GitCompare,
  Copy,
  Check,
  Download,
  Sparkles,
} from "lucide-react";
import ReviewPanel from "./ReviewPanel.jsx";
import DiffViewer from "./DiffViewer.jsx";
import { downloadTextFile } from "../utils/exportBundle.js";

const TABS = [
  { id: "openapi", label: "OpenAPI 3.0", icon: FileJson },
  { id: "postman", label: "Postman", icon: Send },
  { id: "tests", label: "Tests", icon: TestTube2 },
  { id: "review", label: "Code Review", icon: ShieldAlert },
  { id: "diff", label: "Diff / Preview", icon: GitCompare },
];

export default function OutputTabs({ result, originalCode }) {
  const [activeTab, setActiveTab] = useState("openapi");
  const [openApiFormat, setOpenApiFormat] = useState("yaml");
  const [copied, setCopied] = useState(false);

  if (!result) {
    return (
      <section className="flex flex-col items-center justify-center bg-surface-900 border border-dashed border-surface-700 rounded-2xl p-10 text-center min-h-[640px]">
        <div className="w-12 h-12 rounded-2xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center mb-4">
          <Sparkles className="w-6 h-6 text-cyan-400" />
        </div>
        <h2 className="text-lg font-semibold text-white">
          Ready to Analyze Your API
        </h2>
        <p className="text-sm text-slate-400 max-w-md mt-2">
          Paste a backend route snippet or pick a sample on the left, then click{" "}
          <span className="text-slate-200 font-medium">Analyze &amp; Generate</span>{" "}
          to produce OpenAPI 3.0 specs, Postman collections, edge-case tests, and security fixes.
        </p>
      </section>
    );
  }

  const getCurrentCopyPayload = () => {
    if (activeTab === "openapi") {
      return {
        text:
          openApiFormat === "yaml"
            ? result.openapi.yaml
            : JSON.stringify(result.openapi.json, null, 2),
        fileName: `openapi.${openApiFormat}`,
        mime: openApiFormat === "yaml" ? "text/yaml" : "application/json",
      };
    }
    if (activeTab === "postman") {
      return {
        text: JSON.stringify(result.postman, null, 2),
        fileName: "postman_collection.json",
        mime: "application/json",
      };
    }
    if (activeTab === "tests") {
      return {
        text: result.tests.code,
        fileName: result.tests.fileName,
        mime: "text/plain",
      };
    }
    if (activeTab === "diff") {
      return {
        text: result.review.hardenedCode,
        fileName: "hardened_suggestion.txt",
        mime: "text/plain",
      };
    }
    return null;
  };

  const handleCopy = async () => {
    const payload = getCurrentCopyPayload();
    if (!payload) return;
    await navigator.clipboard.writeText(payload.text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleDownload = () => {
    const payload = getCurrentCopyPayload();
    if (!payload) return;
    downloadTextFile(payload.text, payload.fileName, payload.mime);
  };

  const showCodeActions = activeTab !== "review";

  return (
    <section className="flex flex-col bg-surface-900 border border-surface-700/80 rounded-2xl overflow-hidden shadow-xl min-h-[640px]">
      {/* Tab bar */}
      <div className="px-3 pt-2.5 border-b border-surface-700/80 bg-surface-850/70 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1 overflow-x-auto pb-0">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-t-lg border-b-2 whitespace-nowrap transition ${
                  isActive
                    ? "border-cyan-400 text-cyan-300 bg-surface-900"
                    : "border-transparent text-slate-400 hover:text-slate-200"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
                {tab.id === "review" && (
                  <span className="ml-0.5 px-1.5 py-0.5 rounded-full text-[10px] bg-rose-500/20 text-rose-300">
                    {result.review.summary.total}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Meta summary strip */}
      <div className="px-4 py-2 bg-surface-900 border-b border-surface-800 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
        <div className="flex flex-wrap items-center gap-3">
          <span>
            Framework:{" "}
            <strong className="text-slate-200 uppercase">{result.meta.framework}</strong>
          </span>
          <span>
            Endpoints:{" "}
            <strong className="text-cyan-300">{result.meta.endpointsDetected}</strong>
          </span>
          <span>
            Protected:{" "}
            <strong className="text-emerald-300">{result.meta.protectedEndpoints}</strong>
          </span>
          <span>
            Time: <strong className="text-slate-200">{result.meta.analysisTimeMs}ms</strong>
          </span>
        </div>

        <div className="flex items-center gap-2">
          {activeTab === "openapi" && (
            <div className="inline-flex rounded-lg border border-surface-700 overflow-hidden">
              {["yaml", "json"].map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => setOpenApiFormat(fmt)}
                  className={`px-2 py-1 text-[11px] font-semibold uppercase ${
                    openApiFormat === fmt
                      ? "bg-cyan-500/20 text-cyan-200"
                      : "bg-surface-950 text-slate-400 hover:text-slate-200"
                  }`}
                >
                  {fmt}
                </button>
              ))}
            </div>
          )}

          {showCodeActions && (
            <>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-surface-800 hover:bg-surface-700 border border-surface-700 text-slate-200 transition"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? "Copied" : "Copy"}
              </button>
              <button
                type="button"
                onClick={handleDownload}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-surface-800 hover:bg-surface-700 border border-surface-700 text-slate-200 transition"
              >
                <Download className="w-3.5 h-3.5" />
                Save
              </button>
            </>
          )}
        </div>
      </div>

      {/* Fallback banner if LLM errored */}
      {result.meta.fallbackReason && (
        <div className="mx-4 mt-3 px-3 py-2 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs">
          {result.meta.fallbackReason}
        </div>
      )}

      {/* Main tab body */}
      <div className="flex-1 p-4 overflow-auto">
        {activeTab === "openapi" && (
          <pre className="p-4 rounded-xl bg-surface-950 border border-surface-800 text-cyan-100/90 overflow-auto max-h-[540px] code-surface">
            <code>
              {openApiFormat === "yaml"
                ? result.openapi.yaml
                : JSON.stringify(result.openapi.json, null, 2)}
            </code>
          </pre>
        )}

        {activeTab === "postman" && (
          <pre className="p-4 rounded-xl bg-surface-950 border border-surface-800 text-emerald-100/90 overflow-auto max-h-[540px] code-surface">
            <code>{JSON.stringify(result.postman, null, 2)}</code>
          </pre>
        )}

        {activeTab === "tests" && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>
                Runner:{" "}
                <strong className="text-indigo-300">{result.tests.runner}</strong>
              </span>
              <span className="font-mono text-slate-300">{result.tests.fileName}</span>
            </div>
            <pre className="p-4 rounded-xl bg-surface-950 border border-surface-800 text-slate-100 overflow-auto max-h-[520px] code-surface">
              <code>{result.tests.code}</code>
            </pre>
          </div>
        )}

        {activeTab === "review" && <ReviewPanel review={result.review} />}

        {activeTab === "diff" && (
          <DiffViewer
            leftTitle="Original Code"
            rightTitle="Hardened Suggestion"
            leftContent={originalCode}
            rightContent={result.review.hardenedCode}
          />
        )}
      </div>
    </section>
  );
}
