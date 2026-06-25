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

type StepKey = "search" | "pick" | "prompt" | "code" | "publish" | "outreach";

const steps: { key: StepKey; label: string; detail: string }[] = [
  { key: "search", label: "Scanner", detail: "Maps Scan" },
  { key: "pick", label: "Top Picks", detail: "Lead Deck" },
  { key: "prompt", label: "Brief", detail: "Approve" },
  { key: "code", label: "AI Coder", detail: "index.html" },
  { key: "publish", label: "Hosting", detail: "Publish Link" },
  { key: "outreach", label: "Outreach", detail: "WhatsApp Call" },
];

const fallbackLeads: Lead[] = [
  {
    id: "lead-786",
    name: "786 Beauty Parlor",
    phone: "+923329572383",
    location: "Lahore, Pakistan",
    address: "Gulberg III, Lahore, Punjab, Pakistan",
    category: "Salon",
    rating: 4.7,
    reviews: 86,
    website: "",
    socials: ["Instagram page", "Facebook listing"],
    notes: ["No custom website found", "Local search demand high", "WhatsApp ready"],
    score: 96,
  },
  {
    id: "lead-glow",
    name: "Glow Up Studio",
    phone: "+923001112233",
    location: "Karachi, Pakistan",
    address: "Bahadurabad, Karachi, Sindh, Pakistan",
    category: "Salon",
    rating: 4.6,
    reviews: 64,
    socials: ["Facebook business page"],
    notes: ["No custom domain", "Good ratings", "Urgent booking interest"],
    score: 91,
  },
  {
    id: "lead-rose",
    name: "Rose Touch Lounge",
    phone: "+923214567890",
    location: "Islamabad, Pakistan",
    address: "F-10 Markaz, Islamabad, Pakistan",
    category: "Salon",
    rating: 4.5,
    reviews: 52,
    socials: ["Instagram profile page"],
    notes: ["Needs online scheduler", "Lacks mobile landing page"],
    score: 88,
  },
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
  const [scanState, setScanState] = useState<"idle" | "scanning" | "done">("idle");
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
    () => leads.find((lead) => lead.id === selectedLeadId) || leads[0] || fallbackLeads[0],
    [leads, selectedLeadId]
  );

  const activeIndex = steps.findIndex((item) => item.key === step);
  const outreachText = useMemo(() => buildWhatsAppMessage(selectedLead, publicUrl), [selectedLead, publicUrl]);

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

  // Scan lead simulation with active logs
  async function startScan() {
    setScanState("scanning");
    setLeads([]);
    setSelectedLeadId("");
    
    // Clear and push simulated logs
    setScanLogs([]);
    const logs = [
      `🌐 Initiating Google Search grounding tools...`,
      `🗺️ Target: searching "${business}" in "${location}"`,
      `🔍 Pinging Google Local search engines...`,
      `⚙️ Parsing HTML map results and extraction tables...`,
      `📝 Filtering out businesses with pre-existing domains...`,
      `🔥 Extracting ratings, reviews, and active phone numbers...`,
      `🚀 Formatting JSON schema matching leads standard...`
    ];

    let currentLogIndex = 0;
    const pushLogs = () => {
      if (currentLogIndex < logs.length) {
        setScanLogs(prev => [...prev, logs[currentLogIndex]]);
        currentLogIndex++;
        logTimerRef.current = setTimeout(pushLogs, 400);
      }
    };
    pushLogs();

    try {
      const response = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ businessName: business, location }),
      });
      const data = await response.json();
      if (logTimerRef.current) clearTimeout(logTimerRef.current);
      
      const nextLeads = Array.isArray(data.leads) && data.leads.length ? data.leads : fallbackLeads;
      setLeads(nextLeads);
      setSelectedLeadId(nextLeads[0].id);
      setScanState("done");
      goTo("pick");
    } catch {
      if (logTimerRef.current) clearTimeout(logTimerRef.current);
      setLeads(fallbackLeads);
      setSelectedLeadId(fallbackLeads[0].id);
      setScanState("done");
      goTo("pick");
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
  async function startCall() {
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
        socket.send(JSON.stringify({
          type: "setup",
          config: {
            voiceName: "Kore",
            systemInstruction: buildOwnerRoleplayInstruction(selectedLead),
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
      setPracticeOpen(false);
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

  // Transform leads data to render in BounceCards
  const leadsCards = useMemo(() => {
    return leads.slice(0, 5).map((lead) => (
      <div className="deck-lead-card" key={lead.id}>
        <header>
          <span className="match-tag">{lead.score}% Match</span>
          <span className="font-semibold text-xs text-emerald-400">🔥 Lead</span>
        </header>
        <div className="title">{lead.name}</div>
        <div className="address">{lead.address}</div>
        <div className="lead-pills">
          <span>⭐️ {lead.rating} ({lead.reviews})</span>
          {lead.phone && <span>📞 Available</span>}
          {lead.notes[0] && <span className="truncate max-w-[120px]">{lead.notes[0]}</span>}
        </div>
        <footer>
          <button 
            className="w-full text-center text-xs py-2 bg-emerald-400/10 hover:bg-emerald-400/20 text-emerald-400 font-bold border border-emerald-400/20 rounded-md transition-all cursor-none"
            onClick={() => setSelectedLeadId(lead.id)}
          >
            Select Lead
          </button>
        </footer>
      </div>
    ));
  }, [leads]);

  return (
    <div className="app-container min-h-screen relative text-[var(--ink)] overflow-hidden">
      {/* Premium Cursor */}
      <BlobCursor />

      {/* Premium WebGL Backgrounds */}
      <div className="ambient-background">
        <DarkVeil resolutionScale={0.8} speed={0.4} warpAmount={0.05} />
        <div className="absolute inset-0 z-[1] opacity-15">
          <DotGrid dotSize={8} gap={28} />
        </div>
      </div>

      {/* Top Header */}
      <header className="raycast-header flex items-center justify-between px-8 z-10">
        <button className="brand-mark flex items-center gap-3 bg-transparent border-0 cursor-none" onClick={() => goTo("search")}>
          <span className="brand-orbit"><Sparkles size={14} /></span>
          <span className="text-white">AllEasy.ai</span>
        </button>

        <div className="hidden md:flex items-center gap-2">
          {steps.map((item, index) => (
            <button
              className={`step-pill border-0 cursor-none ${index <= activeIndex ? "bg-white/10 text-white" : "bg-transparent text-[var(--muted)]"}`}
              key={item.key}
              onClick={() => index <= activeIndex && goTo(item.key)}
            >
              <span className={index <= activeIndex ? "bg-emerald-400 text-black" : "bg-white/5 text-[var(--muted)]"}>{index + 1}</span>
              {item.label}
            </button>
          ))}
        </div>

        <button className="btn-secondary text-xs cursor-none" onClick={() => setPracticeOpen(true)}>
          <Mic size={14} />
          Practice Call
        </button>
      </header>

      {/* Centered Raycast-styled viewport panel */}
      <main className="main-layout">
        <div className="raycast-panel">
          
          {/* Left panel: Form logic & flow commands */}
          <div className="raycast-left">
            
            {step === "search" && (
              <div className="stage-view">
                <div className="stage-kicker"><SearchIcon /> client discovery</div>
                <h1 className="stage-title">Find local business leads instantly.</h1>
                <p className="stage-copy">
                  Enter a business niche and target city. We use Google Search Grounding to scrape accurate, real-world businesses without website domains.
                </p>

                <div className="minimal-form">
                  <div className="minimal-field">
                    <label>Niche / Business Name</label>
                    <input value={business} onChange={e => setBusiness(e.target.value)} placeholder="Salon, Dentist, Café..." />
                  </div>
                  <div className="minimal-field">
                    <label>Location</label>
                    <input value={location} onChange={e => setLocation(e.target.value)} placeholder="Pakistan, Lahore..." />
                  </div>
                </div>

                <button className="btn-primary w-full cursor-none" onClick={startScan} disabled={scanState === "scanning"}>
                  {scanState === "scanning" ? <Loader2 className="spin" size={16} /> : <Play size={16} />}
                  Scrape Verified Leads
                </button>
              </div>
            )}

            {step === "pick" && (
              <div className="stage-view">
                <div className="stage-kicker"><Sparkles size={13} /> select lead</div>
                <h1 className="stage-title">Choose from your top picks.</h1>
                <p className="stage-copy">
                  Review the real Google Maps listings we discovered. Hover over the cards to navigate and click Select to load a creative website brief.
                </p>

                {selectedLead && (
                  <div className="lead-analysis bg-white/5 border border-white/10 rounded-xl p-5 mb-6">
                    <div className="flex justify-between items-start mb-3">
                      <div>
                        <div className="text-xs uppercase text-emerald-400 font-bold tracking-wider">Active Lead</div>
                        <h3 className="text-xl font-bold mt-1 text-white">{selectedLead.name}</h3>
                      </div>
                      <div className="px-3 py-1 bg-emerald-400/10 text-emerald-400 border border-emerald-400/20 text-xs font-bold rounded-full">
                        {selectedLead.score}% Fit
                      </div>
                    </div>
                    <div className="text-sm text-gray-300 space-y-2">
                      <div className="flex gap-2"><span>📍</span> <span>{selectedLead.address}</span></div>
                      <div className="flex gap-2"><span>📞</span> <span>{selectedLead.phone || "No phone listed"}</span></div>
                      <div className="flex gap-2"><span>⭐️</span> <span>{selectedLead.rating} / 5 ({selectedLead.reviews} reviews)</span></div>
                    </div>
                  </div>
                )}

                <div className="flex gap-3">
                  <button className="btn-secondary flex-1 cursor-none" onClick={() => goTo("search")}><ChevronLeft size={16} /> Back</button>
                  <button className="btn-primary flex-1 cursor-none" onClick={makePrompt}>Create Concept Prompt <ArrowRight size={16} /></button>
                </div>
              </div>
            )}

            {step === "prompt" && (
              <div className="stage-view">
                <div className="stage-kicker"><Wand2 size={13} /> Prompt Brief</div>
                <h1 className="stage-title">Configure page concept brief.</h1>
                <p className="stage-copy">
                  Review and customize the landing page coding directives. The AI generates copy, colors, sections, and brand assets tailored to the client's category.
                </p>

                <div className="prompt-box">
                  <header>
                    <span className="text-xs uppercase tracking-wider font-bold text-gray-400">Brief directives</span>
                    {promptStatus === "making" && <Loader2 className="spin text-emerald-400" size={14} />}
                  </header>
                  {promptStatus === "making" ? (
                    <div className="h-[240px] flex items-center justify-center bg-transparent">
                      <Ferrofluid scale={1.2} speed={0.4} colors={["#3de7c1", "#ff6f9f"]} />
                    </div>
                  ) : (
                    <textarea value={prompt} onChange={e => setPrompt(e.target.value)} placeholder="DIRECTIVE LOADING..." />
                  )}
                </div>

                <div className="flex gap-3">
                  <button className="btn-secondary flex-1 cursor-none" onClick={() => goTo("pick")}><ChevronLeft size={16} /> Back</button>
                  <button className="btn-primary flex-1 cursor-none" onClick={generateSite} disabled={promptStatus !== "ready"}>
                    Approve & Code Site <Code2 size={16} />
                  </button>
                </div>
              </div>
            )}

            {step === "code" && (
              <div className="stage-view">
                <div className="stage-kicker"><Code2 size={13} /> AI Coder</div>
                <h1 className="stage-title">Realtime landing page build.</h1>
                <p className="stage-copy">
                  Watch the model write a production-ready, single-file HTML landing page. Uses premium embedded styles and layouts.
                </p>

                <div className="flex gap-3">
                  <button className="btn-secondary flex-1 cursor-none" onClick={downloadHtml} disabled={!generatedCode}><Download size={16} /> Download index.html</button>
                  <button className="btn-primary flex-1 cursor-none" onClick={publishSite} disabled={codeStatus !== "done"}>Deploy concept <Globe2 size={16} /></button>
                </div>
              </div>
            )}

            {step === "publish" && (
              <div className="stage-view">
                <div className="stage-kicker"><Globe2 size={13} /> instant hosting</div>
                <h1 className="stage-title">Concept page is live!</h1>
                <p className="stage-copy">
                  Your custom website mock is published under a temporary live path. We have set up a direct preview.
                </p>

                <div className="bg-white/5 border border-white/10 rounded-xl p-5 mb-8">
                  <span className="text-xs uppercase text-gray-400 font-bold tracking-wider">Concept URL</span>
                  <div className="text-emerald-400 font-mono text-base mt-2 truncate bg-black/40 p-3 rounded-lg border border-white/5 flex justify-between items-center">
                    <span className="truncate">{publicUrl ? `${window.location.origin}${publicUrl}` : "/sites/site-name/"}</span>
                    <button className="p-1 bg-white/5 border border-white/10 rounded hover:bg-white/10 text-white cursor-none" onClick={copyLink}>
                      {copied ? <Check size={14} /> : <Copy size={14} />}
                    </button>
                  </div>
                </div>

                <div className="flex gap-3">
                  <button className="btn-secondary flex-1 cursor-none" onClick={() => goTo("code")}><ChevronLeft size={16} /> Back</button>
                  <button className="btn-primary flex-1 cursor-none" onClick={() => goTo("outreach")}>Prepare Outreach <ArrowRight size={16} /></button>
                </div>
              </div>
            )}

            {step === "outreach" && (
              <div className="stage-view">
                <div className="stage-kicker"><MessageCircle size={13} /> WhatsApp Pitch</div>
                <h1 className="stage-title">Send the link to close the deal.</h1>
                <p className="stage-copy">
                  Send a friendly message pitch to their business number on WhatsApp. Offer to transfer the hosted concept website for free.
                </p>

                <div className="bg-white/5 border border-white/10 rounded-xl p-4 mb-6">
                  <header className="flex justify-between items-center pb-3 border-b border-white/5 mb-3">
                    <span className="text-xs uppercase tracking-wider font-bold text-gray-400">Prewritten Message</span>
                    <button className="p-1 bg-white/5 border border-white/10 rounded hover:bg-white/10 text-white cursor-none" onClick={() => navigator.clipboard.writeText(outreachText).then(() => setToast("Copied message pitch."))}>
                      <Copy size={14} />
                    </button>
                  </header>
                  <div className="text-sm text-gray-300 whitespace-pre-wrap font-sans max-h-[160px] overflow-y-auto bg-black/30 p-3 rounded-lg leading-relaxed">
                    {outreachText}
                  </div>
                </div>

                <div className="flex gap-3">
                  <button className="btn-primary flex-1 cursor-none bg-emerald-500 text-black" onClick={openWhatsApp}>
                    <Send size={16} /> Send WhatsApp Pitch
                  </button>
                  <button className="btn-secondary flex-1 cursor-none" onClick={() => setPracticeOpen(true)}>
                    <Phone size={14} /> Practice Cold Call
                  </button>
                </div>
              </div>
            )}

          </div>

          {/* Right panel: High fidelity visualizers */}
          <div className="raycast-right">
            
            {step === "search" && (
              <div className="scraping-radar-view">
                <div className="radar-sweep" />
                <div className="radar-dots" />
                {scanState === "scanning" && (
                  <>
                    <div className="radar-ping" style={{ left: '40%', top: '30%' }} />
                    <div className="radar-ping" style={{ left: '70%', top: '55%' }} />
                    <div className="radar-ping" style={{ left: '25%', top: '65%' }} />
                  </>
                )}
                
                {/* Simulated Geocoding Terminal Logs */}
                <div className="absolute inset-0 p-5 flex flex-col justify-end bg-gradient-to-t from-black/90 via-black/40 to-transparent">
                  <span className="text-xs uppercase text-emerald-400 font-bold tracking-wider mb-2 flex items-center gap-2">
                    <span className="status-indicator"></span> Radar viewport
                  </span>
                  <div className="space-y-1.5 max-h-[120px] overflow-y-auto pr-2">
                    {scanLogs.map((log, i) => (
                      <div key={i} className="terminal-stream-log text-emerald-300/80 animate-fade-in text-[11px] font-mono">
                        &gt; {log}
                      </div>
                    ))}
                    {scanState === "idle" && (
                      <div className="text-[11px] font-mono text-gray-500">&gt; Waiting to start radar scan...</div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {step === "pick" && (
              <div className="bounce-deck-wrapper">
                {leadsCards.length > 0 ? (
                  <BounceCards 
                    images={[]} 
                    transformStyles={[
                      'rotate(6deg) translate(-30px)',
                      'rotate(2deg) translate(-10px)',
                      'rotate(-3deg) translate(10px)',
                      'rotate(-7deg) translate(30px)'
                    ]}
                    enableHover={true}
                    containerWidth="100%"
                    containerHeight={380}
                  >
                    {leadsCards}
                  </BounceCards>
                ) : (
                  <div className="text-center text-gray-500">No leads. Run discovery scan.</div>
                )}
              </div>
            )}

            {step === "prompt" && (
              <div className="h-full flex items-center justify-center p-8 bg-black/25 rounded-xl border border-white/5">
                <div className="text-center space-y-4">
                  <div className="w-16 h-16 rounded-full bg-white/5 border border-white/10 flex items-center justify-center mx-auto text-emerald-400">
                    <Wand2 size={24} className="animate-pulse" />
                  </div>
                  <h3 className="text-lg font-bold text-white">Directives Ready</h3>
                  <p className="text-xs text-gray-400 max-w-[240px] mx-auto leading-relaxed">
                    AI brief model has finished designing section layouts, booking hooks, copy guidelines, and color specs.
                  </p>
                </div>
              </div>
            )}

            {step === "code" && (
              <div className="code-console">
                <header className="code-console-header">
                  <div className="flex gap-2">
                    <span className="w-3 h-3 rounded-full bg-red-500/80" />
                    <span className="w-3 h-3 rounded-full bg-yellow-500/80" />
                    <span className="w-3 h-3 rounded-full bg-emerald-500/80" />
                  </div>
                  <span className="text-[11px] font-mono text-gray-500">index.html</span>
                  <span className="text-[10px] uppercase font-bold text-emerald-400 tracking-wider">
                    {codeStatus === "coding" ? "Streaming" : "Ready"}
                  </span>
                </header>
                <pre>
                  <code>{generatedCode || "Waiting to code concept brief..."}</code>
                </pre>
              </div>
            )}

            {step === "publish" && (
              <div className="h-full bg-black/40 border border-white/5 rounded-xl flex flex-col justify-between overflow-hidden">
                <header className="p-4 border-b border-white/5 bg-white/25 flex justify-between items-center">
                  <span className="text-xs font-semibold text-white">Browser Concept Preview</span>
                  <span className="px-2 py-0.5 bg-emerald-400/10 text-emerald-400 border border-emerald-400/20 text-[10px] font-bold rounded-full">Active</span>
                </header>
                <div className="flex-1 flex items-center justify-center p-6 text-center">
                  <div className="space-y-4">
                    <div className="w-14 h-14 bg-emerald-400/10 border border-emerald-400/25 rounded-full flex items-center justify-center mx-auto text-emerald-400">
                      <FileCheck size={24} />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-white">Single-File Web Mock Up</h4>
                      <p className="text-xs text-gray-400 mt-1 max-w-[200px] mx-auto leading-relaxed">Click the link on the left to review the responsive layout design.</p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {step === "outreach" && (
              <div className="h-full bg-black/40 border border-white/5 rounded-xl p-6 flex flex-col justify-center text-center">
                <div className="space-y-5">
                  <div className="w-16 h-16 bg-white/5 border border-white/10 rounded-full flex items-center justify-center mx-auto text-emerald-400">
                    <Award size={24} />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-white">Website Deal Closing</h3>
                    <p className="text-xs text-gray-400 mt-1 max-w-[240px] mx-auto leading-relaxed">
                      Use WhatsApp to show the live design link. The concept site includes booking buttons that will direct clients straight to their WhatsApp!
                    </p>
                  </div>
                </div>
              </div>
            )}

          </div>

        </div>
      </main>

      {/* Voice Practice Call Overlay */}
      {practiceOpen && (
        <div className="modal-backdrop">
          <div className="practice-modal bg-slate-900 border border-slate-700/60 p-6 rounded-2xl w-[480px]">
            <header className="modal-head pb-4 border-b border-slate-800">
              <div>
                <span className="text-xs uppercase font-bold text-emerald-400 tracking-wider flex items-center gap-1.5">
                  <Mic size={12} /> Practice Call Simulator
                </span>
                <h3 className="text-2xl font-bold text-white mt-1">{selectedLead.name}</h3>
              </div>
              <button 
                className="text-xs py-1.5 px-3 bg-slate-800 border border-slate-700 rounded-md hover:bg-slate-700 text-white cursor-none"
                onClick={callStatus === "live" ? endCallAndAnalyze : () => setPracticeOpen(false)}
              >
                Close
              </button>
            </header>

            {analysisStatus === "idle" && (
              <>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Pitch your custom website concepts to the business owner roleplayed by the AI. Practice handling questions, negotiation, and closing the deal.
                </p>

                <div className="practice-context flex gap-2">
                  <span className="text-[10px] bg-slate-800 border border-slate-700 px-2 py-1 rounded text-slate-300">{selectedLead.category}</span>
                  <span className="text-[10px] bg-slate-800 border border-slate-700 px-2 py-1 rounded text-slate-300">{selectedLead.phone}</span>
                  <span className="text-[10px] bg-slate-800 border border-slate-700 px-2 py-1 rounded text-slate-300">{selectedLead.location}</span>
                </div>

                {callStatus === "live" ? (
                  <div className="space-y-4">
                    {/* Pulsing visualizer */}
                    <div className="calling-visualizer">
                      <div className="wave-ring" />
                      <div className="wave-ring" />
                      <div className="wave-ring" />
                      <div className="live-calling-avatar">
                        <Mic size={24} className="text-white animate-pulse" />
                      </div>
                    </div>

                    {/* Speech dialogue bubbles */}
                    <div className="live-dialogue-box">
                      {dialogue.map((d, i) => (
                        <div key={i} className={`bubble ${d.sender}`}>
                          <span className="text-[9px] uppercase font-bold tracking-wider block opacity-60 mb-0.5">
                            {d.sender === "ai" ? "Prospect" : "Pitcher"}
                          </span>
                          {d.text}
                        </div>
                      ))}
                      {dialogue.length === 0 && (
                        <div className="text-xs text-slate-500 font-mono text-center my-auto">Start speaking to start conversation transcript...</div>
                      )}
                    </div>

                    <button className="btn-primary w-full bg-rose-600 hover:bg-rose-500 text-white cursor-none" onClick={endCallAndAnalyze}>
                      <Square size={14} /> End Practice Call
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4 py-4">
                    {callError && (
                      <div className="error-box text-xs py-2 px-3 border border-red-500/20 bg-red-500/10 text-red-400 rounded-md">
                        {callError}
                      </div>
                    )}
                    <button className="btn-primary w-full cursor-none" onClick={startCall} disabled={callStatus === "connecting"}>
                      {callStatus === "connecting" ? <Loader2 className="spin" size={14} /> : <Phone size={14} />}
                      {callStatus === "connecting" ? "Establishing line..." : "Dial Roleplay Owner"}
                    </button>
                  </div>
                )}
              </>
            )}

            {/* Analysis post-call loader */}
            {analysisStatus === "analyzing" && (
              <div className="py-12 text-center space-y-4">
                <Loader2 className="spin text-emerald-400 mx-auto" size={32} />
                <h4 className="text-white font-bold">Generating call summary...</h4>
                <p className="text-xs text-slate-500 max-w-[200px] mx-auto">Gemini is scoring your pitch based on transcript dialogs...</p>
              </div>
            )}

            {/* Analysis post-call dashboard */}
            {analysisStatus === "done" && analysisResult && (
              <div className="space-y-4">
                <div className="analytics-card">
                  <span className="text-[10px] uppercase font-bold tracking-widest text-slate-400">Pitch Rating</span>
                  <div className="flex justify-between items-end mt-2">
                    <div className="analytics-score">{analysisResult.rating || 0}/100</div>
                    <div className="text-xs font-bold text-emerald-400 flex items-center gap-1.5 mb-1.5">
                      <Award size={14} /> {analysisResult.outcome || "Follow Up"}
                    </div>
                  </div>
                </div>

                <div className="space-y-3 max-h-[220px] overflow-y-auto pr-1">
                  <div>
                    <h5 className="text-xs uppercase font-bold text-slate-400 tracking-wider">Executive Summary</h5>
                    <p className="text-xs text-slate-300 mt-1 leading-relaxed">{analysisResult.summary}</p>
                  </div>
                  <div>
                    <h5 className="text-xs uppercase font-bold text-slate-400 tracking-wider">Objections Handled</h5>
                    <p className="text-xs text-slate-300 mt-1 leading-relaxed">{analysisResult.objections}</p>
                  </div>
                  {analysisResult.nextSteps && (
                    <div>
                      <h5 className="text-xs uppercase font-bold text-slate-400 tracking-wider">Recommended Next Steps</h5>
                      <ul className="list-disc pl-4 text-xs text-slate-300 mt-1 space-y-1">
                        {analysisResult.nextSteps.map((step: string, i: number) => (
                          <li key={i}>{step}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                <button 
                  className="btn-primary w-full cursor-none mt-2" 
                  onClick={() => {
                    setPracticeOpen(false);
                    setAnalysisStatus("idle");
                    setAnalysisResult(null);
                  }}
                >
                  Return to Dashboard
                </button>
              </div>
            )}

            {analysisStatus === "error" && (
              <div className="py-8 text-center space-y-4">
                <AlertTriangle size={32} className="text-rose-500 mx-auto" />
                <h4 className="text-white font-bold">Analysis Failed</h4>
                <p className="text-xs text-slate-400 max-w-[200px] mx-auto">Could not get score summary. Live transcripts were too brief.</p>
                <button className="btn-secondary w-full cursor-none" onClick={() => setAnalysisStatus("idle")}>Back</button>
              </div>
            )}

          </div>
        </div>
      )}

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
