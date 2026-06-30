import { useState, useEffect } from "react";
import { Key, Eye, EyeOff, Check, AlertCircle, Sparkles } from "lucide-react";
import { generateWithFallback } from "../lib/gemini-client";

interface ApiKeySectionProps {
  apiKey: string;
  onChange: (key: string) => void;
}

export default function ApiKeySection({ apiKey, onChange }: ApiKeySectionProps) {
  const [showKey, setShowKey] = useState(false);
  const [inputVal, setInputVal] = useState(apiKey);
  const [isTesting, setIsTesting] = useState(false);
  const [testStatus, setTestStatus] = useState<"idle" | "valid" | "invalid">("idle");
  const [testError, setTestError] = useState("");

  useEffect(() => {
    setInputVal(apiKey);
  }, [apiKey]);

  const handleSave = () => {
    const trimmed = inputVal.trim();
    onChange(trimmed);
    localStorage.setItem("user_gemini_api_key", trimmed);
    setTestStatus("idle");
  };

  const handleTestKey = async () => {
    const trimmed = inputVal.trim();
    if (!trimmed) {
      setTestStatus("invalid");
      setTestError("Please enter an API Key first.");
      return;
    }

    setIsTesting(true);
    setTestStatus("idle");
    setTestError("");

    try {
      const res = await generateWithFallback(
        trimmed,
        "Respond with exactly one word: 'READY'.",
        { systemInstruction: "Be an API key tester." }
      );

      if (res.error) {
        setTestStatus("invalid");
        setTestError(res.error);
      } else if (res.text.toUpperCase().includes("READY")) {
        setTestStatus("valid");
        onChange(trimmed);
        localStorage.setItem("user_gemini_api_key", trimmed);
      } else {
        setTestStatus("invalid");
        setTestError("Unexpected response format, but connection succeeded.");
      }
    } catch (err: any) {
      setTestStatus("invalid");
      setTestError(err?.message || String(err));
    } finally {
      setIsTesting(false);
    }
  };

  return (
    <div id="api-key-card" className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl mb-8 relative overflow-hidden">
      <div className="absolute top-0 right-0 p-4 opacity-5 pointer-events-none">
        <Sparkles size={80} className="text-emerald-400" />
      </div>
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 id="api-key-title" className="text-lg font-semibold text-white flex items-center gap-2">
            <Key className="text-emerald-400" size={20} />
            Bring Your Own Gemini API Key
          </h2>
          <p className="text-slate-400 text-xs mt-1 max-w-xl">
            This application is 100% frontend and runs directly in your browser. All requests are sent securely to Google's Gemini servers. We support <strong className="text-slate-200">Gemini 3.5 Flash</strong> with dynamic fallbacks.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="flex h-2.5 w-2.5 relative">
            <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${apiKey ? "bg-emerald-400" : "bg-amber-400"}`}></span>
            <span className={`relative inline-flex rounded-full h-2.5 w-2.5 ${apiKey ? "bg-emerald-500" : "bg-amber-500"}`}></span>
          </span>
          <span className="text-xs font-medium text-slate-300">
            {apiKey ? "API Key Connected" : "API Key Required"}
          </span>
        </div>
      </div>

      <div className="mt-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <input
            id="api-key-input"
            type={showKey ? "text" : "password"}
            value={inputVal}
            onChange={(e) => setInputVal(e.target.value)}
            placeholder="AIzaSy..."
            className="w-full bg-slate-950 text-slate-200 text-sm pl-10 pr-10 py-2.5 rounded-xl border border-slate-800 focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500 transition-all font-mono"
          />
          <Key className="absolute left-3.5 top-3 text-slate-500" size={16} />
          <button
            id="api-key-toggle-visibility"
            type="button"
            onClick={() => setShowKey(!showKey)}
            className="absolute right-3 top-2.5 text-slate-500 hover:text-slate-300 transition-colors"
          >
            {showKey ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>

        <div className="flex gap-2">
          <button
            id="api-key-save-btn"
            onClick={handleSave}
            disabled={isTesting}
            className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium text-sm rounded-xl transition-colors disabled:opacity-50"
          >
            Save Key
          </button>
          <button
            id="api-key-test-btn"
            onClick={handleTestKey}
            disabled={isTesting || !inputVal}
            className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-medium text-sm rounded-xl transition-colors flex items-center gap-1.5 disabled:opacity-50"
          >
            {isTesting ? (
              <>
                <svg className="animate-spin h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                Testing...
              </>
            ) : (
              "Test Key"
            )}
          </button>
        </div>
      </div>

      {testStatus === "valid" && (
        <div id="api-key-valid-msg" className="mt-3 flex items-center gap-2 text-emerald-400 text-xs bg-emerald-950/40 border border-emerald-900/50 px-3 py-2 rounded-lg">
          <Check size={14} />
          API key is valid! Saving and linking your session. Active model: <strong className="text-white">Gemini 3.5 Flash</strong>.
        </div>
      )}

      {testStatus === "invalid" && (
        <div id="api-key-invalid-msg" className="mt-3 flex items-start gap-2 text-rose-400 text-xs bg-rose-950/40 border border-rose-900/50 px-3 py-2 rounded-lg">
          <AlertCircle size={14} className="mt-0.5 flex-shrink-0" />
          <div>
            <span className="font-semibold">Verification failed:</span> {testError || "Check your API key and connection."}
          </div>
        </div>
      )}
    </div>
  );
}
