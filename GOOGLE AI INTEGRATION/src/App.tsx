import { useState, useEffect } from "react";
import { Search, Sparkles, Code, Globe, Phone, ShieldAlert, Layers, ChevronRight, Zap } from "lucide-react";
import ApiKeySection from "./components/ApiKeySection";
import LeadFinder from "./components/LeadFinder";
import PromptMaker from "./components/PromptMaker";
import WebDeveloper from "./components/WebDeveloper";
import LiveSiteViewer from "./components/LiveSiteViewer";
import ColdCallPractice from "./components/ColdCallPractice";
import { Lead, WebPrompt, HostedSite } from "./types";

export default function App() {
  const [apiKey, setApiKey] = useState("");
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
  const [activePrompt, setActivePrompt] = useState<WebPrompt | null>(null);
  const [deployedSite, setDeployedSite] = useState<HostedSite | null>(null);
  
  // Persistent database states
  const [savedLeads, setSavedLeads] = useState<Lead[]>([]);
  
  // Navigation
  const [activeStep, setActiveStep] = useState<number>(1);
  
  // Live system alerts
  const [toast, setToast] = useState<{ message: string; type: "success" | "warning" | "info" } | null>(null);

  // Load API Key and cached leads on startup
  useEffect(() => {
    const savedKey = localStorage.getItem("user_gemini_api_key") || "";
    setApiKey(savedKey);

    const cachedLeads = localStorage.getItem("app_cached_leads");
    if (cachedLeads) {
      try {
        setSavedLeads(JSON.parse(cachedLeads));
      } catch (e) {
        setSavedLeads([]);
      }
    }
  }, []);

  const handleSetNotifier = (notifier: (info: any) => void) => {
    // Custom global notifier to feed toasts inside App.tsx
    onStatusUpdate(notifier);
  };

  const onStatusUpdate = (notifier: (info: any) => void) => {
    // Intercept to show fallback warning notifications
    const originalNotifier = notifier;
    return (info: any) => {
      if (info.status === "fallback") {
        triggerToast(info.message, "warning");
      } else if (info.status === "success") {
        triggerToast(info.message, "success");
      }
      originalNotifier(info);
    };
  };

  const triggerToast = (message: string, type: "success" | "warning" | "info" = "info") => {
    setToast({ message, type });
    setTimeout(() => {
      setToast(null);
    }, 5000);
  };

  const handleSelectLead = (lead: Lead) => {
    setSelectedLead(lead);
    // Clear downstream states to avoid stale info mismatch
    setActivePrompt(null);
    setDeployedSite(null);
    setActiveStep(2); // Auto advance to Step 2
    triggerToast(`Selected lead: ${lead.name}. Moving to Step 2!`, "success");
  };

  const handleAddLeadsToDb = (newLeads: Lead[]) => {
    setSavedLeads((prev) => {
      const merged = [...prev];
      newLeads.forEach(nl => {
        if (!merged.some(m => m.name === nl.name)) {
          merged.push(nl);
        }
      });
      localStorage.setItem("app_cached_leads", JSON.stringify(merged));
      return merged;
    });
  };

  const handlePromptGenerated = (prompt: WebPrompt) => {
    setActivePrompt(prompt);
    setActiveStep(3); // Auto advance to Step 3
    triggerToast("Creative website prompt formulated. Advancing to Step 3 AI Developer!", "success");
  };

  const handleSiteDeployed = (site: HostedSite) => {
    setDeployedSite(site);
    triggerToast(`Website hosted live at /sites/${site.id}! Steps 4 & 5 unlocked!`, "success");
  };

  const resetSession = () => {
    setSelectedLead(null);
    setActivePrompt(null);
    setDeployedSite(null);
    setActiveStep(1);
    triggerToast("Session reset successfully.", "info");
  };

  const stepsList = [
    { num: 1, label: "Lead Finder", icon: Search },
    { num: 2, label: "Prompt Maker", icon: Sparkles, disabled: !selectedLead },
    { num: 3, label: "AI Developer", icon: Code, disabled: !activePrompt },
    { num: 4, label: "Live Site", icon: Globe, disabled: !deployedSite },
    { num: 5, label: "Cold Call", icon: Phone, disabled: !deployedSite },
  ];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans antialiased selection:bg-emerald-500/30 selection:text-emerald-200">
      
      {/* Dynamic Alert Banner */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 animate-fade-in">
          <div className={`px-4 py-3 rounded-xl border shadow-2xl flex items-center gap-3 text-xs font-semibold ${
            toast.type === "warning" 
              ? "bg-amber-950/80 border-amber-900/60 text-amber-300" 
              : toast.type === "success" 
                ? "bg-emerald-950/80 border-emerald-900/60 text-emerald-300" 
                : "bg-slate-900 border-slate-800 text-slate-300"
          }`}>
            <span className="flex h-2 w-2 relative">
              <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${toast.type === "warning" ? "bg-amber-400" : "bg-emerald-400"}`}></span>
              <span className={`relative inline-flex rounded-full h-2 w-2 ${toast.type === "warning" ? "bg-amber-500" : "bg-emerald-500"}`}></span>
            </span>
            <span>{toast.message}</span>
          </div>
        </div>
      )}

      {/* Header section */}
      <header className="border-b border-slate-900 bg-slate-950/60 backdrop-blur-md sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 py-4 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 bg-gradient-to-tr from-emerald-600 to-teal-600 rounded-xl flex items-center justify-center text-white font-display font-extrabold text-lg shadow-lg shadow-emerald-900/20">
              <Zap size={20} className="fill-current animate-pulse" />
            </div>
            <div>
              <h1 className="text-lg font-bold font-display text-white flex items-center gap-1.5 leading-none">
                AI Cold Call & Site Funnel Generator
              </h1>
              <p className="text-[10px] text-slate-500 font-medium tracking-wide mt-1 uppercase">
                100% Frontend Client Engine • Powered by Gemini 3.5
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {selectedLead && (
              <button
                id="reset-session-btn"
                onClick={resetSession}
                className="text-xs bg-slate-900 hover:bg-slate-850 text-slate-400 hover:text-rose-400 border border-slate-800 hover:border-slate-800 px-3 py-1.5 rounded-lg transition-colors"
              >
                Reset Flow
              </button>
            )}
            <a
              href="https://github.com"
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs text-slate-400 hover:text-slate-200 transition-colors hidden sm:inline"
            >
              Docs
            </a>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-7xl mx-auto px-4 py-8 space-y-8">
        
        {/* Step 0: User Key Config Section */}
        <ApiKeySection apiKey={apiKey} onChange={setApiKey} />

        {/* Wizard Progression Path */}
        <div id="progression-wizard" className="bg-slate-900/50 border border-slate-900 rounded-2xl p-4 shadow-sm flex flex-col md:flex-row items-stretch justify-between gap-2 overflow-x-auto">
          {stepsList.map((step) => {
            const IconComponent = step.icon;
            const isCompleted = activeStep > step.num;
            const isActive = activeStep === step.num;
            
            return (
              <button
                key={step.num}
                id={`wizard-step-tab-${step.num}`}
                disabled={step.disabled}
                onClick={() => setActiveStep(step.num)}
                className={`flex-1 flex items-center gap-3 p-3.5 rounded-xl border text-left transition-all ${
                  isActive 
                    ? "bg-slate-800/80 border-emerald-500/40 text-white shadow-md shadow-slate-950/20"
                    : isCompleted
                      ? "bg-slate-950/40 border-slate-900 text-emerald-400 hover:bg-slate-900/40 hover:text-emerald-300"
                      : "bg-slate-950/20 border-slate-950 text-slate-500 opacity-60 cursor-not-allowed"
                }`}
              >
                <div className={`h-8 w-8 rounded-lg flex items-center justify-center ${
                  isActive 
                    ? "bg-emerald-600 text-white" 
                    : isCompleted 
                      ? "bg-emerald-950 text-emerald-400 border border-emerald-900/50" 
                      : "bg-slate-900 text-slate-600"
                }`}>
                  <IconComponent size={15} />
                </div>
                <div className="flex-1 min-w-0">
                  <span className="text-[10px] font-bold text-slate-500 uppercase block tracking-wider leading-none">Step 0{step.num}</span>
                  <span className="text-xs font-semibold block truncate mt-1">{step.label}</span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Informational warning if API key is missing */}
        {!apiKey && (
          <div id="missing-key-alert" className="bg-amber-950/30 border border-amber-900/50 rounded-2xl p-4 flex items-start gap-3 text-amber-300 animate-pulse">
            <ShieldAlert size={18} className="flex-shrink-0 mt-0.5 text-amber-400" />
            <div className="text-xs">
              <span className="font-bold block text-amber-400">Gemini API Key Required</span>
              To search Google Maps, generate websites, and practice speech roleplay calling, please paste your <strong className="text-white">Gemini API Key</strong> in the credentials card at the top. You can retrieve an API key instantly from the Google AI Studio Console.
            </div>
          </div>
        )}

        {/* Interactive Step Views */}
        <div id="active-wizard-view" className="animate-fade-in">
          {activeStep === 1 && (
            <LeadFinder
              apiKey={apiKey}
              onSelectLead={handleSelectLead}
              onAddLeadsToDb={handleAddLeadsToDb}
              savedLeads={savedLeads}
              onSetNotifier={handleSetNotifier}
            />
          )}

          {activeStep === 2 && (
            <PromptMaker
              apiKey={apiKey}
              selectedLead={selectedLead}
              onPromptGenerated={handlePromptGenerated}
              savedPrompt={activePrompt}
              onSetNotifier={handleSetNotifier}
            />
          )}

          {activeStep === 3 && (
            <WebDeveloper
              apiKey={apiKey}
              selectedLead={selectedLead}
              activePrompt={activePrompt}
              onSiteDeployed={handleSiteDeployed}
              deployedSite={deployedSite}
              onSetNotifier={handleSetNotifier}
            />
          )}

          {activeStep === 4 && (
            <LiveSiteViewer deployedSite={deployedSite} />
          )}

          {activeStep === 5 && (
            <ColdCallPractice
              apiKey={apiKey}
              selectedLead={selectedLead}
              onSetNotifier={handleSetNotifier}
            />
          )}
        </div>

        {/* Brief footer overview details */}
        <footer className="pt-12 border-t border-slate-900 text-center space-y-4">
          <div className="flex justify-center items-center gap-2 text-[10px] text-slate-500 uppercase font-mono tracking-wider">
            <Layers size={12} />
            <span>Structured LocalStorage Cloud • Zero Backend Assets</span>
          </div>
          <p className="text-xs text-slate-600 max-w-xl mx-auto leading-relaxed">
            All database nodes are saved into simulated Firebase keys inside your local browser cache. For a production Cloudflare Pages build, you can directly swap the simulated references in <code className="text-slate-500 font-mono">/src/lib/firebase-sim.ts</code> with a standard Firebase Config.
          </p>
        </footer>

      </main>
    </div>
  );
}
