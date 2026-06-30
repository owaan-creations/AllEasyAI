import { useState, useEffect } from "react";
import { Sparkles, ArrowRight, FileText, Check, AlertCircle, RefreshCw, Copy, Trash } from "lucide-react";
import { generateWithFallback } from "../lib/gemini-client";
import { Lead, WebPrompt } from "../types";

interface PromptMakerProps {
  apiKey: string;
  selectedLead: Lead | null;
  onPromptGenerated: (prompt: WebPrompt) => void;
  savedPrompt: WebPrompt | null;
  onSetNotifier: (notifier: (info: any) => void) => void;
}

export default function PromptMaker({ apiKey, selectedLead, onPromptGenerated, savedPrompt, onSetNotifier }: PromptMakerProps) {
  const [isGenerating, setIsGenerating] = useState(false);
  const [promptText, setPromptText] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [copied, setCopied] = useState(false);
  const [engineTracker, setEngineTracker] = useState("");

  useEffect(() => {
    if (savedPrompt && selectedLead && savedPrompt.leadId === selectedLead.id) {
      setPromptText(savedPrompt.promptText);
    } else {
      setPromptText("");
    }
  }, [savedPrompt, selectedLead]);

  const handleGeneratePrompt = async () => {
    if (!selectedLead) return;
    if (!apiKey) {
      setErrorMsg("Please enter and save your Gemini API Key first.");
      return;
    }

    setIsGenerating(true);
    setErrorMsg("");
    setEngineTracker("");

    const notifyCallback = (info: any) => {
      if (info.status === "success") {
        setEngineTracker(info.activeModel);
      }
    };
    onSetNotifier(notifyCallback);

    try {
      const expansionRequest = `
      Create a massive, highly detailed, professional AI Web Developer Prompt to generate a premium landing page for this business lead.
      
      LEAD INFORMATION:
      - Business Name: ${selectedLead.name}
      - Business Category/Type: ${selectedLead.category}
      - Location: ${selectedLead.location}
      - Phone: ${selectedLead.phone || "Not Provided"}
      - WhatsApp Contact Link: ${selectedLead.whatsappUrl || "Not Provided"}
      - Google Maps Link: ${selectedLead.mapsUrl || "Not Provided"}
      - Current Rating: ${selectedLead.rating || "N/A"}

      The prompt you generate will be fed to an AI Web Developer model to make a Single-Page HTML Landing Page using Tailwind CSS utility classes.
      
      Make the generated prompt extremely comprehensive, descriptive, and containing:
      1. COPYWRITING OUTLINE: Complete headline, subheadline, benefit cards description, and location-based USP.
      2. VISUAL BLOCKS: Describe a stunning modern layout with precise padding, a sticky navbar with logo/contact, a Hero block, 3 primary service sections, an interactive customer review cards layout featuring their Rating (${selectedLead.rating}), and a high-conversion call-to-action block.
      3. INTEGRATED CONTACT CHANNELS: Instruct the AI Developer to include functional call button (href="tel:${selectedLead.phone}"), WhatsApp CTA button (href="${selectedLead.whatsappUrl}"), and a Google Maps embed or link pointing to "${selectedLead.mapsUrl}".
      4. DESIGN THEME: Choose an impactful, polished, high-contrast visual palette fitting the industry (e.g. warm wood tones and forest green for bakeries, warning orange/slate for roofing, sterile sky blue for dentists).
      
      Output ONLY the massive detailed prompt. Start directly with "Write a fully complete, responsive single-page landing page website using Tailwind CSS..." and do not include any markdown conversational introductions.
      `;

      const response = await generateWithFallback(
        apiKey,
        expansionRequest,
        {
          systemInstruction: "You are a master systems prompt engineer. You compose incredibly detailed, high-quality, conversion-optimized prompts for AI code generation agents, incorporating exact marketing insights, specific copywriting, and beautiful Tailwind guidelines."
        },
        notifyCallback
      );

      if (response.error) {
        throw new Error(response.error);
      }

      const generatedText = response.text || "";
      setPromptText(generatedText);

      const promptObj: WebPrompt = {
        leadId: selectedLead.id,
        businessName: selectedLead.name,
        businessType: selectedLead.category,
        location: selectedLead.location,
        phone: selectedLead.phone,
        mapsUrl: selectedLead.mapsUrl,
        whatsappUrl: selectedLead.whatsappUrl,
        promptText: generatedText,
        createdAt: new Date().toLocaleDateString()
      };

      onPromptGenerated(promptObj);

    } catch (err: any) {
      setErrorMsg(err?.message || "An error occurred while generating the web developer prompt.");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCopyPrompt = () => {
    navigator.clipboard.writeText(promptText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (!selectedLead) {
    return (
      <div id="prompt-maker-empty" className="bg-slate-900/40 border border-slate-800/80 rounded-2xl p-8 text-center text-slate-500">
        <FileText size={40} className="mx-auto text-slate-600 mb-3" />
        <p className="text-sm font-medium">Step 2: AI Prompt Maker</p>
        <p className="text-xs mt-1 text-slate-600">Please select a lead in Step 1 to generate their tailored marketing prompt.</p>
      </div>
    );
  }

  return (
    <div id="prompt-maker-panel" className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl relative overflow-hidden">
      <div className="absolute top-0 right-0 p-4 opacity-5 pointer-events-none">
        <FileText size={80} className="text-emerald-400" />
      </div>

      <div className="flex items-center justify-between border-b border-slate-800 pb-4 mb-6">
        <div>
          <h2 id="prompt-maker-title" className="text-xl font-semibold text-white flex items-center gap-2">
            <Sparkles className="text-emerald-400" size={20} />
            Step 2: AI Web Dev Prompt Maker
          </h2>
          <p className="text-slate-400 text-xs mt-0.5">
            Formulates a comprehensive, custom visual layout & copywriting guidelines based on lead details.
          </p>
        </div>
        {engineTracker && (
          <span className="text-[10px] font-mono bg-slate-800 border border-slate-700 text-slate-300 px-2 py-1 rounded">
            Engine: {engineTracker}
          </span>
        )}
      </div>

      <div id="selected-lead-summary-card" className="bg-slate-950 border border-slate-800/80 rounded-xl p-4 mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="text-[10px] font-semibold text-emerald-400 uppercase tracking-wider">Active Lead Target</span>
          <h3 className="text-base font-bold text-white mt-0.5">{selectedLead.name}</h3>
          <p className="text-xs text-slate-400 mt-0.5">{selectedLead.category} • {selectedLead.location}</p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <span className="text-xs bg-slate-900 text-slate-400 border border-slate-800 px-2.5 py-1 rounded-lg">
            Phone: {selectedLead.phone || "N/A"}
          </span>
          <span className="text-xs bg-slate-900 text-slate-400 border border-slate-800 px-2.5 py-1 rounded-lg">
            Rating: {selectedLead.rating || "N/A"}
          </span>
        </div>
      </div>

      {errorMsg && (
        <div id="prompt-maker-error" className="mb-6 flex items-start gap-2.5 bg-rose-950/30 border border-rose-900/50 text-rose-300 p-4 rounded-xl text-xs">
          <AlertCircle size={16} className="flex-shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold block mb-0.5">Prompt Generation Failed:</span>
            {errorMsg}
          </div>
        </div>
      )}

      {promptText ? (
        <div id="generated-prompt-box" className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
              <FileText size={14} className="text-emerald-400" />
              Generated AI Web Developer Prompt
            </span>

            <div className="flex items-center gap-2">
              <button
                id="copy-prompt-btn"
                onClick={handleCopyPrompt}
                className="text-xs bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white px-3 py-1.5 rounded-lg border border-slate-800 hover:border-slate-700 transition-colors flex items-center gap-1.5"
              >
                {copied ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                {copied ? "Copied!" : "Copy Prompt"}
              </button>
              <button
                id="clear-prompt-btn"
                onClick={() => setPromptText("")}
                className="text-xs bg-slate-800/50 hover:bg-slate-800 text-slate-400 hover:text-rose-400 p-1.5 rounded-lg border border-transparent hover:border-slate-800 transition-colors"
                title="Discard Prompt"
              >
                <Trash size={13} />
              </button>
            </div>
          </div>

          <textarea
            id="prompt-text-area"
            value={promptText}
            onChange={(e) => setPromptText(e.target.value)}
            className="w-full h-80 bg-slate-950 text-slate-300 text-xs p-4 rounded-xl border border-slate-800 focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500 font-mono leading-relaxed"
          />

          <div className="bg-emerald-950/20 border border-emerald-900/40 p-4 rounded-xl flex items-start gap-3">
            <Check size={16} className="text-emerald-400 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-semibold text-emerald-400">Step 2 Completed</p>
              <p className="text-[11px] text-slate-400 mt-0.5">
                The massive structured prompt is locked and loaded. Proceed to the AI Web Developer in the next step to turn this instructions outline into a stunning operational website.
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div id="prompt-maker-generate-view" className="text-center py-8 bg-slate-950/40 rounded-xl border border-dashed border-slate-800">
          <FileText size={36} className="mx-auto text-slate-700 mb-3" />
          <p className="text-sm font-semibold text-slate-300">Ready to Formulate Prompt</p>
          <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto mb-5">
            Gemini will expand this lead's business category, rating, location, and contact links into a full visual sitemap, structured copywriting layout, and conversion strategy prompt.
          </p>

          <button
            id="generate-prompt-btn"
            onClick={handleGeneratePrompt}
            disabled={isGenerating}
            className="px-5 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium text-sm rounded-xl border border-slate-700 hover:border-slate-600 transition-all inline-flex items-center gap-2 disabled:opacity-50"
          >
            {isGenerating ? (
              <>
                <RefreshCw size={15} className="animate-spin text-emerald-400" />
                Formulating Creative Blueprint...
              </>
            ) : (
              <>
                <Sparkles size={15} className="text-emerald-400" />
                Generate Custom Website Prompt
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );
}
