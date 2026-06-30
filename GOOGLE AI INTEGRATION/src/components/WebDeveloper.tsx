import { useState, useEffect } from "react";
import { FileCode, Play, Globe, Download, RefreshCw, AlertCircle, Check, Code, Sparkles, Send } from "lucide-react";
import { generateWithFallback } from "../lib/gemini-client";
import { db, doc, setDoc } from "../lib/firebase-sim";
import { Lead, WebPrompt, HostedSite } from "../types";

interface WebDeveloperProps {
  apiKey: string;
  selectedLead: Lead | null;
  activePrompt: WebPrompt | null;
  onSiteDeployed: (site: HostedSite) => void;
  deployedSite: HostedSite | null;
  onSetNotifier: (notifier: (info: any) => void) => void;
}

export default function WebDeveloper({ apiKey, selectedLead, activePrompt, onSiteDeployed, deployedSite, onSetNotifier }: WebDeveloperProps) {
  const [isBuilding, setIsBuilding] = useState(false);
  const [linesCount, setLinesCount] = useState(0);
  const [htmlCode, setHtmlCode] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [isDeploying, setIsDeploying] = useState(false);
  const [deploySuccess, setDeploySuccess] = useState(false);
  
  // Editing state
  const [editPrompt, setEditPrompt] = useState("");
  const [isEditing, setIsEditing] = useState(false);
  const [engineTracker, setEngineTracker] = useState("");

  useEffect(() => {
    if (deployedSite && selectedLead && deployedSite.id === generateSlug(selectedLead.name)) {
      setHtmlCode(deployedSite.html);
      setLinesCount(deployedSite.html.split("\n").length);
    } else {
      setHtmlCode("");
      setLinesCount(0);
      setDeploySuccess(false);
    }
  }, [deployedSite, selectedLead]);

  const generateSlug = (name: string): string => {
    return name
      .toLowerCase()
      .trim()
      .replace(/[^\w\s-]/g, "")
      .replace(/[\s_-]+/g, "-")
      .replace(/^-+|-+$/g, "");
  };

  const simulateLinesCounting = (targetLines: number, duration: number, onComplete: () => void) => {
    setLinesCount(0);
    const intervalMs = 40;
    const steps = duration / intervalMs;
    const increment = targetLines / steps;
    let current = 0;

    const timer = setInterval(() => {
      current += increment;
      if (current >= targetLines) {
        setLinesCount(Math.round(targetLines));
        clearInterval(timer);
        onComplete();
      } else {
        setLinesCount(Math.round(current));
      }
    }, intervalMs);
  };

  const handleBuildWebsite = async () => {
    if (!activePrompt) return;
    if (!apiKey) {
      setErrorMsg("Please enter and save your Gemini API Key first.");
      return;
    }

    setIsBuilding(true);
    setErrorMsg("");
    setHtmlCode("");
    setLinesCount(0);
    setDeploySuccess(false);
    setEngineTracker("");

    const notifyCallback = (info: any) => {
      if (info.status === "success") {
        setEngineTracker(info.activeModel);
      }
    };
    onSetNotifier(notifyCallback);

    try {
      const systemInstruction = `
      You are an elite, senior front-end web developer who builds highly interactive, modern, ultra-responsive single-page websites.
      
      CRITICAL INSTRUCTIONS:
      1. Write a SINGLE, FULLY COMPLETE, VALID HTML5 index.html file.
      2. Always import Tailwind CSS using this EXACT CDN script inside <head>:
         <script src="https://cdn.tailwindcss.com"></script>
      3. For typography, import Google Fonts if relevant (e.g., Space Grotesk, Inter).
      4. Incorporate the custom copywriting outlines, benefit cards, services list, location, name, and contact details from the user prompt.
      5. Include beautiful modern interactive details: hover states, subtle animations, transitions, and shadow expansions on all buttons.
      6. Build fully functional call links (e.g. href="tel:...") and custom WhatsApp chat buttons linking exactly to the lead's WhatsApp URL.
      7. Return ONLY the code for index.html. DO NOT wrap in backticks or say anything outside of the code block. Your response must start directly with <!DOCTYPE html>.
      `;

      // Call Gemini
      const response = await generateWithFallback(
        apiKey,
        activePrompt.promptText,
        { systemInstruction },
        notifyCallback
      );

      if (response.error) {
        throw new Error(response.error);
      }

      // Strip potential backticks if the model returned them anyway
      let cleanHtml = response.text || "";
      if (cleanHtml.includes("```html")) {
        cleanHtml = cleanHtml.split("```html")[1].split("```")[0];
      } else if (cleanHtml.includes("```")) {
        cleanHtml = cleanHtml.split("```")[1].split("```")[0];
      }
      cleanHtml = cleanHtml.trim();

      const finalLines = cleanHtml.split("\n").length;

      // Simulate a beautiful lines counter in real-time
      simulateLinesCounting(finalLines, 2000, () => {
        setHtmlCode(cleanHtml);
      });

    } catch (err: any) {
      setErrorMsg(err?.message || "An error occurred while building the landing page.");
      setIsBuilding(false);
    } finally {
      // Set building to false inside lines-counting completion
      setTimeout(() => {
        setIsBuilding(false);
      }, 2050);
    }
  };

  const handleEditWebsite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!htmlCode) return;
    if (!editPrompt.trim()) return;
    if (!apiKey) {
      setErrorMsg("Please enter and save your Gemini API Key first.");
      return;
    }

    setIsEditing(true);
    setErrorMsg("");
    setDeploySuccess(false);

    const notifyCallback = (info: any) => {
      if (info.status === "success") {
        setEngineTracker(info.activeModel);
      }
    };
    onSetNotifier(notifyCallback);

    try {
      const editInstructions = `
      You are an elite front-end developer. You are editing an existing HTML index.html website based on the user's revision prompt.
      
      CURRENT WEBSITE CODE:
      """
      ${htmlCode}
      """

      REVISION PROMPT:
      """
      ${editPrompt}
      """

      CRITICAL INSTRUCTIONS:
      1. Fully incorporate the requested changes, updating the copy, layout, colors, sections, or logic without breaking existing functionality.
      2. Ensure the full complete page is returned.
      3. Return ONLY the edited complete HTML code for index.html. No markdown code blocks, no backticks, no explanations. Start directly with <!DOCTYPE html>.
      `;

      const response = await generateWithFallback(
        apiKey,
        editInstructions,
        {
          systemInstruction: "You are a precise, surgical code editor. You receive HTML, apply user design adjustments, and output 100% functional, ready-to-use HTML code without metadata or explanations."
        },
        notifyCallback
      );

      if (response.error) {
        throw new Error(response.error);
      }

      let cleanHtml = response.text || "";
      if (cleanHtml.includes("```html")) {
        cleanHtml = cleanHtml.split("```html")[1].split("```")[0];
      } else if (cleanHtml.includes("```")) {
        cleanHtml = cleanHtml.split("```")[1].split("```")[0];
      }
      cleanHtml = cleanHtml.trim();

      const finalLines = cleanHtml.split("\n").length;

      simulateLinesCounting(finalLines, 1500, () => {
        setHtmlCode(cleanHtml);
        setEditPrompt("");
      });

    } catch (err: any) {
      setErrorMsg(err?.message || "An error occurred while modifying the landing page.");
      setIsEditing(false);
    } finally {
      setTimeout(() => {
        setIsEditing(false);
      }, 1550);
    }
  };

  const handleDeployWebsite = async () => {
    if (!htmlCode || !selectedLead) return;
    setIsDeploying(true);
    setDeploySuccess(false);

    try {
      const slug = generateSlug(selectedLead.name);
      const urlPath = `/sites/${slug}`;

      const siteData: HostedSite = {
        id: slug,
        businessName: selectedLead.name,
        html: htmlCode,
        deployedAt: new Date().toLocaleString(),
        urlPath
      };

      // Placeholders simulating Firestore write
      // Look: doc(db, 'sites', slug)
      const siteDocRef = doc(db, "sites", slug);
      await setDoc(siteDocRef, siteData);

      // Successfully saved! Notify parent
      onSiteDeployed(siteData);
      setDeploySuccess(true);

    } catch (err: any) {
      setErrorMsg("Simulated Firebase host failed: " + (err?.message || String(err)));
    } finally {
      setIsDeploying(false);
    }
  };

  const handleDownloadWebsite = () => {
    if (!htmlCode || !selectedLead) return;
    const blob = new Blob([htmlCode], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${generateSlug(selectedLead.name)}-landing-page.html`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  if (!selectedLead || !activePrompt) {
    return (
      <div id="web-developer-empty" className="bg-slate-900/40 border border-slate-800/80 rounded-2xl p-8 text-center text-slate-500">
        <FileCode size={40} className="mx-auto text-slate-600 mb-3" />
        <p className="text-sm font-medium">Step 3: AI Web Developer & Host</p>
        <p className="text-xs mt-1 text-slate-600">Please complete Step 2 (Formulate Prompt) to unlock website generation.</p>
      </div>
    );
  }

  const isWorking = isBuilding || isEditing;

  return (
    <div id="web-developer-panel" className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl relative overflow-hidden">
      <div className="absolute top-0 right-0 p-4 opacity-5 pointer-events-none">
        <Code size={80} className="text-emerald-400" />
      </div>

      <div className="flex items-center justify-between border-b border-slate-800 pb-4 mb-6">
        <div>
          <h2 id="web-developer-title" className="text-xl font-semibold text-white flex items-center gap-2">
            <Code className="text-emerald-400" size={20} />
            Step 3: AI Web Developer & Live Hosting
          </h2>
          <p className="text-slate-400 text-xs mt-0.5">
            Generates code for index.html, implements modifications on command, and deploys live on click.
          </p>
        </div>
        {engineTracker && (
          <span className="text-[10px] font-mono bg-slate-800 border border-slate-700 text-slate-300 px-2 py-1 rounded">
            Engine: {engineTracker}
          </span>
        )}
      </div>

      {errorMsg && (
        <div id="web-developer-error" className="mb-6 flex items-start gap-2.5 bg-rose-950/30 border border-rose-900/50 text-rose-300 p-4 rounded-xl text-xs">
          <AlertCircle size={16} className="flex-shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold block mb-0.5">Developer Error:</span>
            {errorMsg}
          </div>
        </div>
      )}

      {/* Code Generation Workspace (NO RAW CODE SHOWN, per instructions) */}
      <div id="ide-workspace-frame" className="bg-slate-950 border border-slate-800 rounded-xl overflow-hidden shadow-inner mb-6">
        {/* IDE Header */}
        <div className="bg-slate-900 px-4 py-2.5 border-b border-slate-800/80 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500/80"></span>
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500/80"></span>
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500/80"></span>
            </div>
            <span className="text-[11px] text-slate-400 font-mono ml-2 border-l border-slate-800 pl-3 flex items-center gap-1.5">
              <FileCode size={13} className="text-amber-400" />
              index.html
            </span>
          </div>

          <div className="flex items-center gap-4">
            {linesCount > 0 && (
              <span id="realtime-lines-indicator" className="text-[10px] text-slate-400 font-mono">
                {isWorking ? "Writing..." : "Status: Saved"} • <strong className="text-emerald-400 font-bold">{linesCount} lines</strong>
              </span>
            )}
          </div>
        </div>

        {/* IDE Content Area */}
        <div className="p-8 text-center min-h-[220px] flex flex-col items-center justify-center">
          {isWorking ? (
            <div id="ide-generating-state" className="space-y-4">
              <div className="relative">
                <div className="absolute inset-0 bg-emerald-500/10 blur-xl rounded-full"></div>
                <FileCode size={44} className="text-emerald-400 mx-auto relative animate-bounce" />
              </div>
              <div>
                <h4 className="text-sm font-semibold text-slate-200">AI Developer writing codebase...</h4>
                <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                  Generating custom theme layouts, integrating Maps links, and embedding WhatsApp CTAs.
                </p>
              </div>

              <div className="mt-4 inline-flex items-center gap-2 px-3 py-1 bg-slate-900 border border-slate-800 rounded-lg text-[11px] text-emerald-400 font-mono">
                <RefreshCw size={12} className="animate-spin" />
                <span>Lines compiled: {linesCount} lines</span>
              </div>
            </div>
          ) : htmlCode ? (
            <div id="ide-completed-state" className="space-y-3 py-4">
              <div className="inline-flex p-3 bg-emerald-950/40 rounded-2xl border border-emerald-900/60 text-emerald-400">
                <Check size={28} />
              </div>
              <h4 className="text-sm font-semibold text-slate-200">Landing Page Generated Successfully!</h4>
              <p className="text-xs text-slate-400 max-w-md mx-auto leading-relaxed">
                A fully responsive Tailwind HTML index file for <strong className="text-slate-200">{selectedLead.name}</strong> was engineered. It features professional sections and is ready to be hosted live or adjusted.
              </p>

              <div className="flex flex-wrap justify-center gap-3 mt-4">
                <button
                  id="ide-download-btn"
                  onClick={handleDownloadWebsite}
                  className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-slate-200 hover:text-white rounded-xl border border-slate-800 hover:border-slate-700 text-xs font-semibold flex items-center gap-1.5 transition-colors"
                >
                  <Download size={14} />
                  Download HTML
                </button>

                <button
                  id="ide-host-btn"
                  onClick={handleDeployWebsite}
                  disabled={isDeploying}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors shadow-md shadow-emerald-900/10 disabled:opacity-50"
                >
                  {isDeploying ? (
                    <>
                      <RefreshCw size={14} className="animate-spin" />
                      Deploying...
                    </>
                  ) : (
                    <>
                      <Globe size={14} />
                      {deployedSite ? "Re-Host Live" : "Host Website Live"}
                    </>
                  )}
                </button>
              </div>
            </div>
          ) : (
            <div id="ide-idle-state" className="space-y-4 py-4">
              <FileCode size={36} className="text-slate-700 mx-auto" />
              <div>
                <h4 className="text-sm font-semibold text-slate-300">Workspace Staged</h4>
                <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto leading-relaxed">
                  The IDE is synchronized with Step 2 prompt. Click below to begin writing the HTML.
                </p>
              </div>

              <button
                id="developer-build-btn"
                onClick={handleBuildWebsite}
                className="mt-2 px-5 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-semibold text-sm rounded-xl transition-all flex items-center gap-2 mx-auto shadow-lg shadow-emerald-950/20"
              >
                <Play size={14} />
                Build index.html Website
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Deployment status report */}
      {deploySuccess && deployedSite && (
        <div id="ide-deploy-success-banner" className="bg-emerald-950/20 border border-emerald-900/50 rounded-xl p-4 mb-6">
          <div className="flex items-start gap-3">
            <div className="p-1.5 bg-emerald-900/40 rounded-lg text-emerald-400 mt-0.5">
              <Globe size={16} />
            </div>
            <div className="flex-1">
              <h5 className="text-xs font-bold text-emerald-400">Website is Live Hosted!</h5>
              <p className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">
                Successfully deployed to the simulated cloud network. The page is now online at:
              </p>
              <div className="mt-2 flex items-center gap-2">
                <span className="text-xs font-mono bg-slate-950 border border-slate-800 px-3 py-1.5 rounded-lg text-slate-300 flex-1">
                  /sites/{deployedSite.id}
                </span>
                <span className="text-[10px] text-slate-500 font-mono">
                  [Simulated Firebase Store Node]
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Interactive Editor Form */}
      {htmlCode && !isWorking && (
        <div id="ide-command-panel" className="bg-slate-950 border border-slate-800/80 rounded-xl p-4">
          <h4 className="text-xs font-semibold text-slate-300 flex items-center gap-1.5 mb-2.5">
            <Sparkles size={14} className="text-emerald-400 animate-pulse" />
            Command AI Website Editor
          </h4>
          <p className="text-[11px] text-slate-500 mb-3">
            Instruct the AI developer to customize the code. It takes your instructions and outputs the updated HTML cleanly.
          </p>

          <form id="edit-website-form" onSubmit={handleEditWebsite} className="flex gap-2">
            <input
              id="edit-website-prompt-input"
              type="text"
              value={editPrompt}
              onChange={(e) => setEditPrompt(e.target.value)}
              placeholder="e.g. Add a dark mode toggle, change buttons to orange, add a 3-column pricing table..."
              required
              disabled={isEditing}
              className="flex-1 bg-slate-900 text-slate-200 text-xs px-3 py-2 rounded-lg border border-slate-800 focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500 font-medium"
            />
            <button
              id="submit-edit-btn"
              type="submit"
              disabled={isEditing || !editPrompt.trim()}
              className="bg-slate-800 hover:bg-slate-700 text-slate-200 px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors disabled:opacity-50"
            >
              <Send size={12} />
              Re-Compile
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
