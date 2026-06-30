import { useState } from "react";
import { Search, MapPin, Phone, MessageSquare, ExternalLink, RefreshCw, AlertCircle, Sparkles, Check, ChevronRight } from "lucide-react";
import { generateWithFallback, GeminiResponse } from "../lib/gemini-client";
import { Lead } from "../types";

interface LeadFinderProps {
  apiKey: string;
  onSelectLead: (lead: Lead) => void;
  onAddLeadsToDb: (leads: Lead[]) => void;
  savedLeads: Lead[];
  onSetNotifier: (notifier: (info: any) => void) => void;
}

export default function LeadFinder({ apiKey, onSelectLead, onAddLeadsToDb, savedLeads, onSetNotifier }: LeadFinderProps) {
  const [businessType, setBusinessType] = useState("Roofing Services");
  const [location, setLocation] = useState("Austin, TX");
  const [isSearching, setIsSearching] = useState(false);
  const [searchLogs, setSearchLogs] = useState<string[]>([]);
  const [searchResults, setSearchResults] = useState<Lead[]>([]);
  const [errorMsg, setErrorMsg] = useState("");
  const [modelTracker, setModelTracker] = useState("");

  const addLog = (msg: string) => {
    setSearchLogs((prev) => [...prev, `[${new Date().toLocaleTimeString()}] ${msg}`]);
  };

  const handleSearchLeads = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!apiKey) {
      setErrorMsg("Please enter and save your Gemini API Key first.");
      return;
    }

    setIsSearching(true);
    setErrorMsg("");
    setSearchResults([]);
    setSearchLogs([]);
    addLog(`Initiating search for "${businessType}" in "${location}"...`);

    // Define custom notifier to display fallback warning if i happens
    const notifyCallback = (info: any) => {
      if (info.status === "fallback") {
        addLog(`⚠️ Falling back: ${info.message}`);
        setModelTracker(`Fallback: ${info.activeModel}`);
      } else if (info.status === "success") {
        setModelTracker(info.activeModel);
      }
    };
    onSetNotifier(notifyCallback);

    try {
      // Step 1: Call maps grounding to search google maps
      addLog("Step 1: Scrapes Google Maps using Gemini Google Maps Grounding tool...");
      const searchPrompt = `Search for 5 ${businessType} companies located in ${location}. For each business, extract their exact name, phone number, rating, and address. Make sure to retrieve actual businesses with valid physical presences on Google Maps.`;

      const responseStep1: GeminiResponse = await generateWithFallback(
        apiKey,
        searchPrompt,
        {
          systemInstruction: `You are an expert lead scraper that relies on Google Maps Grounding. Retrieve accurate and verifiable places in ${location}.`,
          useMaps: true
        },
        notifyCallback
      );

      if (responseStep1.error) {
        throw new Error(responseStep1.error);
      }

      addLog("Step 2: Google Maps grounding completed. Extracting grounding links...");
      const chunks = responseStep1.groundingChunks || [];
      const extractedLinks = chunks
        .filter((c: any) => c.maps?.uri)
        .map((c: any) => ({
          title: c.maps.title || "",
          uri: c.maps.uri || ""
        }));

      addLog(`Found ${extractedLinks.length} exact Google Maps entries in grounding meta.`);

      // Step 2: Use structured schema to compile results cleanly
      addLog("Step 3: Processing and structuring lead cards into verified format...");
      const compilePrompt = `
      Below is a Google Maps grounding search response detailing businesses found, along with exact maps URIs retrieved from the database grounding metadata.
      
      GROUNDED SEARCH TEXT:
      """
      ${responseStep1.text}
      """

      GROUNDING LINKS:
      ${JSON.stringify(extractedLinks, null, 2)}

      Tasks:
      1. Correlate each business from the text with its corresponding Google Maps Link from Grounding Links. Match by title/name similarity. If no perfect match exists, construct a Google Search Maps link using their name and address: "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(Name + " " + Address).
      2. Extract Name, Phone number, Rating, and physical Address.
      3. Create a Whatsapp contact link. Format: "https://wa.me/" + Phone number (country code + numbers only, removing any brackets, spaces, dashes, or starting zeroes/plus signs. E.g. "+1 (512) 555-0199" -> "https://wa.me/15125550199"). If phone is empty, set whatsappUrl to "".
      4. Ensure exact output fields are returned as a strictly valid JSON array matching the structure:
         [
           {
             "name": "Alex Roofing",
             "phone": "+1 (512) 555-0199",
             "whatsappUrl": "https://wa.me/15125550199",
             "mapsUrl": "https://www.google.com/maps/place/...",
             "address": "123 Main St, Austin, TX",
             "rating": "4.8",
             "category": "${businessType}",
             "location": "${location}"
           }
         ]
      `;

      const responseStep2 = await generateWithFallback(
        apiKey,
        compilePrompt,
        {
          systemInstruction: "You are a professional JSON format utility. You compile Google Maps research into a clean, parsed JSON lead sheet. Do not return any explanation or backticks, just raw JSON array.",
          responseMimeType: "application/json"
        },
        notifyCallback
      );

      if (responseStep2.error) {
        throw new Error(responseStep2.error);
      }

      // Parse JSON array
      const rawText = responseStep2.text.replace(/```json/gi, "").replace(/```/g, "").trim();
      const parsedLeads: Lead[] = JSON.parse(rawText);

      // Post-process to ensure IDs and formatting are fully complete
      const leadsWithIds = parsedLeads.map((lead, idx) => ({
        ...lead,
        id: lead.id || `lead-${Date.now()}-${idx}`,
        scrapedAt: new Date().toLocaleDateString(),
        // Safeguard whatsapp URL format
        whatsappUrl: lead.phone 
          ? `https://wa.me/${lead.phone.replace(/[^0-9]/g, "")}` 
          : ""
      }));

      addLog(`✨ Extraction successful! Saved ${leadsWithIds.length} fresh leads with Maps Grounding.`);
      setSearchResults(leadsWithIds);
      onAddLeadsToDb(leadsWithIds);

    } catch (err: any) {
      setErrorMsg(err?.message || "An unexpected error occurred while searching leads.");
      addLog(`❌ Search failed: ${err?.message || err}`);
    } finally {
      setIsSearching(false);
    }
  };

  return (
    <div id="lead-finder-container" className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl relative overflow-hidden">
      <div className="flex items-center justify-between border-b border-slate-800 pb-4 mb-6">
        <div>
          <h2 id="lead-finder-title" className="text-xl font-semibold text-white flex items-center gap-2">
            <Search className="text-emerald-400" size={22} />
            Step 1: AI Lead Finder (Google Maps Grounding)
          </h2>
          <p className="text-slate-400 text-xs mt-0.5">
            Target local service industries, scrape verified info using Gemini's Live Maps grounding.
          </p>
        </div>
        {modelTracker && (
          <span id="lead-finder-model-badge" className="text-[10px] font-mono bg-slate-800 border border-slate-700 text-slate-300 px-2 py-1 rounded">
            Engine: {modelTracker}
          </span>
        )}
      </div>

      <form id="lead-finder-form" onSubmit={handleSearchLeads} className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <div>
          <label className="block text-slate-300 text-xs font-medium mb-1.5">Business Type</label>
          <div className="relative">
            <Search className="absolute left-3.5 top-3 text-slate-500" size={15} />
            <input
              id="business-type-input"
              type="text"
              value={businessType}
              onChange={(e) => setBusinessType(e.target.value)}
              placeholder="e.g. Roofing, Dental, Bakery"
              required
              className="w-full bg-slate-950 text-slate-200 text-sm pl-10 pr-4 py-2.5 rounded-xl border border-slate-800 focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500 transition-all font-medium"
            />
          </div>
        </div>

        <div>
          <label className="block text-slate-300 text-xs font-medium mb-1.5">Target Location</label>
          <div className="relative">
            <MapPin className="absolute left-3.5 top-3 text-slate-500" size={15} />
            <input
              id="location-input"
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="e.g. Miami, FL"
              required
              className="w-full bg-slate-950 text-slate-200 text-sm pl-10 pr-4 py-2.5 rounded-xl border border-slate-800 focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500 transition-all font-medium"
            />
          </div>
        </div>

        <div className="flex items-end">
          <button
            id="search-leads-btn"
            type="submit"
            disabled={isSearching || !apiKey}
            className="w-full py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-medium text-sm rounded-xl transition-all shadow-md flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {isSearching ? (
              <>
                <RefreshCw size={16} className="animate-spin" />
                Searching Maps...
              </>
            ) : (
              <>
                <Search size={16} />
                Find Google Map Leads
              </>
            )}
          </button>
        </div>
      </form>

      {/* Progress & Log window */}
      {isSearching && (
        <div id="search-progress-panel" className="bg-slate-950 border border-slate-800 rounded-xl p-4 mb-6 font-mono text-xs">
          <div className="flex items-center justify-between text-slate-300 border-b border-slate-800 pb-2 mb-2">
            <span className="flex items-center gap-1.5 font-semibold text-emerald-400">
              <span className="animate-pulse h-2 w-2 rounded-full bg-emerald-400"></span>
              Live Gemini Maps Grounding Scraper Running
            </span>
            <span className="text-slate-500">Realtime Scrape Logs</span>
          </div>
          <div className="max-h-36 overflow-y-auto space-y-1.5 text-slate-400 scrollbar-thin">
            {searchLogs.map((log, i) => (
              <div key={i} className="leading-relaxed whitespace-pre-wrap">{log}</div>
            ))}
          </div>
        </div>
      )}

      {errorMsg && (
        <div id="lead-finder-error" className="mb-6 flex items-start gap-2.5 bg-rose-950/30 border border-rose-900/50 text-rose-300 p-4 rounded-xl text-xs">
          <AlertCircle size={16} className="flex-shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold block mb-0.5">Scrape Error:</span>
            {errorMsg}
          </div>
        </div>
      )}

      {/* Leads Result Table */}
      {searchResults.length > 0 && (
        <div id="search-results-section" className="mt-6">
          <h3 className="text-sm font-semibold text-slate-300 mb-3 flex items-center gap-1.5">
            <Sparkles size={16} className="text-emerald-400" />
            Fresh Grounded Leads Scraped ({searchResults.length})
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {searchResults.map((lead) => (
              <div
                key={lead.id}
                id={`scraped-card-${lead.id}`}
                className="bg-slate-950/50 border border-slate-800 hover:border-emerald-500/50 rounded-xl p-4 transition-all relative group flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between mb-2">
                    <span className="bg-emerald-950 text-emerald-400 border border-emerald-900 text-[10px] px-2 py-0.5 rounded-full font-semibold">
                      ★ {lead.rating || "N/A"} Rating
                    </span>
                    <span className="text-slate-500 text-[10px]">Grounded</span>
                  </div>
                  <h4 className="text-sm font-semibold text-white group-hover:text-emerald-400 transition-colors line-clamp-1">{lead.name}</h4>
                  <p className="text-xs text-slate-400 mt-1 line-clamp-2">{lead.address || "No address extracted"}</p>

                  <div className="mt-3.5 space-y-1.5 text-xs">
                    <div className="flex items-center gap-2 text-slate-300">
                      <Phone size={13} className="text-slate-500" />
                      <span>{lead.phone || "No Phone available"}</span>
                    </div>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-800/80 flex flex-wrap gap-2">
                  {lead.mapsUrl && (
                    <a
                      id={`maps-link-${lead.id}`}
                      href={lead.mapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="bg-slate-900 hover:bg-slate-800 text-slate-300 text-[11px] px-2.5 py-1.5 rounded-lg border border-slate-800 hover:border-slate-700 flex items-center gap-1.5 transition-all font-medium"
                    >
                      <ExternalLink size={12} />
                      Maps
                    </a>
                  )}
                  {lead.phone && (
                    <a
                      id={`whatsapp-link-${lead.id}`}
                      href={lead.whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="bg-emerald-950/80 hover:bg-emerald-950 border border-emerald-900/60 hover:border-emerald-500 text-emerald-400 text-[11px] px-2.5 py-1.5 rounded-lg flex items-center gap-1.5 transition-all font-medium"
                    >
                      <MessageSquare size={12} />
                      WhatsApp
                    </a>
                  )}
                  <button
                    id={`generate-website-trigger-${lead.id}`}
                    onClick={() => onSelectLead(lead)}
                    className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] px-2.5 py-1.5 rounded-lg flex items-center justify-center gap-1 transition-all font-semibold"
                  >
                    Select Lead
                    <ChevronRight size={12} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {searchResults.length === 0 && savedLeads.length > 0 && (
        <div id="saved-leads-section" className="mt-6 pt-6 border-t border-slate-800/60">
          <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">Saved Leads in Database</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {savedLeads.map((lead) => (
              <div
                key={lead.id}
                id={`saved-card-${lead.id}`}
                className="bg-slate-950/20 border border-slate-800/60 hover:border-slate-700 rounded-xl p-3.5 flex items-center justify-between transition-all"
              >
                <div>
                  <h4 className="text-xs font-semibold text-slate-200 line-clamp-1">{lead.name}</h4>
                  <p className="text-[10px] text-slate-400 mt-0.5">{lead.category} • {lead.location}</p>
                </div>
                <button
                  id={`select-saved-${lead.id}`}
                  onClick={() => onSelectLead(lead)}
                  className="p-1.5 hover:bg-slate-800 text-slate-400 hover:text-white rounded-lg transition-colors"
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
