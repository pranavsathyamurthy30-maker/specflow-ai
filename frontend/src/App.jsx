import { useEffect, useState } from "react";
import { AlertCircle } from "lucide-react";
import Header from "./components/Header.jsx";
import CodeInputPanel from "./components/CodeInputPanel.jsx";
import OutputTabs from "./components/OutputTabs.jsx";
import {
  fetchHealth,
  fetchSamples,
  analyzeCode,
  analyzeUploadedFile,
} from "./services/api.js";
import { exportRepoBundleZip } from "./utils/exportBundle.js";

export default function App() {
  const [health, setHealth] = useState(null);
  const [samples, setSamples] = useState([]);
  const [code, setCode] = useState("");
  const [framework, setFramework] = useState("auto");
  const [apiTitle, setApiTitle] = useState("Order Management API");
  const [baseUrl, setBaseUrl] = useState("http://localhost:4000");
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [h, s] = await Promise.all([fetchHealth(), fetchSamples()]);
        if (!active) return;
        setHealth(h);
        setSamples(s);
        if (s.length > 0) {
          const first = s[0];
          setCode(first.code);
          setFramework(first.framework);
          setApiTitle(first.apiTitle);
          setBaseUrl(first.baseUrl);
        }
      } catch (err) {
        if (!active) return;
        setError(
          "Could not connect to the SpecFlow AI backend. Start the backend server on port 5000."
        );
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleSelectSample = (sampleId) => {
    const sample = samples.find((s) => s.id === sampleId);
    if (!sample) return;
    setCode(sample.code);
    setFramework(sample.framework);
    setApiTitle(sample.apiTitle);
    setBaseUrl(sample.baseUrl);
    setError("");
  };

  const handleAnalyze = async () => {
    setError("");
    setLoading(true);
    try {
      const data = await analyzeCode({ code, framework, apiTitle, baseUrl });
      setResult(data);
    } catch (err) {
      setError(err.message || "Analysis failed.");
    } finally {
      setLoading(false);
    }
  };

  const handleUploadFile = async (file) => {
    setError("");
    setLoading(true);
    try {
      const data = await analyzeUploadedFile(file, {
        framework,
        apiTitle: apiTitle || file.name.replace(/\.[^.]+$/, ""),
        baseUrl,
      });
      if (data.sourceCode) setCode(data.sourceCode);
      setResult(data);
    } catch (err) {
      setError(err.message || "File upload failed.");
    } finally {
      setLoading(false);
    }
  };

  const handleExportAll = async () => {
    if (!result) return;
    setExporting(true);
    try {
      await exportRepoBundleZip(result, code, apiTitle);
    } catch (err) {
      setError(`Export failed: ${err.message}`);
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-surface-950 text-slate-100">
      <Header
        health={health}
        hasResult={Boolean(result)}
        exporting={exporting}
        onExportAll={handleExportAll}
      />

      <main className="flex-1 max-w-[1600px] w-full mx-auto px-4 sm:px-6 py-5 space-y-4">
        {error && (
          <div className="flex items-start gap-2.5 px-4 py-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-200 text-sm">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
          <CodeInputPanel
            code={code}
            setCode={setCode}
            framework={framework}
            setFramework={setFramework}
            apiTitle={apiTitle}
            setApiTitle={setApiTitle}
            baseUrl={baseUrl}
            setBaseUrl={setBaseUrl}
            samples={samples}
            onSelectSample={handleSelectSample}
            onAnalyze={handleAnalyze}
            onUploadFile={handleUploadFile}
            loading={loading}
          />

          <OutputTabs result={result} originalCode={code} />
        </div>
      </main>
    </div>
  );
}
