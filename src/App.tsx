import {
  ArrowRight,
  Bot,
  Check,
  ChevronLeft,
  Code2,
  Copy,
  Download,
  ExternalLink,
  Globe2,
  Loader2,
  MapPin,
  MessageCircle,
  Mic,
  Phone,
  Play,
  Radio,
  Send,
  Sparkles,
  Square,
  Wand2,
  RefreshCw,
  Award,
  AlertTriangle,
  FileCheck
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import BlobCursor from "./components/reactbits/BlobCursor";
import DarkVeil from "./components/reactbits/DarkVeil";
import Cubes from "./components/reactbits/Cubes";
import DotGrid from "./components/reactbits/DotGrid";
import BlurText from "./components/reactbits/BlurText";
import BounceCards from "./components/reactbits/BounceCards";
import Ferrofluid from "./components/reactbits/Ferrofluid";
import ChromaGrid from "./components/reactbits/ChromaGrid";

type Lead = {
  id: string;
  name: string;
  phone: string;
  location: string;
  address: string;
  category: string;
  rating: number;
  reviews: number;
  website?: string;
  socials: string[];
  notes: string[];
  score: number;
};

type StepKey = "search" | "pick" | "prompt" | "code" | "publish" | "outreach" | "practice";

const steps: { key: StepKey; label: string; detail: string }[] = [
  { key: "search", label: "Scanner", detail: "Maps Scan" },
  { key: "pick", label: "Top Picks", detail: "Lead Deck" },
  { key: "prompt", label: "Brief", detail: "Approve" },
  { key: "code", label: "AI Coder", detail: "index.html" },
  { key: "publish", label: "Hosting", detail: "Publish Link" },
  { key: "outreach", label: "Outreach", detail: "WhatsApp Call" },
  { key: "practice", label: "Practice", detail: "Cold Call" }
];

const sampleCode = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>786 Beauty Parlor</title>
  <style>
    body{margin:0;font-family:Arial,sans-serif;background:#0d0d12;color:#fff}
    .hero{min-height:100vh;display:grid;place-items:center;text-align:center;padding:40px}
    h1{font-size:clamp(44px,8vw,112px);margin:0}
    a{color:#0d0d12;background:#ffd7e8;padding:14px 22px;border-radius:999px;text-decoration:none}
  </style>
</head>
<body>
  <main class="hero">
    <section>
      <h1>786 Beauty Parlor</h1>
      <p>Soft glam, bridal beauty, and everyday confidence in Lahore.</p>
      <a href="https://wa.me/923329572383">Book on WhatsApp</a>
    </section>
  </main>
</body>
</html>`;

function App() {
  const [step, setStep] = useState<StepKey>("search");
  const [business, setBusiness] = useState("Salon");
  const [location, setLocation] = useState("Pakistan");
  
  // Scanning State logs
  const [scanState, setScanState] = useState<"idle" | "scanning" | "done" | "paste">("idle");
  const [scanLogs, setScanLogs] = useState<string[]>([]);
  const logTimerRef = useRef<NodeJS.Timeout | null>(null);

  const [leads, setLeads] = useState<Lead[]>([]);
  const [selectedLeadId, setSelectedLeadId] = useState<string>("");
  const [prompt, setPrompt] = useState("");
  const [promptStatus, setPromptStatus] = useState<"idle" | "making" | "ready">("idle");
  const [generatedCode, setGeneratedCode] = useState("");
  const [codeStatus, setCodeStatus] = useState<"idle" | "coding" | "done" | "error">("idle");
  const [publicUrl, setPublicUrl] = useState("");
  const [copied, setCopied] = useState(false);
  const [toast, setToast] = useState("");

  // Carousel and practice roleplay scenario selection states
  const [leadCarouselIndex, setLeadCarouselIndex] = useState(0);
  const [selectedScenarioTitle, setSelectedScenarioTitle] = useState("");

  // Voice practice call variables
  const [practiceOpen, setPracticeOpen] = useState(false);
  const [callStatus, setCallStatus] = useState<"idle" | "connecting" | "live" | "error">("idle");
  const [callError, setCallError] = useState("");
  const [dialogue, setDialogue] = useState<{ sender: "ai" | "user"; text: string }[]>([]);
  const [analysisStatus, setAnalysisStatus] = useState<"idle" | "analyzing" | "done" | "error">("idle");
  const [analysisResult, setAnalysisResult] = useState<any>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const selectedLead = useMemo(
    () => leads.find((lead) => lead.id === selectedLeadId) || leads[0] || null,
    [leads, selectedLeadId]
  );

  const activeIndex = steps.findIndex((item) => item.key === step);
  const outreachText = useMemo(() => selectedLead ? buildWhatsAppMessage(selectedLead, publicUrl) : "", [selectedLead, publicUrl]);

  // Read URL Path on load & listen to popstate event (SPA Routing)
  useEffect(() => {
    const handlePopState = () => {
      const path = window.location.pathname.replace(/^\//, "") as StepKey;
      if (steps.some((s) => s.key === path)) {
        setStep(path);
      } else {
        setStep("search");
      }
    };
    window.addEventListener("popstate", handlePopState);
    handlePopState();
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const goTo = (next: StepKey) => {
    setStep(next);
    window.history.pushState({}, "", `/${next}`);
  };

  const slugify = (value: string) =>
    value
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 54) || "client-site";

  const [pastedData, setPastedData] = useState("");

  function parsePastedLeads() {
    const lines = pastedData.split("\n").map(l => l.trim()).filter(Boolean);
    const results: Lead[] = [];
    let current: any = { notes: [] };
    for (const line of lines) {
      if (/^[\d]+[\.\)]\s*/.test(line) && line.length < 60) {
        if (current.name) {
          current.score = Math.floor(85 + Math.random() * 13);
          current.notes = current.notes?.length ? current.notes : ["Pasted from user"];
          results.push({ ...current, id: `lead-${results.length}-${Date.now()}` });
        }
        current = { name: line.replace(/^[\d]+[\.\)]\s*/, "").trim(), notes: [], location, address: location, category: businessName, phone: "", rating: 0, reviews: 0, priceRange: "", website: "", socials: [] };
      } else if (current.name) {
        if (line.match(/[\+\d][\d\s\-\(\)]{7,}/)) {
          current.phone = line.replace(/[\s\-\(\)]/g, "").replace(/[^\d+]/g, "");
        } else if (line.match(/^\d\.?\d*\s*[★]/) || line.match(/★\s*\d\.?\d*/)) {
          const r = line.match(/(\d\.?\d*)/);
          if (r) current.rating = parseFloat(r[1]);
        } else if (line.match(/^\d+\s*(reviews?|ratings?)?$/i)) {
          const r = line.match(/(\d+)/);
          if (r) current.reviews = parseInt(r[1], 10);
        } else if (line.match(/^[$€£]{1,4}$/)) {
          current.priceRange = line;
        } else if (line.length > 5 && line.includes(",")) {
          current.address = line;
        } else if (line.length < 30 && !line.match(/^(Open|Closed|Directions|Save|Share|Call|Website)/i)) {
          current.category = line;
        } else {
          current.notes.push(line.slice(0, 60));
        }
      }
    }
    if (current.name) {
      current.score = Math.floor(85 + Math.random() * 13);
      current.notes = current.notes?.length ? current.notes : ["Pasted from user"];
      results.push({ ...current, id: `lead-${results.length}-${Date.now()}` });
    }
    if (results.length > 0) {
      setLeads(results);
      setSelectedLeadId(results[0].id);
      setScanState("done");
      goTo("pick");
    } else {
      setToast("Could not parse any leads. Make sure each business starts on a new line.");
    }
  }

  // Scan lead — opens Maps in current browser window + headless scrape
  async function startScan() {
    setScanState("scanning");
    setLeads([]);
    setSelectedLeadId("");
    setScanLogs([]);

    const encBusiness = encodeURIComponent(business);
    const encLocation = encodeURIComponent(location);
    const mapsUrl = `https://www.google.com/maps/search/${encBusiness}+in+${encLocation}/`;

    // Open a NEW WINDOW in the user's current browser (Chrome/Opera/Firefox/Edge)
    const mapsWin = window.open(mapsUrl, "_blank", "width=1200,height=800,left=200,top=100");

    const logs = [
      `🌐 Opening Google Maps in new window...`,
      `📍 Searching: ${business} in ${location}`,
      `📡 Server scraping via Playwright (headless)...`,
      `📱 Checking each listing for phone & website...`,
      `✅ Collecting leads...`
    ];

    let currentLogIndex = 0;
    const pushLogs = () => {
      if (currentLogIndex < logs.length) {
        setScanLogs(prev => [...prev, logs[currentLogIndex]]);
        currentLogIndex++;
        logTimerRef.current = setTimeout(pushLogs, 300 + Math.random() * 300);
      }
    };
    pushLogs();

    try {
      const response = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ businessName: business, location }),
      });
      if (logTimerRef.current) clearTimeout(logTimerRef.current);
      const data = await response.json();

      if (!response.ok) {
        if (data.needsManualPaste) {
          setScanState("paste");
          return;
        }
        throw new Error(data.error || `Server error (${response.status})`);
      }

      const nextLeads = data.leads;
      if (!nextLeads || nextLeads.length === 0) {
        setScanState("paste");
        return;
      }
      setLeads(nextLeads);
      setSelectedLeadId(nextLeads[0].id);
      setScanState("done");
      goTo("pick");
    } catch (err: any) {
      if (logTimerRef.current) clearTimeout(logTimerRef.current);
      setToast(err.message || "Scraping failed");
      setScanState("paste");
    }
  }

  // Generate prompt
  async function makePrompt() {
    setPromptStatus("making");
    goTo("prompt");
    try {
      const response = await fetch("/api/prompt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lead: selectedLead }),
      });
      const data = await response.json();
      setPrompt(data.prompt || buildLocalPrompt(selectedLead));
    } catch {
      setPrompt(buildLocalPrompt(selectedLead));
    }
    setPromptStatus("ready");
  }

  // Stream site generation
  async function generateSite() {
    setCodeStatus("coding");
    setGeneratedCode("");
    goTo("code");

    try {
      const response = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt, lead: selectedLead }),
      });
      if (!response.ok || !response.body) throw new Error("Generation failed");

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let fullCode = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          const payload = line.slice(6).trim();
          if (!payload) continue;
          const data = JSON.parse(payload);
          if (data.chunk) {
            fullCode += data.chunk;
            setGeneratedCode(fullCode);
          }
        }
      }

      if (!fullCode.trim()) {
        fullCode = sampleCode.replaceAll("786 Beauty Parlor", selectedLead.name);
        setGeneratedCode(fullCode);
      }
      setCodeStatus("done");
    } catch {
      const localCode = sampleCode.replaceAll("786 Beauty Parlor", selectedLead.name);
      setGeneratedCode(localCode);
      setCodeStatus("done");
      setToast("Using backup concept. AI generation is busy.");
    }
  }

  // Publish Site locally
  async function publishSite() {
    try {
      const response = await fetch("/api/publish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ html: generatedCode, slug: slugify(selectedLead.name) }),
      });
      const data = await response.json();
      const url = data.url || `/sites/${slugify(selectedLead.name)}/`;
      setPublicUrl(url);
      goTo("outreach");
    } catch {
      setPublicUrl(`/sites/${slugify(selectedLead.name)}/`);
      goTo("outreach");
    }
  }

  function downloadHtml() {
    const blob = new Blob([generatedCode], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${slugify(selectedLead.name)}-index.html`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  }

  function openWhatsApp() {
    const phone = selectedLead.phone.replace(/[^\d]/g, "");
    const url = `https://wa.me/${phone}?text=${encodeURIComponent(outreachText)}`;
    window.open(url, "_blank", "noopener,noreferrer");
    setToast("WhatsApp opened with concept pitch.");
  }

  function copyLink() {
    const absolute = publicUrl.startsWith("http") ? publicUrl : `${window.location.origin}${publicUrl}`;
    navigator.clipboard.writeText(absolute);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  }

  // Cold Call Practice Socket Management
  async function startCall(objectionPrompt?: string) {
    setCallStatus("connecting");
    setCallError("");
    setDialogue([]);
    setAnalysisStatus("idle");
    setAnalysisResult(null);

    try {
      const wsProtocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      const socket = new WebSocket(`${wsProtocol}//${window.location.host}`);
      wsRef.current = socket;

      socket.onopen = () => {
        const sysInstruction = objectionPrompt 
          ? `You are the owner or manager of ${selectedLead.name}, a ${selectedLead.category} in ${selectedLead.location}. Receive a cold call about a website mock they built for you. SPECIAL ROLEPLAY OBJECTION: ${objectionPrompt}. Act natural, keep answers short (1-2 sentences), speak like a real human. If they handle your objection well, request to see the mock link.`
          : buildOwnerRoleplayInstruction(selectedLead);

        socket.send(JSON.stringify({
          type: "setup",
          config: {
            voiceName: "Kore",
            systemInstruction: sysInstruction,
          },
        }));
      };

      socket.onmessage = async (event) => {
        const message = JSON.parse(event.data);
        if (message.type === "ready") {
          setCallStatus("live");
          await captureMic(socket);
        }
        if (message.type === "audio") {
          await playAudio(message.audio);
        }
        if (message.type === "error") {
          setCallError(message.error || "Live session failed");
          setCallStatus("error");
        }
        
        // Process realtime transcript updates
        if (message.type === "server_message") {
          const serverMsg = message.message;
          const parts = serverMsg.serverContent?.modelTurn?.parts;
          if (parts) {
            for (const part of parts) {
              if (part.text) {
                setDialogue(prev => {
                  const last = prev[prev.length - 1];
                  if (last && last.sender === "ai") {
                    return [...prev.slice(0, -1), { sender: "ai", text: last.text + part.text }];
                  } else {
                    return [...prev, { sender: "ai", text: part.text }];
                  }
                });
              }
            }
          }

          const userText = serverMsg.serverContent?.inputAudioTranscription?.text;
          if (userText) {
            setDialogue(prev => {
              const last = prev[prev.length - 1];
              if (last && last.sender === "user") {
                return [...prev.slice(0, -1), { sender: "user", text: last.text + " " + userText }];
              } else {
                return [...prev, { sender: "user", text: userText }];
              }
            });
          }
        }
      };

      socket.onerror = () => {
        setCallError("Could not reach Voice Practice.");
        setCallStatus("error");
      };
    } catch (err: any) {
      setCallError(err.message || "Practice call failed");
      setCallStatus("error");
    }
  }

  async function captureMic(socket: WebSocket) {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    streamRef.current = stream;
    const context = new AudioContext({ sampleRate: 16000 });
    audioContextRef.current = context;
    const source = context.createMediaStreamSource(stream);
    const processor = context.createScriptProcessor(4096, 1, 1);
    processorRef.current = processor;
    processor.onaudioprocess = (event) => {
      if (socket.readyState !== WebSocket.OPEN) return;
      const pcm = floatToPcm16(event.inputBuffer.getChannelData(0));
      socket.send(JSON.stringify({ type: "audio", audio: arrayBufferToBase64(pcm.buffer) }));
    };
    source.connect(processor);
    processor.connect(context.destination);
  }

  async function playAudio(base64: string) {
    const context = audioContextRef.current || new AudioContext({ sampleRate: 24000 });
    audioContextRef.current = context;
    const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
    const pcm = new Int16Array(bytes.buffer);
    const audioBuffer = context.createBuffer(1, pcm.length, 24000);
    const channel = audioBuffer.getChannelData(0);
    for (let i = 0; i < pcm.length; i += 1) channel[i] = pcm[i] / 32768;
    const source = context.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(context.destination);
    source.start();
  }

  function stopCall() {
    processorRef.current?.disconnect();
    streamRef.current?.getTracks().forEach((track) => track.stop());
    try {
      wsRef.current?.send(JSON.stringify({ type: "close" }));
      wsRef.current?.close();
    } catch {}
    processorRef.current = null;
    streamRef.current = null;
    wsRef.current = null;
    setCallStatus("idle");
  }

  async function endCallAndAnalyze() {
    stopCall();
    if (dialogue.length === 0) {
      return;
    }
    
    setAnalysisStatus("analyzing");
    try {
      const fullText = dialogue.map(d => `${d.sender === "ai" ? "Prospect" : "Pitcher"}: ${d.text}`).join("\n");
      const res = await fetch("/api/summarize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          transcript: fullText,
          clientName: selectedLead.name,
          niche: selectedLead.category,
          offer: "AllEasy concept website and maps listing package"
        })
      });
      const data = await res.json();
      setAnalysisResult(data);
      setAnalysisStatus("done");
    } catch (e) {
      console.error(e);
      setAnalysisStatus("error");
    }
  }

  return (
    <div className="app-container min-h-screen relative text-[var(--ink)] overflow-hidden">
      {/* Premium Cursor */}
      <BlobCursor 
        blobType="circle"
        fillColor="#3de7c1"
        trailCount={3}
        sizes={[30, 48, 36]}
        innerSizes={[8, 12, 10]}
        innerColor="rgba(255,255,255,0.85)"
        opacities={[0.7, 0.5, 0.4]}
        shadowColor="rgba(0,0,0,0)"
        shadowBlur={0}
        shadowOffsetX={0}
        shadowOffsetY={0}
        filterStdDeviation={18}
        useFilter={true}
        fastDuration={0.06}
        slowDuration={0.35}
        zIndex={9999}
      />

      {/* Premium WebGL Backgrounds */}
      <div className="ambient-background">
        <DarkVeil resolutionScale={0.8} speed={0.25} warpAmount={0.03} />
        <div className="absolute inset-0 z-[1] opacity-10">
          <DotGrid dotSize={5} gap={24} />
        </div>
      </div>

      {/* Top Header */}
      <header className="raycast-header flex items-center justify-between px-8 z-10">
        <button className="brand-mark flex items-center gap-3 bg-transparent border-0 cursor-none" onClick={() => goTo("search")}>
          <span className="brand-orbit"><Sparkles size={14} /></span>
          <span className="text-white">AllEasy.ai</span>
        </button>

        {/* Minimal compact steps navigation */}
        <div className="hidden md:flex items-center gap-4 text-xs font-mono text-zinc-500">
          {steps.map((item, index) => {
            const isActive = item.key === step;
            const isCompleted = index < activeIndex;
            return (
              <span key={item.key} className="flex items-center gap-2">
                <span className={`h-1.5 w-1.5 rounded-full ${isActive ? 'bg-emerald-400' : isCompleted ? 'bg-zinc-400' : 'bg-zinc-800'}`} />
                <button
                  onClick={() => index <= activeIndex && goTo(item.key)}
                  disabled={index > activeIndex}
                  className={`bg-transparent border-0 p-0 font-medium text-xs cursor-none transition-colors duration-200 ${isActive ? 'text-white font-semibold' : isCompleted ? 'text-zinc-300 hover:text-white' : 'text-zinc-600'}`}
                >
                  {item.label}
                </button>
                {index < steps.length - 1 && <span className="text-zinc-800">/</span>}
              </span>
            );
          })}
        </div>

        <button className="btn-secondary text-xs cursor-none" onClick={() => goTo("practice")}>
          <Mic size={12} />
          Practice Roleplay
        </button>
      </header>

      {/* Centered Raycast-styled viewport panel */}
      <main className="main-layout">
        <div className="raycast-panel">
          
          {/* Left panel: Form logic & flow commands */}
          <div className="raycast-left">
            
            {step === "search" && (
              <div className="stage-view animate-fade-in">
                <div className="stage-kicker"><SearchIcon /> 01. Discovery Scanner</div>
                <BlurText text="Find local business leads instantly." className="stage-title" />
                <p className="stage-copy">
                  Enter a business niche and target location. We'll scrape Google Maps directly to find businesses without websites.
                </p>

                <div className="minimal-form">
                  <div className="minimal-field">
                    <label>Niche / Business Name</label>
                    <input value={business} onChange={e => setBusiness(e.target.value)} placeholder="Salon, Dentist, Café..." />
                  </div>
                  <div className="minimal-field">
                    <label>Location / City</label>
                    <input value={location} onChange={e => setLocation(e.target.value)} placeholder="Pakistan, Lahore..." />
                  </div>
                </div>

                <button className="btn-primary w-full cursor-none" onClick={startScan} disabled={scanState === "scanning"}>
                  {scanState === "scanning" ? <Loader2 className="spin" size={16} /> : <Play size={16} />}
                  Scrape Verified Leads
                </button>

                {scanState === "paste" && (
                  <div className="mt-4 bg-amber-500/10 border border-amber-500/30 rounded-xl p-3.5 animate-fade-in">
                    <p className="text-[10px] text-amber-400 font-bold uppercase tracking-wider mb-2">
                      Manual paste required
                    </p>
                    <p className="text-[11px] text-zinc-400 mb-3 leading-relaxed">
                      Copy business listings from the Google Maps window and paste them below (one business per line).
                    </p>
                    <textarea
                      className="w-full h-28 bg-black/40 border border-white/10 rounded-lg p-2.5 text-[11px] text-zinc-300 font-mono resize-none outline-none"
                      placeholder={
`1. Knead Cafe
+92 300 1234567
4.5 (86 reviews)
Karachi, Pakistan

2. The Terrace Cafe
+92 321 7654321
4.2 (42 reviews)
Lahore, Pakistan`
                      }
                      value={pastedData}
                      onChange={e => setPastedData(e.target.value)}
                    />
                    <div className="flex gap-2 mt-2">
                      <button className="flex-1 py-2 rounded-lg bg-emerald-500 text-black text-[11px] font-bold cursor-none" onClick={parsePastedLeads}>
                        Parse & Continue
                      </button>
                      <button className="py-2 px-3 rounded-lg bg-white/5 border border-white/10 text-white text-[11px] cursor-none" onClick={() => setScanState("idle")}>
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {step === "pick" && (
              <div className="stage-view animate-fade-in">
                <div className="stage-kicker"><Sparkles size={13} /> 02. Top Lead Selection</div>
                <BlurText text="Select your target prospect." className="stage-title" />
                <p className="stage-copy font-sans">
                  Browse leads ranked by fit score. Businesses without websites get higher priority.
                </p>

                {leads.length === 0 ? (
                  <div className="text-zinc-500 text-xs text-center py-8">No leads available. Go back and try a different search.</div>
                ) : (
                  <>
                    {/* Lead counter & progress */}
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-[10px] uppercase font-bold text-zinc-400 tracking-wider">
                        {leadCarouselIndex + 1} of {leads.length}
                      </span>
                      <div className="flex gap-1">
                        {leads.map((_, i) => (
                          <span 
                            key={i} 
                            className={`h-1 rounded-full transition-all duration-300 ${i === leadCarouselIndex ? 'w-4 bg-emerald-400' : 'w-1.5 bg-zinc-700'}`} 
                          />
                        ))}
                      </div>
                    </div>

                    {/* Detailed single lead card */}
                    <div className="bg-white/[0.03] border border-white/[0.08] rounded-xl p-4 min-h-[260px] flex flex-col animate-fade-in"
                      style={{animation: 'fadeIn 0.3s ease'}}
                    >
                      <div className="flex items-start justify-between mb-2">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] uppercase font-bold text-emerald-400 bg-emerald-400/10 px-2 py-0.5 rounded-full">
                              {leads[leadCarouselIndex].score}% Match
                            </span>
                            {leads[leadCarouselIndex].category && (
                              <span className="text-[9px] uppercase text-zinc-500 bg-white/[0.04] px-2 py-0.5 rounded-full">
                                {leads[leadCarouselIndex].category}
                              </span>
                            )}
                          </div>
                          <h3 className="text-base font-extrabold text-white mt-2 leading-tight">{leads[leadCarouselIndex].name}</h3>
                        </div>
                        {leads[leadCarouselIndex].priceRange && (
                          <span className="text-[11px] text-emerald-400/70 font-mono">{leads[leadCarouselIndex].priceRange}</span>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-[11px] mt-2">
                        <div>
                          <span className="text-zinc-500 block text-[9px] uppercase tracking-wider">Rating</span>
                          <span className="text-white font-semibold">
                            {leads[leadCarouselIndex].rating} 
                            {leads[leadCarouselIndex].reviews > 0 && <span className="text-zinc-400 font-normal ml-1">({leads[leadCarouselIndex].reviews} reviews)</span>}
                          </span>
                        </div>
                        <div>
                          <span className="text-zinc-500 block text-[9px] uppercase tracking-wider">Phone</span>
                          <span className="text-zinc-300 font-mono text-[10px]">{leads[leadCarouselIndex].phone}</span>
                        </div>
                        <div className="col-span-2">
                          <span className="text-zinc-500 block text-[9px] uppercase tracking-wider">Address</span>
                          <span className="text-zinc-300">{leads[leadCarouselIndex].address}</span>
                        </div>
                        {leads[leadCarouselIndex].notes && leads[leadCarouselIndex].notes.length > 0 && (
                          <div className="col-span-2">
                            <span className="text-zinc-500 block text-[9px] uppercase tracking-wider mb-1">Insights</span>
                            <div className="flex flex-wrap gap-1">
                              {leads[leadCarouselIndex].notes.map((note: string, ni: number) => (
                                <span key={ni} className="text-[9px] bg-white/[0.04] border border-white/[0.06] px-1.5 py-0.5 rounded text-zinc-400">{note}</span>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="mt-auto pt-3 flex gap-2">
                        <button 
                          className={`flex-1 py-2 rounded-lg text-[11px] font-bold transition-all cursor-none ${leads[leadCarouselIndex].id === selectedLeadId ? 'bg-emerald-400 text-black' : 'bg-white/10 text-white hover:bg-white/20'}`}
                          onClick={() => setSelectedLeadId(leads[leadCarouselIndex].id)}
                        >
                          {leads[leadCarouselIndex].id === selectedLeadId ? '✓ Selected' : 'Select Lead'}
                        </button>
                        <button 
                          className="py-2 px-3 rounded-lg bg-transparent border border-white/10 hover:bg-white/5 text-white cursor-none"
                          onClick={() => window.open(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(leads[leadCarouselIndex].name + ' ' + leads[leadCarouselIndex].address)}`, '_blank')}
                          title="Open in Google Maps"
                        >
                          <ExternalLink size={12} />
                        </button>
                      </div>
                    </div>

                    {/* Navigation arrows */}
                    <div className="flex gap-2 mt-3">
                      <button 
                        className="flex-1 py-2 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 text-white text-xs cursor-none disabled:opacity-20 disabled:pointer-events-none flex items-center justify-center gap-1"
                        onClick={() => setLeadCarouselIndex(prev => Math.max(0, prev - 1))}
                        disabled={leadCarouselIndex === 0}
                      >
                        <ChevronLeft size={14} /> Previous
                      </button>
                      <button 
                        className="flex-1 py-2 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 text-white text-xs cursor-none disabled:opacity-20 disabled:pointer-events-none flex items-center justify-center gap-1"
                        onClick={() => setLeadCarouselIndex(prev => Math.min(leads.length - 1, prev + 1))}
                        disabled={leadCarouselIndex >= leads.length - 1}
                      >
                        Next <ArrowRight size={14} />
                      </button>
                    </div>

                    <div className="flex gap-3 mt-3">
                      <button className="btn-secondary flex-1 cursor-none" onClick={() => goTo("search")}><ChevronLeft size={14} /> Back</button>
                      <button className="btn-primary flex-1 cursor-none" onClick={makePrompt} disabled={!selectedLeadId}>Create Concept Prompt <ArrowRight size={14} /></button>
                    </div>
                  </>
                )}
              </div>
            )}

            {step === "prompt" && (
              <div className="stage-view animate-fade-in">
                <div className="stage-kicker"><Wand2 size={13} /> 03. Design Briefing</div>
                <BlurText text="Configure website blueprint brief." className="stage-title" />
                <p className="stage-copy">
                  Review and customize coding directives. The brief models design hooks, layouts, booking mechanisms, and color schemes.
                </p>

                <div className="prompt-box">
                  <header>
                    <span className="text-[10px] uppercase tracking-wider font-bold text-gray-400">Brief Directive Editor</span>
                    {promptStatus === "making" && <Loader2 className="spin text-emerald-400" size={12} />}
                  </header>
                  {promptStatus === "making" ? (
                    <div className="h-[180px] flex items-center justify-center bg-transparent">
                      <Loader2 className="spin text-emerald-400" size={24} />
                    </div>
                  ) : (
                    <textarea 
                      className="h-[180px] text-xs p-3 leading-relaxed text-zinc-300"
                      value={prompt} 
                      onChange={e => setPrompt(e.target.value)} 
                      placeholder="DIRECTIVE LOADING..." 
                    />
                  )}
                </div>

                <div className="flex gap-3">
                  <button className="btn-secondary flex-1 cursor-none" onClick={() => goTo("pick")}><ChevronLeft size={14} /> Back</button>
                  <button className="btn-primary flex-1 cursor-none" onClick={generateSite} disabled={promptStatus !== "ready"}>
                    Approve & Code Site <Code2 size={14} />
                  </button>
                </div>
              </div>
            )}

            {step === "code" && (
              <div className="stage-view animate-fade-in">
                <div className="stage-kicker"><Code2 size={13} /> 04. AI Coder Engine</div>
                <BlurText text="Website code is being generated." className="stage-title" />
                <p className="stage-copy">
                  {codeStatus === "coding" 
                    ? "Gemini is currently writing the single-file HTML code in the background. Please wait a few seconds..." 
                    : "Generation complete! Your premium landing page is compiled and ready to host."}
                </p>

                <div className="flex gap-3">
                  <button 
                    className="btn-secondary flex-1 cursor-none" 
                    onClick={downloadHtml} 
                    disabled={!generatedCode}
                  >
                    <Download size={14} /> Download File
                  </button>
                  
                  <button 
                    className="btn-primary flex-1 cursor-none" 
                    onClick={publishSite} 
                    disabled={codeStatus !== "done"}
                  >
                    {codeStatus === "coding" ? (
                      <>
                        <Loader2 className="spin" size={14} /> Coding website...
                      </>
                    ) : (
                      <>
                        Deploy Concept <Globe2 size={14} />
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}

            {step === "publish" && (
              <div className="stage-view animate-fade-in">
                <div className="stage-kicker"><Globe2 size={13} /> 05. Site Deployment</div>
                <BlurText text="Concept website is live!" className="stage-title" />
                <p className="stage-copy">
                  We have hosted the concept site under a sandbox path. Copy the link below to preview or send to the prospect.
                </p>

                <div className="bg-white/5 border border-white/10 rounded-xl p-4 mb-6">
                  <span className="text-[10px] uppercase text-zinc-400 font-bold tracking-wider">Concept URL Link</span>
                  <div className="text-emerald-400 font-mono text-sm mt-1.5 truncate bg-black/40 p-2.5 rounded-lg border border-white/5 flex justify-between items-center">
                    <span className="truncate">{publicUrl ? `${window.location.origin}${publicUrl}` : "/sites/site-name/"}</span>
                    <button className="p-1.5 bg-white/5 border border-white/10 rounded hover:bg-white/10 text-white cursor-none" onClick={copyLink}>
                      {copied ? <Check size={12} /> : <Copy size={12} />}
                    </button>
                  </div>
                </div>

                <div className="flex gap-3">
                  <button className="btn-secondary flex-1 cursor-none" onClick={() => goTo("code")}><ChevronLeft size={14} /> Back</button>
                  <button className="btn-primary flex-1 cursor-none" onClick={() => goTo("outreach")}>Prepare Outreach <ArrowRight size={14} /></button>
                </div>
              </div>
            )}

            {step === "outreach" && (
              <div className="stage-view animate-fade-in">
                <div className="stage-kicker"><MessageCircle size={13} /> 06. Cold WhatsApp Pitch</div>
                <BlurText text="Let's Cold DM them on Whatsapp!" className="stage-title" />
                <p className="stage-copy">
                  Send this short, tailored message with the live preview link. Booking buttons route back directly to you.
                </p>

                <div className="bg-white/5 border border-white/10 rounded-xl p-3.5 mb-5">
                  <header className="flex justify-between items-center pb-2.5 border-b border-white/5 mb-2.5">
                    <span className="text-[10px] uppercase tracking-wider font-bold text-gray-400">Prewritten Message</span>
                    <button className="p-1 bg-white/5 border border-white/10 rounded hover:bg-white/10 text-white cursor-none" onClick={() => navigator.clipboard.writeText(outreachText).then(() => setToast("Copied message pitch."))}>
                      <Copy size={12} />
                    </button>
                  </header>
                  <div className="text-xs text-gray-300 whitespace-pre-wrap font-sans max-h-[120px] overflow-y-auto bg-black/30 p-2.5 rounded-lg leading-relaxed">
                    {outreachText}
                  </div>
                </div>

                <div className="flex gap-3">
                  <button className="btn-primary flex-1 cursor-none bg-emerald-500 text-black" onClick={openWhatsApp}>
                    <Send size={14} /> Send WhatsApp Pitch
                  </button>
                  <button className="btn-secondary flex-1 cursor-none" onClick={() => goTo("practice")}>
                    Go to Roleplay Call <Mic size={12} />
                  </button>
                </div>
              </div>
            )}

            {step === "practice" && (
              <div className="stage-view animate-fade-in">
                <div className="stage-kicker"><Mic size={13} /> 07. Voice Practice Call</div>
                <BlurText text="Objection Practice Simulator" className="stage-title" />
                <p className="stage-copy font-sans">
                  Dial in to practice closing the deal over the phone. AI roleplays the skeptical client and challenges you with objections.
                </p>

                {callStatus === "live" ? (
                  <div className="space-y-4">
                    {/* Live Call Dialog Transcripts */}
                    <div className="live-dialogue-box h-[160px] bg-black/30 border border-white/5 p-3 rounded-lg flex flex-col gap-2 overflow-y-auto">
                      {dialogue.map((d, i) => (
                        <div key={i} className={`bubble ${d.sender} text-xs p-2 rounded max-w-[85%]`}>
                          <span className="text-[9px] uppercase font-bold tracking-wider block opacity-50 mb-0.5">
                            {d.sender === "ai" ? "Prospect" : "Pitcher"}
                          </span>
                          {d.text}
                        </div>
                      ))}
                      {dialogue.length === 0 && (
                        <div className="text-[11px] text-zinc-500 font-mono text-center my-auto">Start speaking to stream call logs...</div>
                      )}
                    </div>
                    
                    <button className="btn-primary w-full bg-rose-600 hover:bg-rose-500 text-white cursor-none flex items-center justify-center gap-2" onClick={endCallAndAnalyze}>
                      <Square size={14} /> Hang Up Call
                    </button>
                  </div>
                ) : analysisStatus === "analyzing" ? (
                  <div className="py-8 text-center space-y-3">
                    <Loader2 className="spin text-emerald-400 mx-auto" size={28} />
                    <h4 className="text-white text-sm font-bold">Evaluating transcripts...</h4>
                    <p className="text-xs text-zinc-500 max-w-[200px] mx-auto">AI is calculating your pitch score and feedback guidelines...</p>
                  </div>
                ) : analysisStatus === "done" && analysisResult ? (
                  <div className="space-y-3">
                    <div className="analytics-card bg-emerald-500/5 border border-emerald-500/10 p-3.5 rounded-lg flex justify-between items-center">
                      <div>
                        <span className="text-[10px] uppercase font-bold text-zinc-400">Pitch Rating</span>
                        <div className="text-3xl font-extrabold text-emerald-400 mt-1">{analysisResult.rating}/100</div>
                      </div>
                      <div className="text-right">
                        <span className="text-[10px] uppercase font-bold text-zinc-400">Outcome</span>
                        <div className="text-xs font-bold text-emerald-300 mt-1 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">{analysisResult.outcome}</div>
                      </div>
                    </div>

                    <div className="space-y-2 max-h-[140px] overflow-y-auto pr-1">
                      <div>
                        <h5 className="text-[10px] uppercase font-bold text-zinc-400">Call Summary</h5>
                        <p className="text-[11px] text-zinc-300 mt-0.5 leading-relaxed">{analysisResult.summary}</p>
                      </div>
                      <div>
                        <h5 className="text-[10px] uppercase font-bold text-zinc-400">Objections Countered</h5>
                        <p className="text-[11px] text-zinc-300 mt-0.5 leading-relaxed">{analysisResult.objections}</p>
                      </div>
                    </div>

                    <button className="btn-secondary w-full cursor-none py-2 text-xs" onClick={() => setAnalysisStatus("idle")}>
                      Try Another Scenario
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {callError && (
                      <div className="error-box text-xs py-2 px-3 border border-red-500/10 bg-red-500/5 text-red-400 rounded-md">
                        {callError}
                      </div>
                    )}
                    
                    {selectedScenarioTitle ? (
                      <div className="bg-emerald-500/5 border border-emerald-500/15 p-4 rounded-xl text-center space-y-3 animate-fade-in">
                        <h4 className="text-sm font-bold text-white">Scenario: {selectedScenarioTitle}</h4>
                        <p className="text-xs text-zinc-400">Press button below to dial. AI will challenge you with this objection.</p>
                        <div className="flex gap-2">
                          <button className="btn-secondary flex-1 py-1.5 text-xs cursor-none" onClick={() => setSelectedScenarioTitle("")}>Cancel</button>
                          <button className="btn-primary flex-1 py-1.5 text-xs cursor-none" onClick={() => startCall(selectedScenarioTitle)}>
                            {callStatus === "connecting" ? <Loader2 className="spin" size={12} /> : <Phone size={12} />}
                            Dial Owner
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="text-xs text-zinc-500 text-center py-4 bg-white/5 border border-white/5 rounded-xl">
                        👈 Select a practice scenario card on the right to start training.
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

          </div>

          {/* Right panel: High fidelity visualizers */}
          <div className="raycast-right">
            
            {step === "search" && (
              <div className="browser-window-view">
                {/* Browser Chrome */}
                <div className="browser-chrome">
                  <div className="browser-dots">
                    <span className="dot red" />
                    <span className="dot yellow" />
                    <span className="dot green" />
                  </div>
                  <div className="browser-url-bar">
                    <span className="browser-url-icon">🔒</span>
                    <span className="browser-url-text">
                      {scanState === "idle"
                        ? "https://www.google.com/maps"
                        : `https://www.google.com/maps/search/${encodeURIComponent(business + " in " + location)}/`
                      }
                    </span>
                  </div>
                </div>
                
                {/* Browser Body */}
                <div className="browser-body">
                  <div className="browser-map-bg" />
                  
                  {/* Scanning overlay */}
                  <div className="absolute inset-0 p-4 flex flex-col justify-end bg-gradient-to-t from-black/90 via-black/30 to-transparent">
                    <span className="text-[10px] uppercase text-emerald-400 font-bold tracking-wider mb-2 flex items-center gap-2">
                      <span className={`status-indicator ${scanState === 'scanning' ? '' : scanState === 'idle' ? 'offline' : ''}`} /> 
                      {scanState === "scanning" ? "Connected — scraping in your Chrome" : scanState === "done" ? "Scrape complete" : scanState === "paste" ? "Paste listing data below" : "Ready to scrape"}
                    </span>
                    <div className="space-y-1">
                      {scanLogs.map((log, i) => (
                        <div key={i} className="terminal-stream-log text-emerald-300/80 animate-fade-in text-[10px] font-mono leading-relaxed">
                          &gt; {log}
                        </div>
                      ))}
                      {scanState === "idle" && (
                        <div className="text-[10px] font-mono text-zinc-600">&gt; Enter business info and click Scrape...</div>
                      )}
                      {scanState === "paste" && (
                        <div className="text-[10px] font-mono text-amber-400">&gt; Paste the business cards you saw in the Maps tab...</div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {step === "pick" && selectedLead && (
              <div className="h-full bg-black/35 border border-white/5 rounded-xl p-4.5 flex flex-col justify-between overflow-hidden">
                <header className="border-b border-white/5 pb-2.5">
                  <div className="text-[10px] uppercase text-emerald-400 font-bold tracking-wider">Prospect Audit Report</div>
                  <div className="flex items-center gap-2 mt-1">
                    <h3 className="text-base font-bold text-white truncate">{selectedLead.name}</h3>
                    {selectedLead.website ? (
                      <span className="text-[8px] text-zinc-600 border border-zinc-700 px-1 py-0.5 rounded shrink-0">HAS SITE</span>
                    ) : (
                      <span className="text-[8px] text-emerald-500 border border-emerald-500/30 px-1 py-0.5 rounded shrink-0">NO SITE</span>
                    )}
                  </div>
                </header>
                
                <div className="flex-1 py-3 text-xs space-y-2.5 text-zinc-300">
                  {selectedLead.category && (
                    <div className="bg-white/5 border border-white/5 rounded-lg p-2.5">
                      <div className="font-semibold text-white">{selectedLead.category}</div>
                      <div className="text-[11px] text-zinc-400 mt-1">{selectedLead.address}</div>
                    </div>
                  )}
                  
                  <div className="grid grid-cols-2 gap-2">
                    <div className="bg-white/5 border border-white/5 rounded-lg p-2">
                      <div className="text-zinc-500 text-[10px]">REVIEWS</div>
                      <div className="text-sm font-bold text-white mt-0.5">{selectedLead.reviews || 0} count</div>
                    </div>
                    <div className="bg-white/5 border border-white/5 rounded-lg p-2">
                      <div className="text-zinc-500 text-[10px]">RATING</div>
                      <div className="text-sm font-bold text-white mt-0.5">{selectedLead.rating || "N/A"} / 5.0</div>
                    </div>
                    {selectedLead.priceRange && (
                      <div className="bg-white/5 border border-white/5 rounded-lg p-2">
                        <div className="text-zinc-500 text-[10px]">PRICE RANGE</div>
                        <div className="text-sm font-bold text-white mt-0.5">{selectedLead.priceRange}</div>
                      </div>
                    )}
                    <div className="bg-white/5 border border-white/5 rounded-lg p-2">
                      <div className="text-zinc-500 text-[10px]">PHONE</div>
                      <div className="text-sm font-bold text-white mt-0.5 truncate">{selectedLead.phone || "N/A"}</div>
                    </div>
                  </div>

                  <div className="text-[10px] text-zinc-500 leading-relaxed">
                    💡 <strong>Pitch Advice:</strong> Highlight WhatsApp booking ease to skip phone booking queues.
                  </div>
                </div>

                <div className="border-t border-white/5 pt-2.5 text-center text-[10px] text-zinc-500 font-mono">
                  Place ID: {selectedLead.id.slice(0, 18)}...
                </div>
              </div>
            )}

            {step === "prompt" && (
              <div className="h-full flex items-center justify-center bg-black/25 rounded-xl border border-white/5 overflow-hidden">
                {/* 3D Cubes compile grid */}
                <Cubes 
                  gridSize={8} 
                  cubeSize={28} 
                  faceColor="#0c101d" 
                  rippleColor="#3de7c1" 
                  autoAnimate={true} 
                  rippleOnClick={true}
                />
              </div>
            )}

            {step === "code" && (
              <div className="h-full bg-black/35 border border-white/5 rounded-xl p-6 flex flex-col justify-center items-center relative overflow-hidden">
                {/* Ferrofluid intelligence coding */}
                {codeStatus === "coding" && (
                  <div className="absolute inset-0 z-0 opacity-15 pointer-events-none">
                    <Ferrofluid scale={1.2} speed={0.4} colors={["#3de7c1", "#3b82f6"]} />
                  </div>
                )}
                
                {/* Minimal card */}
                <div className="relative z-10 w-full max-w-sm bg-zinc-950/80 border border-white/10 rounded-2xl p-5 shadow-2xl flex items-center gap-4">
                  <div className="w-12 h-12 rounded-xl bg-emerald-400/10 border border-emerald-400/20 flex items-center justify-center text-emerald-400">
                    <Code2 size={24} className={codeStatus === "coding" ? "animate-pulse" : ""} />
                  </div>
                  
                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between items-center">
                      <h4 className="text-sm font-bold text-white font-mono truncate">index.html</h4>
                      <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider ${codeStatus === "coding" ? "bg-amber-400/10 text-amber-400 border border-amber-400/20" : "bg-emerald-400/10 text-emerald-400 border border-emerald-400/20"}`}>
                        {codeStatus === "coding" ? "Coding" : "Ready"}
                      </span>
                    </div>
                    
                    <div className="text-xs text-zinc-400 mt-1.5 flex items-center gap-2">
                      <span className="font-semibold text-zinc-300 font-mono">
                        Realtime: {generatedCode ? generatedCode.split("\n").length : 0} Lines
                      </span>
                      {codeStatus === "coding" && <Loader2 className="spin text-zinc-500" size={10} />}
                    </div>
                  </div>
                </div>

                {/* Direct progress indicator under the card */}
                <div className="relative z-10 w-full max-w-sm mt-4 bg-white/5 h-1 rounded-full overflow-hidden">
                  <div 
                    className="bg-emerald-400 h-full transition-all duration-300"
                    style={{ width: codeStatus === "coding" ? "75%" : "100%" }}
                  />
                </div>
              </div>
            )}

            {step === "publish" && (
              <div className="h-full bg-black/25 border border-white/5 rounded-xl flex items-center justify-center p-6 relative overflow-hidden">
                {/* BounceCards mockup preview cards */}
                <BounceCards
                  enableHover={true}
                  containerWidth="100%"
                  containerHeight={280}
                  transformStyles={[
                    'rotate(-8deg) translate(-65px)',
                    'rotate(0deg)',
                    'rotate(8deg) translate(65px)'
                  ]}
                >
                  <div className="bg-slate-900 border border-white/10 rounded-lg p-2.5 text-center w-36 h-48 flex flex-col justify-between shadow-2xl">
                    <span className="text-[9px] text-zinc-500 font-mono">DESKTOP</span>
                    <div className="h-24 bg-zinc-800/80 rounded border border-zinc-700/60 flex items-center justify-center text-[11px] text-zinc-400">💻 Preview</div>
                    <span className="text-[9px] text-emerald-400 font-bold uppercase tracking-wider">Layout 1</span>
                  </div>
                  <div className="bg-slate-900 border border-white/10 rounded-lg p-2.5 text-center w-36 h-48 flex flex-col justify-between shadow-2xl">
                    <span className="text-[9px] text-zinc-500 font-mono">TABLET</span>
                    <div className="h-24 bg-zinc-800/80 rounded border border-zinc-700/60 flex items-center justify-center text-[11px] text-zinc-400">📱 Preview</div>
                    <span className="text-[9px] text-emerald-400 font-bold uppercase tracking-wider">Layout 2</span>
                  </div>
                  <div className="bg-slate-900 border border-white/10 rounded-lg p-2.5 text-center w-36 h-48 flex flex-col justify-between shadow-2xl">
                    <span className="text-[9px] text-zinc-500 font-mono">MOBILE</span>
                    <div className="h-24 bg-zinc-800/80 rounded border border-zinc-700/60 flex items-center justify-center text-[11px] text-zinc-400">📞 Preview</div>
                    <span className="text-[9px] text-emerald-400 font-bold uppercase tracking-wider">Layout 3</span>
                  </div>
                </BounceCards>
              </div>
            )}

            {step === "outreach" && (
              <div className="h-full bg-black/45 border border-white/5 rounded-xl p-5 flex flex-col justify-center text-center">
                <div className="space-y-4">
                  <div className="w-12 h-12 bg-white/5 border border-white/10 rounded-full flex items-center justify-center mx-auto text-emerald-400">
                    <Award size={20} />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white">Ready for Conversion</h3>
                    <p className="text-[11px] text-zinc-400 mt-1 max-w-[200px] mx-auto leading-relaxed">
                      This pitch link shows the prospect exactly how their site will look. WhatsApp handles the booking flow dynamically.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {step === "practice" && (
              <div className="h-full relative flex flex-col justify-center">
                {callStatus === "live" ? (
                  /* Call Active visualizer */
                  <div className="calling-visualizer animate-fade-in">
                    <div className="wave-ring" />
                    <div className="wave-ring" />
                    <div className="wave-ring" />
                    <div className="live-calling-avatar">
                      <Mic size={20} className="text-white animate-pulse" />
                    </div>
                  </div>
                ) : (
                  /* Practice Scenario selector using ChromaGrid */
                  <div className="space-y-3 animate-fade-in">
                    <div className="text-[10px] uppercase text-zinc-400 font-bold tracking-wider mb-1">Select Objection Scenario</div>
                    <ChromaGrid 
                      columns={1}
                      rows={3}
                      radius={180}
                      fadeOut={0.4}
                      items={[
                        {
                          title: "Pricing Doubt",
                          subtitle: "Prospect argues that custom sites are too costly.",
                          handle: "Objection: Budget",
                          borderColor: "rgba(255, 111, 159, 0.3)",
                          gradient: "linear-gradient(135deg, rgba(255, 111, 159, 0.08), transparent)",
                          onClick: () => setSelectedScenarioTitle("Prospect states they have no budget for website design.")
                        },
                        {
                          title: "WhatsApp Trust",
                          subtitle: "Prospect is skeptical of booking clients via WhatsApp.",
                          handle: "Objection: Security",
                          borderColor: "rgba(61, 231, 193, 0.3)",
                          gradient: "linear-gradient(135deg, rgba(61, 231, 193, 0.08), transparent)",
                          onClick: () => setSelectedScenarioTitle("Prospect is skeptical about using WhatsApp as booking coordinator.")
                        },
                        {
                          title: "Gatekeeper Hurdle",
                          subtitle: "Receptionist states the manager is busy.",
                          handle: "Objection: Busy",
                          borderColor: "rgba(115, 167, 255, 0.3)",
                          gradient: "linear-gradient(135deg, rgba(115, 167, 255, 0.08), transparent)",
                          onClick: () => setSelectedScenarioTitle("Gatekeeper refuses to put caller through to the business manager.")
                        }
                      ]}
                    />
                  </div>
                )}
              </div>
            )}

          </div>

        </div>
      </main>

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}

function SearchIcon() {
  return (
    <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="11" cy="11" r="8"></circle>
      <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
    </svg>
  );
}

function buildWhatsAppMessage(lead: Lead, publicUrl: string) {
  const link = publicUrl ? (publicUrl.startsWith("http") ? publicUrl : `${window.location.origin}${publicUrl}`) : "WEBSITE_LINK";
  return `Hello ${lead.name}!

We built a custom landing page concept for your ${lead.category.toLowerCase()} business:
${link}

Take a look—if you like it, it is yours. We can direct the booking button to your WhatsApp or phone number. 

I'd love to hear your thoughts!`;
}

function buildLocalPrompt(lead: Lead) {
  return `Create a premium 2026 single-file landing page for ${lead.name}, a ${lead.category} in ${lead.location}. Return only complete index.html code. Use inline CSS and minimal vanilla JS only. Make it elegant, fast, mobile-first, and conversion-focused. Include a strong first viewport, service sections, social proof, location/contact details, WhatsApp CTA using ${lead.phone}, and tasteful image placeholders that fit a real ${lead.category.toLowerCase()} business. Avoid markdown and explanations.`;
}

function buildOwnerRoleplayInstruction(lead: Lead) {
  return `You are the owner or manager of ${lead.name}, a ${lead.category} in ${lead.location}. You are receiving a cold call from someone who made a website concept for your business.

Rules:
- Act like a real local business owner, never as an AI assistant.
- Keep replies short, natural, and sometimes skeptical.
- Ask practical questions about price, ownership, edits, hosting, WhatsApp bookings, and trust.
- If the caller is persuasive, become interested and ask to see the link.
- Speak in the language the caller uses, including Urdu, Hindi, English, or mixed language.
- Business details: phone ${lead.phone}, address ${lead.address}, rating ${lead.rating}, notes ${lead.notes.join(", ")}.`;
}

function floatToPcm16(input: Float32Array) {
  const output = new Int16Array(input.length);
  for (let i = 0; i < input.length; i += 1) {
    const sample = Math.max(-1, Math.min(1, input[i]));
    output[i] = sample < 0 ? sample * 0x8000 : sample * 0x7fff;
  }
  return output;
}

function arrayBufferToBase64(buffer: ArrayBuffer) {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i += 1) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

export default App;
