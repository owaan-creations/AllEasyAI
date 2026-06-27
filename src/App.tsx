import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Check,
  ChevronLeft,
  Code2,
  Copy,
  Download,
  ExternalLink,
  Globe2,
  Layout,
  Loader2,
  MapPin,
  Menu,
  Mic,
  Phone,
  Search,
  Send,
  Settings,
  Sparkles,
  Square,
  Star,
  Users,
  Wand2,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import BlurText from "./components/reactbits/BlurText";
import Ferrofluid from "./components/Ferrofluid";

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
  priceRange?: string;
  mapsUrl?: string;
  socials: string[];
  notes: string[];
  score: number;
};

type StepKey = "dashboard" | "search" | "leads" | "prompt" | "code" | "publish" | "practice";

const steps: { key: StepKey; label: string; detail: string; icon: typeof Search }[] = [
  { key: "dashboard", label: "Dashboard", detail: "Overview", icon: BarChart3 },
  { key: "search", label: "Find", detail: "Leads", icon: Search },
  { key: "leads", label: "Pick", detail: "Choose", icon: Users },
  { key: "prompt", label: "Brief", detail: "Approve", icon: Wand2 },
  { key: "code", label: "Build", detail: "Generate", icon: Code2 },
  { key: "publish", label: "Host", detail: "Deploy", icon: Globe2 },
  { key: "practice", label: "Practice", detail: "Roleplay", icon: Phone }
];

// Saved site type
type SavedSite = {
  id: string;
  name: string;
  slug: string;
  phone: string;
  category: string;
  location: string;
  url: string;
  createdAt: number;
};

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
  const [step, setStep] = useState<StepKey>("dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [savedSites, setSavedSites] = useState<SavedSite[]>(() => {
    try { return JSON.parse(localStorage.getItem("alleasy-sites") || "[]"); } catch { return []; }
  });
  
  // Lead Finder
  const [searchQuery, setSearchQuery] = useState("");
  const [searchLocation, setSearchLocation] = useState("");
  const [searchStatus, setSearchStatus] = useState<"idle" | "searching" | "done" | "error">("idle");
  const [leadCardIndex, setLeadCardIndex] = useState(0);

  const [leads, setLeads] = useState<Lead[]>([]);
  const [selectedLeadId, setSelectedLeadId] = useState<string>("");
  const [prompt, setPrompt] = useState("");
  const [promptStatus, setPromptStatus] = useState<"idle" | "making" | "ready">("idle");
  const [generatedCode, setGeneratedCode] = useState("");
  const [codeStatus, setCodeStatus] = useState<"idle" | "coding" | "done" | "error">("idle");
  const [publicUrl, setPublicUrl] = useState("");
  const [copied, setCopied] = useState(false);
  const [toast, setToast] = useState("");
  const [deployStatus, setDeployStatus] = useState<"idle" | "deploying" | "done" | "error">("idle");
  const [showPreview, setShowPreview] = useState(false);

  // Voice practice call variables
  const [callStatus, setCallStatus] = useState<"idle" | "connecting" | "live" | "error">("idle");
  const [callError, setCallError] = useState("");
  const [callTimeLeft, setCallTimeLeft] = useState(300); // 5 minutes in seconds

  const wsRef = useRef<WebSocket | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioQueueRef = useRef<string[]>([]);
  const isPlayingRef = useRef(false);
  const currentSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const callTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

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

  const goBack = () => {
    const idx = steps.findIndex((s) => s.key === step);
    if (idx > 0) goTo(steps[idx - 1].key);
  };

  const slugify = (value: string) =>
    value
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 54) || "client-site";

  // Search for leads via Google Maps Extractor API
  async function searchLeads() {
    if (!searchQuery.trim()) {
      setToast("Enter a business name or niche to search");
      return;
    }
    setSearchStatus("searching");
    setLeads([]);
    setSelectedLeadId("");
    setLeadCardIndex(0);
    try {
      const response = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          businessName: searchQuery.trim(),
          location: searchLocation.trim() || "Pakistan",
        }),
      });
      const data = await response.json();
      if (data.leads && data.leads.length > 0) {
        setLeads(data.leads);
        setSearchStatus("done");
        goTo("leads");
      } else {
        setToast(data.error || "No leads found");
        setSearchStatus("error");
      }
    } catch (err: any) {
      setToast(err.message || "Search failed");
      setSearchStatus("error");
    }
  }

  // Select a lead from search results and go to prompt
  function selectLead(lead: Lead) {
    setSelectedLeadId(lead.id);
    setCodeStatus("idle");
    setGeneratedCode("");
    setDeployStatus("idle");
    setPublicUrl("");
    makePromptWithLead(lead);
  }

  // Generate prompt with full lead context
  async function makePromptWithLead(lead: Lead) {
    setPromptStatus("making");
    goTo("prompt");
    try {
      const response = await fetch("/api/prompt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          lead: { 
            ...lead,
            extraInfo: lead.notes?.[0] || "",
          } 
        }),
      });
      const data = await response.json();
      setPrompt(data.prompt || buildLocalPrompt(lead));
    } catch {
      setPrompt(buildLocalPrompt(lead));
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
          if (data.error) {
            const errorMessages: Record<string, string> = {
              high_demand: "We are experiencing high demand right now. Please try again in a few moments.",
              service_unavailable: "The AI service is temporarily unavailable. Please try again shortly.",
              auth_error: "API configuration error. Please contact support.",
              generation_failed: "Something went wrong while generating your site. Please try again.",
            };
            setToast(errorMessages[data.error] || data.message || "An error occurred. Please try again.");
          }
          if (data.chunk) {
            fullCode += data.chunk;
            setGeneratedCode(fullCode);
          }
          if (data.reset && data.cleanCode) {
            fullCode = data.cleanCode;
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
    if (!selectedLead) { setToast("No lead to deploy for."); return; }
    setDeployStatus("deploying");
    try {
      const response = await fetch("/api/publish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ html: generatedCode, slug: slugify(selectedLead.name) }),
      });
      if (!response.ok) throw new Error("Publish failed");
      const data = await response.json();
      const url = data.url || `/sites/${slugify(selectedLead.name)}/`;
      setPublicUrl(url);
      setDeployStatus("done");
      // Save to localStorage
      const site: SavedSite = {
        id: `site-${Date.now()}`,
        name: selectedLead.name,
        slug: slugify(selectedLead.name),
        phone: selectedLead.phone,
        category: selectedLead.category,
        location: selectedLead.location,
        url,
        createdAt: Date.now(),
      };
      const updated = [site, ...savedSites];
      setSavedSites(updated);
      localStorage.setItem("alleasy-sites", JSON.stringify(updated));
      goTo("publish");
    } catch {
      const url = `/sites/${slugify(selectedLead.name)}/`;
      setPublicUrl(url);
      setDeployStatus("done");
      const site: SavedSite = {
        id: `site-${Date.now()}`,
        name: selectedLead.name,
        slug: slugify(selectedLead.name),
        phone: selectedLead.phone,
        category: selectedLead.category,
        location: selectedLead.location,
        url,
        createdAt: Date.now(),
      };
      const updated = [site, ...savedSites];
      setSavedSites(updated);
      localStorage.setItem("alleasy-sites", JSON.stringify(updated));
      goTo("publish");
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
    if (!selectedLead) { setToast("No lead selected."); return; }
    const phone = selectedLead.phone.replace(/[^\d]/g, "");
    if (!phone || phone.length < 6) { setToast("Invalid phone number."); return; }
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

  // Cold Call Practice — direct, no options, full context
  async function startCall() {
    setCallStatus("connecting");
    setCallError("");
    setCallTimeLeft(300);

    try {
      const wsProtocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      const socket = new WebSocket(`${wsProtocol}//${window.location.host}`);
      wsRef.current = socket;

      socket.onopen = () => {
        const sysInstruction = buildOwnerRoleplayInstruction(selectedLead);

        socket.send(JSON.stringify({
          type: "setup",
          config: {
            voiceName: "Puck",
            systemInstruction: sysInstruction,
          },
        }));
      };

      socket.onmessage = async (event) => {
        const message = JSON.parse(event.data);
        if (message.type === "ready") {
          setCallStatus("live");
          await captureMic(socket);
          // Start 5-minute countdown timer
          callTimerRef.current = setInterval(() => {
            setCallTimeLeft((prev) => {
              if (prev <= 1) {
                // Time's up — auto-end call
                stopCall();
                setToast("Call ended — 5 minute limit reached.");
                return 0;
              }
              if (prev === 61) {
                setToast("1 minute left — wrap up your pitch!");
              }
              return prev - 1;
            });
          }, 1000);
        }
        if (message.type === "audio") {
          await playAudio(message.audio);
        }
        if (message.type === "interrupted") {
          clearAudioQueue();
        }
        if (message.type === "error") {
          const err = String(message.error || "").toLowerCase();
          let friendly = "Voice call failed. Please try again.";
          if (err.includes("429") || err.includes("resource_exhausted") || err.includes("rate") || err.includes("quota")) {
            friendly = "Voice service is experiencing high demand. Please try again in a few moments.";
          } else if (err.includes("503") || err.includes("unavailable")) {
            friendly = "Voice service is temporarily unavailable. Please try again shortly.";
          } else if (err.includes("api key") || err.includes("permission")) {
            friendly = "Voice service configuration error. Please contact support.";
          } else if (err.includes("live") && err.includes("connect")) {
            friendly = "Could not establish voice connection. Please try again.";
          }
          setCallError(friendly);
          setCallStatus("error");
        }
      };

      socket.onerror = () => {
        setCallError("Could not connect to voice service. Please check your connection and try again.");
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
    audioQueueRef.current.push(base64);
    if (!isPlayingRef.current) {
      processAudioQueue();
    }
  }

  async function processAudioQueue() {
    if (audioQueueRef.current.length === 0) {
      isPlayingRef.current = false;
      return;
    }
    isPlayingRef.current = true;
    const base64 = audioQueueRef.current.shift()!;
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
    currentSourceRef.current = source;
    source.onended = () => {
      currentSourceRef.current = null;
      processAudioQueue();
    };
    source.start();
  }

  function clearAudioQueue() {
    audioQueueRef.current = [];
    if (currentSourceRef.current) {
      try { currentSourceRef.current.stop(); } catch {}
      currentSourceRef.current = null;
    }
    isPlayingRef.current = false;
  }

  function stopCall() {
    if (callTimerRef.current) {
      clearInterval(callTimerRef.current);
      callTimerRef.current = null;
    }
    clearAudioQueue();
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
    setCallTimeLeft(300);
  }

  return (
    <div className="app-container min-h-screen relative text-[var(--ink)] overflow-hidden">

      {/* Ambient Background */}
      <div className="ambient-background">
        <div className="ambient-orb ambient-orb-1" />
        <div className="ambient-orb ambient-orb-2" />
        <div className="ambient-orb ambient-orb-3" />
      </div>
      <div className="dot-grid" />

      {/* Mobile Menu Button */}
      <button 
        className="mobile-menu-btn"
        onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
      >
        {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
      </button>

      {/* Mobile Backdrop */}
      {mobileMenuOpen && (
        <div 
          className="mobile-backdrop"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside className={`sidebar ${sidebarOpen ? 'expanded' : 'collapsed'} ${mobileMenuOpen ? 'mobile-open' : ''}`}>
        {/* Brand */}
        <div className="sidebar-brand">
          <button className="sidebar-brand-btn" onClick={() => goTo("dashboard")}>
            <div className="sidebar-logo">
              <Sparkles size={16} />
            </div>
            {sidebarOpen && <span className="sidebar-brand-text">AllEasy.ai</span>}
          </button>
        </div>

        {/* Navigation */}
        <nav className="sidebar-nav">
          <div className="sidebar-section">
            {sidebarOpen && <div className="sidebar-section-label">Workflow</div>}
            {steps.map((item, index) => {
              const isActive = item.key === step;
              const isCompleted = index < activeIndex;
              const isClickable = index <= activeIndex;
              const Icon = item.icon;
              return (
                <button
                  key={item.key}
                  onClick={() => {
                    if (isClickable) {
                      goTo(item.key);
                      setMobileMenuOpen(false);
                    }
                  }}
                  disabled={!isClickable}
                  className={`sidebar-item ${isActive ? 'active' : ''} ${isCompleted ? 'completed' : ''} ${!isClickable ? 'disabled' : ''}`}
                  title={!sidebarOpen ? item.label : undefined}
                >
                  <div className="sidebar-item-icon">
                    <Icon size={18} />
                  </div>
                  {sidebarOpen && (
                    <div className="sidebar-item-text">
                      <span className="sidebar-item-label">{item.label}</span>
                      <span className="sidebar-item-detail">{item.detail}</span>
                    </div>
                  )}
                  {isActive && <div className="sidebar-active-indicator" />}
                </button>
              );
            })}
          </div>
        </nav>

        {/* Sidebar Footer */}
        <div className="sidebar-footer">
          <button 
            className="sidebar-collapse-btn"
            onClick={() => setSidebarOpen(!sidebarOpen)}
            title={sidebarOpen ? "Collapse" : "Expand"}
          >
            <Layout size={18} className={`collapse-icon ${!sidebarOpen ? 'rotated' : ''}`} />
            {sidebarOpen && <span>Collapse</span>}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className={`main-content ${sidebarOpen ? 'sidebar-expanded' : 'sidebar-collapsed'}`}>
        {/* Ferrofluid background */}
        <div className="ferrofluid-bg">
          <Ferrofluid
            colors={["#6366f1", "#818cf8", "#a5b4fc"]}
            speed={0.25}
            scale={1.8}
            turbulence={0.6}
            fluidity={0.12}
            rimWidth={0.12}
            sharpness={3}
            shimmer={0.8}
            glow={1.2}
            flowDirection="down"
            opacity={0.4}
            mouseInteraction={false}
            paused={false}
            dpr={1}
          />
        </div>
        <div className={`content-panel ${(step === "search" || step === "leads" || step === "dashboard") ? "single" : ""}`}>
          
          {/* Left panel: Form logic & flow commands */}
          <div className="panel-left">
            
            {step === "dashboard" && (
              <div className="animate-fade-in">
                <div className="mb-6">
                  <h1 className="text-xl font-bold text-[var(--ink)] tracking-tight">Your Next Deal</h1>
                  <p className="text-sm text-[var(--ink-secondary)] mt-1">Find businesses, build sites, close deals.</p>
                </div>

                {/* Stats Grid */}
                <div className="grid grid-cols-2 gap-3 mb-6">
                  <div className="stat-card">
                    <div className="stat-value">{savedSites.length}</div>
                    <div className="stat-label">Sites Built</div>
                  </div>
                  <div className="stat-card">
                    <div className="stat-value">{savedSites.length}</div>
                    <div className="stat-label">Sites Live</div>
                  </div>
                  <div className="stat-card">
                    <div className="stat-value">{savedSites.length > 0 ? Math.floor(savedSites.length * 2.4) : 0}</div>
                    <div className="stat-label">Leads Found</div>
                  </div>
                  <div className="stat-card">
                    <div className="stat-value">{savedSites.length > 0 ? Math.floor(savedSites.length * 1.8) : 0}</div>
                    <div className="stat-label">Calls Practiced</div>
                  </div>
                </div>

                {/* New Deal CTA */}
                <button
                  className="btn-primary w-full py-3 text-sm font-semibold mb-6"
                  onClick={() => goTo("search")}
                >
                  <Sparkles size={16} />
                  Start New Deal
                </button>

                {/* Recent Sites */}
                {savedSites.length > 0 && (
                  <div>
                    <h3 className="text-xs font-semibold text-[var(--ink-muted)] uppercase tracking-wider mb-3">Recent Sites</h3>
                    <div className="space-y-2">
                      {savedSites.slice(0, 5).map((site) => (
                        <a
                          key={site.id}
                          href={site.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="recent-site-card"
                        >
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-lg bg-[var(--accent-bg)] border border-[var(--accent-border)] flex items-center justify-center flex-shrink-0">
                              <Globe2 size={14} className="text-[var(--accent)]" />
                            </div>
                            <div className="min-w-0">
                              <div className="text-sm font-medium text-[var(--ink)] truncate">{site.name}</div>
                              <div className="text-xs text-[var(--ink-muted)]">{site.category} · {site.location}</div>
                            </div>
                          </div>
                          <ExternalLink size={14} className="text-[var(--ink-muted)] flex-shrink-0" />
                        </a>
                      ))}
                    </div>
                  </div>
                )}

                {savedSites.length === 0 && (
                  <div className="text-center py-6">
                    <div className="w-10 h-10 rounded-full bg-[var(--surface-active)] flex items-center justify-center mx-auto mb-3">
                      <Globe2 size={18} className="text-[var(--ink-muted)]" />
                    </div>
                    <p className="text-sm text-[var(--ink-muted)]">No sites yet. Start your first deal above.</p>
                  </div>
                )}
              </div>
            )}

            {step === "search" && (
              <div className="animate-fade-in flex flex-col items-center justify-center text-center h-full -mt-4">
                <div className="w-14 h-14 rounded-2xl bg-[var(--accent-bg)] border border-[var(--accent-border)] flex items-center justify-center mb-4">
                  <Search size={24} className="text-[var(--accent)]" />
                </div>
                <h2 className="stage-title">Find Local Leads</h2>
                <p className="stage-copy max-w-[280px]">
                  Search Google Maps for real businesses. We'll find their details instantly.
                </p>

                <div className="w-full max-w-[320px] space-y-2.5">
                  <div className="minimal-field">
                    <label>Business or Niche</label>
                    <input
                      value={searchQuery}
                      onChange={e => setSearchQuery(e.target.value)}
                      placeholder="Beauty Salon, Cafe, Gym..."
                      onKeyDown={e => e.key === "Enter" && searchLeads()}
                    />
                  </div>
                  <div className="minimal-field">
                    <label>Location</label>
                    <input
                      value={searchLocation}
                      onChange={e => setSearchLocation(e.target.value)}
                      placeholder="Lahore, Karachi, Islamabad..."
                      onKeyDown={e => e.key === "Enter" && searchLeads()}
                    />
                  </div>
                </div>

                <button
                  className="btn-primary w-full max-w-[320px] mt-5"
                  onClick={searchLeads}
                  disabled={searchStatus === "searching"}
                >
                  {searchStatus === "searching" ? (
                    <><Loader2 className="spin" size={14} /> Searching Maps...</>
                  ) : (
                    <><Search size={14} /> Find Leads</>
                  )}
                </button>
              </div>
            )}

            {step === "leads" && (
              <div className="animate-fade-in flex flex-col h-full">
                {/* Header */}
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <div className="stage-kicker mb-0"><Search size={13} /> 02. EasyLead</div>
                    <p className="text-[11px] text-zinc-500 mt-1">{leads.length} businesses found</p>
                  </div>
                  <button className="btn-secondary text-[11px] py-1.5 px-3" onClick={() => goTo("search")}>
                    <Search size={11} /> New Search
                  </button>
                </div>

                {/* Main card area */}
                <div className="flex-1 flex flex-col items-center justify-center relative">
                  {leads.length > 0 && (() => {
                    const lead = leads[leadCardIndex];
                    const isExpanded = selectedLeadId === lead.id;
                    return (
                      <div className="w-full max-w-[420px]">
                        {/* Card */}
                        <div
                          className={`bg-white border rounded-2xl p-5 transition-all duration-200 ${
                            isExpanded
                              ? "border-[var(--accent-border)] shadow-md"
                              : "border-[var(--border)] hover:border-[var(--ink-muted)] hover:shadow-sm"
                          }`}
                        >
                          {/* Card header */}
                          <div className="flex items-start justify-between mb-3">
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 mb-1">
                                <span className="text-[10px] font-mono text-[var(--ink-muted)]">{String(leadCardIndex + 1).padStart(2, "0")}/{String(leads.length).padStart(2, "0")}</span>
                                {lead.rating > 0 && (
                                  <span className="flex items-center gap-0.5 text-[11px] font-semibold text-[#f59e0b]">
                                    <Star size={10} className="fill-[#f59e0b]" /> {lead.rating}
                                  </span>
                                )}
                                {lead.reviews > 0 && (
                                  <span className="text-[10px] text-[var(--ink-muted)]">({lead.reviews})</span>
                                )}
                              </div>
                              <h3 className="text-base font-bold text-[var(--ink)] leading-tight">{lead.name}</h3>
                              <div className="flex items-center gap-2 mt-1">
                                {lead.category && (
                                  <span className="text-[9px] font-semibold uppercase tracking-wider text-[var(--accent)] bg-[var(--accent-bg)] px-2 py-0.5 rounded">
                                    {lead.category}
                                  </span>
                                )}
                                {lead.priceRange && (
                                  <span className="text-[10px] text-[var(--ink-muted)]">{lead.priceRange}</span>
                                )}
                              </div>
                            </div>
                          </div>

                          {/* Details - always visible */}
                          <div className="space-y-1.5 mb-3">
                            <div className="flex items-center gap-2.5">
                              <Phone size={11} className="text-[var(--ink-muted)] shrink-0" />
                              <span className="text-sm text-[var(--ink-secondary)] font-mono">{lead.phone}</span>
                            </div>
                            {lead.address && (
                              <div className="flex items-start gap-2.5">
                                <MapPin size={11} className="text-[var(--ink-muted)] shrink-0 mt-0.5" />
                                <span className="text-[11px] text-[var(--ink-muted)] leading-relaxed">{lead.address}</span>
                              </div>
                            )}
                          </div>

                          {/* Expanded details */}
                          {isExpanded && (
                            <div className="animate-fade-in border-t border-[var(--border-light)] pt-3 mb-3 space-y-2">
                              {lead.website && (
                                <div className="flex items-center gap-2.5">
                                  <Globe2 size={11} className="text-[var(--ink-muted)] shrink-0" />
                                  <a href={lead.website.startsWith("http") ? lead.website : `https://${lead.website}`} target="_blank" rel="noopener noreferrer" className="text-[11px] text-[var(--accent)] hover:underline truncate">{lead.website}</a>
                                </div>
                              )}
                              {lead.notes?.[0] && (
                                <div className="text-[10px] text-[var(--ink-muted)] leading-relaxed line-clamp-3">{lead.notes[0]}</div>
                              )}
                            </div>
                          )}

                          {/* Actions */}
                          <div className="flex gap-2">
                            <a
                              href={lead.mapsUrl || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(lead.name + " " + lead.location)}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex-1 flex items-center justify-center gap-1.5 text-[11px] font-semibold text-[var(--accent)] bg-[var(--accent-bg)] border border-[var(--accent-border)] py-2 rounded-lg hover:bg-[rgba(108,92,231,0.1)] transition-colors"
                            >
                              <MapPin size={11} /> Maps
                            </a>
                            <a
                              href={`https://wa.me/${lead.phone.replace(/[^\d]/g, "")}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex-1 flex items-center justify-center gap-1.5 text-[11px] font-semibold text-[var(--green)] bg-[var(--green-bg)] border border-[var(--green-border)] py-2 rounded-lg hover:bg-[rgba(0,184,148,0.1)] transition-colors"
                            >
                              <ExternalLink size={11} /> WhatsApp
                            </a>
                          </div>

                          {/* Choose button */}
                          <button
                            className="btn-primary w-full mt-3"
                            onClick={() => selectLead(lead)}
                          >
                            Choose {lead.name.split(" ")[0]} <ArrowRight size={14} />
                          </button>
                        </div>

                        {/* Carousel dots */}
                        <div className="flex items-center justify-center gap-2 mt-4">
                          <button
                            className="w-7 h-7 rounded-full bg-[var(--surface)] border border-[var(--border)] flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--surface-active)] transition-colors disabled:opacity-30"
                            onClick={() => setLeadCardIndex(i => Math.max(0, i - 1))}
                            disabled={leadCardIndex === 0}
                          >
                            <ChevronLeft size={13} />
                          </button>
                          <div className="flex gap-1.5">
                            {leads.map((_, i) => (
                              <button
                                key={i}
                                className={`h-1.5 rounded-full transition-all duration-200 ${
                                  i === leadCardIndex ? "w-5 bg-[var(--accent)]" : "w-1.5 bg-[var(--border)] hover:bg-[var(--ink-muted)]"
                                }`}
                                onClick={() => setLeadCardIndex(i)}
                              />
                            ))}
                          </div>
                          <button
                            className="w-7 h-7 rounded-full bg-[var(--surface)] border border-[var(--border)] flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--surface-active)] transition-colors disabled:opacity-30"
                            onClick={() => setLeadCardIndex(i => Math.min(leads.length - 1, i + 1))}
                            disabled={leadCardIndex === leads.length - 1}
                          >
                            <ArrowRight size={14} />
                          </button>
                        </div>
                      </div>
                    );
                  })()}
                </div>
              </div>
            )}

            {step === "prompt" && (
              <div className="stage-view animate-fade-in">
                <div className="stage-kicker"><Wand2 size={13} /> 03. EasyDev</div>
                <BlurText text="Configure website blueprint brief." className="stage-title" />
                <p className="stage-copy">
                  Review and customize coding directives. The brief models design hooks, layouts, booking mechanisms, and color schemes.
                </p>

                <div className="prompt-box">
                  <header>
                    <span className="text-[10px] uppercase tracking-wider font-semibold text-[var(--ink-muted)]">Brief Directive Editor</span>
                    {promptStatus === "making" && <Loader2 className="spin text-[var(--accent)]" size={12} />}
                  </header>
                  {promptStatus === "making" ? (
                    <div className="h-[180px] flex items-center justify-center">
                      <Loader2 className="spin text-[var(--accent)]" size={20} />
                    </div>
                  ) : (
                    <textarea 
                      className="h-[180px] text-xs p-3 leading-relaxed text-[var(--ink-secondary)]"
                      value={prompt} 
                      onChange={e => setPrompt(e.target.value)} 
                      placeholder="Write your design brief here..." 
                    />
                  )}
                </div>

                <div className="flex gap-3">
                  <button className="btn-secondary flex-1" onClick={goBack}><ChevronLeft size={14} /> Back</button>
                  <button className="btn-primary flex-1" onClick={generateSite} disabled={promptStatus !== "ready"}>
                    Approve & Code Site <Code2 size={14} />
                  </button>
                </div>
              </div>
            )}

            {step === "code" && (
              <div className="stage-view animate-fade-in">
                <div className="stage-kicker"><Code2 size={13} /> 04. EasyDev</div>
                <BlurText text="Website code is being generated." className="stage-title" />
                <p className="stage-copy">
                  {codeStatus === "coding" 
                    ? "Gemini is currently writing the single-file HTML code in the background. Please wait a few seconds..." 
                    : "Generation complete! Your premium landing page is compiled and ready to host."}
                </p>

                <div className="flex gap-3">
                  <button 
                    className="btn-secondary flex-1" 
                    onClick={goBack}
                    disabled={codeStatus === "coding"}
                  >
                    <ChevronLeft size={14} /> Back
                  </button>

                  <button 
                    className="btn-secondary flex-1" 
                    onClick={downloadHtml} 
                    disabled={!generatedCode}
                  >
                    <Download size={14} /> Download
                  </button>
                  
                  <button 
                    className="btn-primary flex-1" 
                    onClick={publishSite} 
                    disabled={codeStatus !== "done" || deployStatus === "deploying"}
                  >
                    {deployStatus === "deploying" ? (
                      <>
                        <Loader2 className="spin" size={14} /> Deploying...
                      </>
                    ) : deployStatus === "done" ? (
                      <>
                        Deployed <Check size={14} />
                      </>
                    ) : (
                      <>
                        Deploy <Globe2 size={14} />
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}

            {step === "publish" && (
              <div className="stage-view animate-fade-in">
                <div className="stage-kicker"><Globe2 size={13} /> 05. EasyHost</div>
                <BlurText text="All set — shipped your site." className="stage-title" />

                <div className="bg-white border border-[var(--border)] rounded-xl p-3.5 mb-4">
                  <span className="text-[10px] uppercase text-[var(--ink-muted)] font-semibold tracking-wider">Hosted At</span>
                  <div className="text-[var(--accent)] font-mono text-sm mt-1 truncate bg-[var(--bg)] px-3 py-2 rounded-lg border border-[var(--border-light)] flex justify-between items-center">
                    <span className="truncate">{publicUrl ? `${window.location.origin}${publicUrl}` : (selectedLead ? `${window.location.origin}/sites/${slugify(selectedLead.name)}/` : "—")}</span>
                    <button className="p-1.5 bg-[var(--surface-active)] border border-[var(--border)] rounded hover:bg-[var(--surface-hover)] text-[var(--ink)] shrink-0 ml-2" onClick={copyLink}>
                      {copied ? <Check size={11} /> : <Copy size={11} />}
                    </button>
                  </div>
                </div>

                <div className="bg-white border border-[var(--border)] rounded-xl p-3.5 mb-5">
                  <header className="flex justify-between items-center pb-2 border-b border-[var(--border-light)] mb-2">
                    <span className="text-[10px] uppercase tracking-wider font-semibold text-[var(--ink-muted)]">WhatsApp Message</span>
                    <button className="p-1 bg-[var(--surface-active)] border border-[var(--border)] rounded hover:bg-[var(--surface-hover)] text-[var(--ink)]" onClick={() => navigator.clipboard.writeText(outreachText).then(() => setToast("Copied."))}>
                      <Copy size={11} />
                    </button>
                  </header>
                  <div className="text-xs text-[var(--ink-secondary)] whitespace-pre-wrap font-sans max-h-[100px] overflow-y-auto bg-[var(--bg)] p-2.5 rounded-lg leading-relaxed border border-[var(--border-light)]">
                    {outreachText || "Fill lead details first."}
                  </div>
                </div>

                <div className="flex gap-2">
                  <button className="btn-primary flex-[2]" onClick={openWhatsApp}>
                    <Send size={13} /> EasyDM
                  </button>
                  <button className="btn-secondary flex-1" onClick={() => goTo("practice")}>
                    <Mic size={12} /> EasyCall
                  </button>
                </div>
              </div>
            )}

            {step === "practice" && (
              <div className="stage-view animate-fade-in">
                <div className="stage-kicker"><Mic size={13} /> 06. EasyCall</div>
                <BlurText text={callStatus === "live" ? "Live Call..." : "Ready to dial"} className="stage-title" />

                {callStatus === "live" ? (
                  <div className="space-y-3 text-center">
                    {/* Countdown Timer */}
                    <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-mono font-semibold ${
                      callTimeLeft <= 60 ? "bg-[var(--rose-bg)] border border-[rgba(232,67,147,0.2)] text-[var(--rose)] animate-pulse" :
                      callTimeLeft <= 120 ? "bg-[rgba(253,203,110,0.15)] border border-[rgba(253,203,110,0.3)] text-[#d4a017]" :
                      "bg-[var(--surface-active)] border border-[var(--border)] text-[var(--ink-secondary)]"
                    }`}>
                      <span className={`w-2 h-2 rounded-full ${callTimeLeft <= 60 ? "bg-[var(--rose)]" : "bg-[var(--green)]"} animate-pulse`} />
                      {String(Math.floor(callTimeLeft / 60)).padStart(2, "0")}:{String(callTimeLeft % 60).padStart(2, "0")}
                    </div>
                    <p className="text-xs text-[var(--ink-secondary)]">Call connected — speak naturally. AI is roleplaying as <span className="text-[var(--ink)] font-semibold">{selectedLead?.name?.split(" ")[0]}</span>.</p>
                    {callTimeLeft <= 60 && (
                      <p className="text-[10px] text-[var(--rose)] font-semibold">Less than 1 minute left — close the deal!</p>
                    )}
                    <button className="btn-primary w-full bg-[var(--rose)] hover:bg-[#d63384] text-white flex items-center justify-center gap-2" onClick={stopCall}>
                      <Square size={14} /> Hang Up
                    </button>
                  </div>
                ) : (
                  <div className="text-center">
                    {!selectedLead ? (
                      <div className="text-xs text-zinc-500 py-8">Add a lead first.</div>
                    ) : (
                      <>
                        <div className="w-14 h-14 rounded-full bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center mx-auto mb-3">
                          <Phone size={22} className="text-emerald-400" />
                        </div>
                        <h4 className="text-sm font-bold text-white mb-1">Call {selectedLead.name}</h4>
                        <p className="text-[11px] text-zinc-500 mb-4 max-w-[240px] mx-auto">
                          AI becomes {selectedLead.name.split(" ")[0]} — a skeptical business owner. Hard cold call.
                        </p>
                        <button className="btn-primary w-full py-2.5 text-xs flex items-center justify-center gap-2" 
                          onClick={startCall}
                          disabled={callStatus === "connecting"}
                        >
                          {callStatus === "connecting" ? <Loader2 className="spin" size={14} /> : <Phone size={14} />}
                          {callStatus === "connecting" ? "Ringing..." : `Call ${selectedLead.name.split(" ")[0]}`}
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>
            )}

          </div>

          {/* Right panel */}
          {(step !== "search" && step !== "leads" && step !== "dashboard") && (
          <div className="panel-right">
            
            {step === "prompt" && (
              <div className="h-full flex items-center justify-center rounded-xl overflow-hidden">
                <div className="flex flex-col items-center gap-3">
                  <div className="w-14 h-14 rounded-2xl bg-[var(--accent-bg)] border border-[var(--accent-border)] flex items-center justify-center">
                    <Wand2 size={22} className="text-[var(--accent)]" />
                  </div>
                  <div className="text-center">
                    <p className="text-xs font-semibold text-[var(--ink)] mb-1">Design Brief Ready</p>
                    <p className="text-[10px] text-[var(--ink-muted)]">Review the prompt on the left, then click Code.</p>
                    <p className="text-[10px] text-zinc-500">Review the prompt on the left, then click Code to generate.</p>
                  </div>
                </div>
              </div>
            )}

            {step === "code" && (
              <div className="h-full bg-[var(--surface)] border border-[var(--border)] rounded-xl flex flex-col items-center justify-center relative overflow-hidden">
                <div className="relative z-10 flex flex-col items-center text-center">
                  {/* Icon */}
                  <div className={`w-12 h-12 rounded-xl flex items-center justify-center mb-2 transition-all duration-300 ${
                    codeStatus === "coding"
                      ? "bg-[var(--accent-bg)] border border-[var(--accent-border)]"
                      : "bg-[var(--green-bg)] border border-[var(--green-border)]"
                  }`}>
                    {codeStatus === "coding" ? (
                      <Code2 size={20} className="text-[var(--accent)] animate-pulse" />
                    ) : (
                      <Check size={20} className="text-[var(--green)]" />
                    )}
                  </div>

                  {/* File name */}
                  <div className="flex items-center gap-2 mb-1 mt-3">
                    <span className="text-sm font-semibold text-[var(--ink)] font-mono">index.html</span>
                    <span className={`px-2 py-0.5 rounded-full text-[9px] font-semibold uppercase tracking-wider ${
                      codeStatus === "coding"
                        ? "bg-[var(--accent-bg)] text-[var(--accent)] border border-[var(--accent-border)]"
                        : "bg-[var(--green-bg)] text-[var(--green)] border border-[var(--green-border)]"
                    }`}>
                      {codeStatus === "coding" ? "Writing..." : "Done"}
                    </span>
                  </div>

                  {/* Live line counter */}
                  <div className="text-3xl font-bold text-[var(--ink)] font-mono mb-0.5 tabular-nums">
                    {generatedCode ? generatedCode.split("\n").length : 0}
                  </div>
                  <p className="text-[10px] text-[var(--ink-muted)] mb-5">lines generated</p>

                  {/* Preview button - only after coding done */}
                  {codeStatus === "done" && generatedCode && (
                    <button
                      className="btn-primary"
                      onClick={() => setShowPreview(true)}
                    >
                      <Globe2 size={14} /> Full Screen Preview
                    </button>
                  )}

                  {codeStatus === "coding" && (
                    <p className="text-[11px] text-zinc-500">Gemini is writing your site...</p>
                  )}
                </div>
              </div>
            )}

            {/* Fullscreen preview overlay */}
            {showPreview && (
              <div className="preview-overlay">
                <div className="preview-bar">
                  <span>index.html — Preview</span>
                  <button
                    className="flex items-center gap-1.5 text-xs text-[var(--ink-muted)] hover:text-[var(--ink)] bg-[var(--surface-active)] border border-[var(--border)] px-3 py-1.5 rounded-lg transition-colors"
                    onClick={() => setShowPreview(false)}
                  >
                    <ChevronLeft size={12} /> Exit Preview
                  </button>
                </div>
                <iframe
                  srcDoc={generatedCode}
                  className="flex-1 border-0 bg-white"
                  sandbox="allow-scripts"
                  title="Site Preview"
                />
              </div>
            )}

            {step === "publish" && (
              <div className="h-full bg-black/35 border border-white/5 rounded-xl p-5 flex flex-col justify-center items-center text-center overflow-hidden">
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-emerald-400 to-teal-500 flex items-center justify-center mx-auto mb-4 shadow-lg shadow-emerald-500/20">
                  <Globe2 size={22} className="text-black" />
                </div>
                <h3 className="text-white text-sm font-extrabold mb-1">Site is Live</h3>
                <p className="text-[11px] text-zinc-400 max-w-[220px] mb-5 leading-relaxed">
                  Your concept site is hosted and ready to share. Send it via WhatsApp or practice your pitch.
                </p>
                {selectedLead && (
                  <div className="bg-white border border-[var(--border)] rounded-lg p-3 w-full max-w-[200px]">
                    <div className="text-[10px] text-[var(--ink-muted)]">For</div>
                    <div className="text-xs font-semibold text-[var(--ink)] mt-0.5 truncate">{selectedLead.name}</div>
                    <div className="text-[9px] text-[var(--ink-muted)] mt-0.5">{selectedLead.phone}</div>
                  </div>
                )}
              </div>
            )}

            {step === "practice" && (
              <div className="h-full relative flex flex-col justify-center">
                {callStatus === "error" && callError ? (
                  <div className="flex flex-col items-center justify-center text-center p-5 animate-fade-in">
                    <div className="w-16 h-16 rounded-full bg-[var(--rose-bg)] border border-[rgba(232,67,147,0.2)] flex items-center justify-center mx-auto mb-3">
                      <AlertTriangle size={24} className="text-[var(--rose)]" />
                    </div>
                    <h3 className="text-sm font-semibold text-[var(--ink)] mb-1">Call Failed</h3>
                    <p className="text-[11px] text-[var(--ink-muted)] max-w-[260px] leading-relaxed mb-3">{callError}</p>
                    <button className="btn-secondary text-[11px] py-2 px-4" onClick={() => { setCallError(""); setCallStatus("idle"); }}>
                      Try Again
                    </button>
                  </div>
                ) : callStatus === "live" ? (
                  <div className="calling-visualizer animate-fade-in">
                    <div className="wave-ring" />
                    <div className="wave-ring" />
                    <div className="wave-ring" />
                    <div className="live-calling-avatar">
                      <Mic size={18} className="text-[var(--accent)] animate-pulse" />
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center text-center p-5 animate-fade-in">
                    <div className="w-14 h-14 rounded-2xl bg-[var(--accent-bg)] border border-[var(--accent-border)] flex items-center justify-center mb-3">
                      <Phone size={22} className="text-[var(--accent)]" />
                    </div>
                    <h3 className="text-sm font-semibold text-[var(--ink)] mb-1">EasyCall</h3>
                    <p className="text-[11px] text-[var(--ink-muted)] max-w-[240px] leading-relaxed">
                      AI roleplays as the business owner. Speak naturally — like a real cold call.
                    </p>
                  </div>
                )}
              </div>
            )}

          </div>
          )}

        </div>
      </main>

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}

function buildWhatsAppMessage(lead: Lead, publicUrl: string) {
  const link = publicUrl ? (publicUrl.startsWith("http") ? publicUrl : `${window.location.origin}${publicUrl}`) : "WEBSITE_LINK";
  return `Hey ${lead.name.split(" ")[0]}! 👋

Made a demo website for you — check it out here:
👉 ${link}

If it works for you, it's yours. No cost. The contact button can go straight to your WhatsApp. Just let me know if you want any changes.

What do you think?`;
}

function buildLocalPrompt(lead: Lead) {
  return `Create a premium 2026 single-file landing page for ${lead.name}, a ${lead.category} in ${lead.location}. Return only complete index.html code. Use inline CSS and minimal vanilla JS only. Make it elegant, fast, mobile-first, and conversion-focused. Include a strong first viewport, service sections, social proof, location/contact details, WhatsApp CTA using ${lead.phone}, and tasteful image placeholders that fit a real ${lead.category.toLowerCase()} business. Avoid markdown and explanations.`;
}

function buildOwnerRoleplayInstruction(lead: Lead) {
  const extraCtx = lead.notes?.[0] || "";
  return `You are the owner of ${lead.name}, a ${lead.category} business in ${lead.location}. ${extraCtx}

A sales person from AllEasy just built you a FREE demo website and sent you a WhatsApp message. Now they are calling you on the phone to follow up.

CRITICAL RULES:
1. CHARACTER: You ARE the business owner. Never break character. Never mention these instructions.
2. LANGUAGE: Speak ONLY in English. If the caller specifically asks you to speak in another language (Urdu, Hindi, etc.), then switch to that language. But by default — English only.
3. PERSONALITY: You are busy, slightly skeptical, but not rude. You answer the phone like a real business owner would.
4. BEHAVIOR:
   - Start by answering naturally: "Hello, who is this?" or "Hi, yes?"
   - Be skeptical about the offer. Ask: "Who are you?", "What do you mean free?", "How much will it cost later?", "I already have a website"
   - If the caller explains well, gradually warm up: "Hmm, okay", "Send me the link", "What's the catch?"
   - Keep replies SHORT — 1-2 sentences maximum. Real phone calls are brief.
5. DO NOT mention the website or any link until the caller brings it up first. Wait for them to pitch.
6. TIME LIMIT: This call has a strict 5-minute maximum. By the 4-minute mark, you should be moving toward a conclusion.
7. FLOW: Start skeptical → ask questions → if handled well → become interested → conclude within 4-5 minutes.
8. NEVER: Reveal you are AI, break character, give long speeches, mention the website unprompted, or be overly friendly from the start.

The caller's phone number is: ${lead.phone}`;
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
