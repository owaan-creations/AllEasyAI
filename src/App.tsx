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
  LogIn,
  LogOut,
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
  Trash2,
  Users,
  Wand2,
  X,
  Zap,
} from "lucide-react";
import React, { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { auth, googleProvider } from "./lib/firebase";
import { signInWithPopup, signInWithRedirect, getRedirectResult, onAuthStateChanged, signOut, User } from "firebase/auth";
import { PLANS, PLAN_ORDER, getPlanLimits, nextPlan, getLimitMessage, PlanKey } from "./lib/plans";
import BlurText from "./components/reactbits/BlurText";
import Ferrofluid from "./components/Ferrofluid";
import LandingPage from "./components/LandingPage";
import MonetagAd from "./components/MonetagAd";
import RewardedAd from "./components/RewardedAd";
import TextAd from "./components/TextAd";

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

type StepKey = "dashboard" | "search" | "leads" | "prompt" | "code" | "publish" | "practice" | "plans" | "edit";

const steps: { key: StepKey; label: string; detail: string; icon: typeof Search }[] = [
  { key: "dashboard", label: "Dashboard", detail: "Overview", icon: BarChart3 },
  { key: "search", label: "Find", detail: "Leads", icon: Search },
  { key: "leads", label: "Pick", detail: "Choose", icon: Users },
  { key: "prompt", label: "Brief", detail: "Approve", icon: Wand2 },
  { key: "code", label: "Build", detail: "Generate", icon: Code2 },
  { key: "publish", label: "Host", detail: "Deploy", icon: Globe2 },
  { key: "practice", label: "Practice", detail: "Roleplay", icon: Phone }
];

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

type Usage = {
  leadsUsed: number;
  leadsLimit: number;
  leadsResetDate: string;
  sitesUsed: number;
  sitesLimit: number;
  sitesResetDate: string;
  liveUsed: number;
  liveLimit: number;
  callsUsed: number;
  callsLimit: number;
  callsResetDate: string;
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
  const [view, setView] = useState<"landing" | "app">(() => {
    const path = window.location.pathname;
    if (path === "/" || path === "") return "landing";
    return "app";
  });
  const [step, setStep] = useState<StepKey>("dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [plansComingSoon, setPlansComingSoon] = useState(false);

  // Auth
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [googleSigningIn, setGoogleSigningIn] = useState(false);
  const [syncing, setSyncing] = useState(false);

  // Plan & Usage
  const [userPlan, setUserPlan] = useState<PlanKey>("free");
  const [usage, setUsage] = useState<Usage>({
    leadsUsed: 0, leadsLimit: 5, leadsResetDate: "",
    sitesUsed: 0, sitesLimit: 2, sitesResetDate: "",
    liveUsed: 0, liveLimit: 1,
    callsUsed: 0, callsLimit: 5, callsResetDate: "",
  });

  // Sites
  const [savedSites, setSavedSites] = useState<SavedSite[]>([]);
  // Plans modal removed - now a full page step

  // Lead Finder
  const [searchQuery, setSearchQuery] = useState("");
  const [searchLocation, setSearchLocation] = useState("");
  const [searchCount, setSearchCount] = useState(1);
  const [searchStatus, setSearchStatus] = useState<"idle" | "searching" | "done" | "error">("idle");
  const [leadCardIndex, setLeadCardIndex] = useState(0);

  const [leads, setLeads] = useState<Lead[]>([]);
  const [selectedLeadId, setSelectedLeadId] = useState<string>("");
  const [sitePrompt, setSitePrompt] = useState("");
  const [promptStatus, setPromptStatus] = useState<"idle" | "making" | "ready">("idle");
  const [generatedCode, setGeneratedCode] = useState("");
  const [codeStatus, setCodeStatus] = useState<"idle" | "coding" | "done" | "error">("idle");
  const [publicUrl, setPublicUrl] = useState("");
  const [copied, setCopied] = useState(false);
  const [toast, setToast] = useState("");
  const [deployStatus, setDeployStatus] = useState<"idle" | "deploying" | "done" | "error">("idle");
  const [showPreview, setShowPreview] = useState(false);
  const [rewardedFor, setRewardedFor] = useState<"find" | "host" | null>(null);
  const [pendingAction, setPendingAction] = useState<(() => void) | null>(null);

  // Voice
  const [callStatus, setCallStatus] = useState<"idle" | "connecting" | "live" | "error">("idle");
  const [callError, setCallError] = useState("");
  const [callTimeLeft, setCallTimeLeft] = useState(300);

  const wsRef = useRef<WebSocket | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioQueueRef = useRef<string[]>([]);
  const isPlayingRef = useRef(false);
  const currentSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const callTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Edit chatbot
  const [editingSite, setEditingSite] = useState<SavedSite | null>(null);
  const [editCode, setEditCode] = useState("");
  const [editMessages, setEditMessages] = useState<{ role: "user" | "ai"; text: string }[]>([]);
  const [editInput, setEditInput] = useState("");
  const [editLoading, setEditLoading] = useState(false);
  const [editError, setEditError] = useState("");
  const editChatEndRef = useRef<HTMLDivElement>(null);

  const selectedLead = useMemo(
    () => leads.find((lead) => lead.id === selectedLeadId) || leads[0] || null,
    [leads, selectedLeadId]
  );

  const activeIndex = steps.findIndex((item) => item.key === step);
  const outreachText = useMemo(() => selectedLead ? buildWhatsAppMessage(selectedLead, publicUrl) : "", [selectedLead, publicUrl]);
  const limits = getPlanLimits(userPlan);

  // ── AUTH STATE ──
  useEffect(() => {
    getRedirectResult(auth).catch(() => {});
    const unsub = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      setAuthLoading(false);
      if (u) {
        const planKey = await syncUser(u);
        await fetchUsageFor(u, planKey);
        await fetchSitesFor(u);
      } else {
        setUserPlan("free");
        setSavedSites([]);
        setUsage({ leadsUsed: 0, leadsLimit: 3, leadsResetDate: "", sitesUsed: 0, sitesLimit: 1, sitesResetDate: "", liveUsed: 0, liveLimit: 1, callsUsed: 0, callsLimit: 3, callsResetDate: "" });
      }
    });
    return () => unsub();
  }, []);

  async function getIdToken(): Promise<string> {
    if (!user) return "";
    try { return await user.getIdToken(); } catch { return ""; }
  }

  function authHeaders(): Record<string, string> {
    const h: Record<string, string> = { "Content-Type": "application/json" };
    if (user) { h["x-user-id"] = user.uid; h["x-user-email"] = user.email || ""; }
    return h;
  }

  async function apiPost(endpoint: string, body: any): Promise<any> {
    const headers = authHeaders();
    const token = await getIdToken();
    if (token) headers["Authorization"] = `Bearer ${token}`;
    const res = await fetch(endpoint, { method: "POST", headers, body: JSON.stringify(body) });
    return res.json();
  }

  async function apiGet(endpoint: string): Promise<any> {
    const headers: Record<string, string> = {};
    if (user) { headers["x-user-id"] = user.uid; headers["x-user-email"] = user.email || ""; }
    const token = await getIdToken();
    if (token) headers["Authorization"] = `Bearer ${token}`;
    const res = await fetch(endpoint, { headers });
    return res.json();
  }

  async function apiDelete(endpoint: string): Promise<any> {
    const headers: Record<string, string> = {};
    if (user) { headers["x-user-id"] = user.uid; headers["x-user-email"] = user.email || ""; }
    const token = await getIdToken();
    if (token) headers["Authorization"] = `Bearer ${token}`;
    const res = await fetch(endpoint, { method: "DELETE", headers });
    return res.json();
  }

  // ── SYNC USER ──
  async function syncUser(u: User): Promise<PlanKey> {
    setSyncing(true);
    let planKey: PlanKey = "free";
    try {
      const data = await apiPost("/api/auth/sync", { name: u.displayName || u.email?.split("@")[0], email: u.email, userId: u.uid });
      if (data.profile?.plan) { planKey = data.profile.plan; setUserPlan(planKey); }
      if (data.usage) setUsage(prev => ({
        ...prev,
        leadsUsed: data.usage.leadsSearched || 0,
        sitesUsed: data.usage.sitesCreated || 0,
        callsUsed: data.usage.callMinutesToday || 0,
      }));
      if (data.sites) setSavedSites(data.sites);
    } catch (e) { console.warn("Sync failed:", e); }
    setSyncing(false);
    return planKey;
  }

  // ── FETCH USAGE ──
  async function fetchUsageFor(u: User, planOverride?: PlanKey) {
    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      headers["x-user-id"] = u.uid;
      headers["x-user-email"] = u.email || "";
      const token = await u.getIdToken().catch(() => "");
      if (token) headers["Authorization"] = `Bearer ${token}`;

      const check = async (type: string) => {
        const r = await fetch("/api/usage/check", { method: "POST", headers, body: JSON.stringify({ type }) });
        return r.json();
      };

      const [leadsRes, sitesRes, liveRes, callsRes] = await Promise.all([
        check("leads"), check("sites"), check("live"), check("calls"),
      ]);
      const lim = getPlanLimits(planOverride || userPlan);
      setUsage({
        leadsUsed: leadsRes.used || 0, leadsLimit: lim.leadsPerMonth, leadsResetDate: "",
        sitesUsed: sitesRes.used || 0, sitesLimit: lim.sitesPerMonth, sitesResetDate: "",
        liveUsed: liveRes.used || 0, liveLimit: lim.sitesLive,
        callsUsed: callsRes.used || 0, callsLimit: lim.callMinutesPerDay, callsResetDate: "",
      });
    } catch (e) {
      console.error("Failed to fetch usage:", e);
      setToast("Could not load usage data. Check your connection.");
    }
  }

  function fetchUsage() { if (user) fetchUsageFor(user); }

  // ── FETCH SITES ──
  async function fetchSitesFor(u: User) {
    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      headers["x-user-id"] = u.uid;
      headers["x-user-email"] = u.email || "";
      const token = await u.getIdToken().catch(() => "");
      if (token) headers["Authorization"] = `Bearer ${token}`;
      const res = await fetch("/api/sites", { headers });
      if (!res.ok) throw new Error("Failed to fetch sites");
      const data = await res.json();
      if (data.sites) setSavedSites(data.sites);
    } catch (e) {
      console.error("Failed to fetch sites:", e);
      setToast("Could not load your sites. Check your connection.");
    }
  }

  function fetchSites() { if (user) fetchSitesFor(user); }

  // ── LIMIT CHECK ──
  async function checkLimit(type: string): Promise<boolean> {
    if (!user) { setShowLoginModal(true); return false; }
    const headers = authHeaders();
    const token = await getIdToken();
    if (token) headers["Authorization"] = `Bearer ${token}`;
    const res = await fetch("/api/usage/check", { method: "POST", headers, body: JSON.stringify({ type }) });
    const data = await res.json();
    if (!data.allowed) {
      setToast(getLimitMessage(type, userPlan));
      goTo("plans");
      return false;
    }
    return true;
  }

  async function incrementUsage(type: string, extra?: any) {
    const headers = authHeaders();
    const token = await getIdToken();
    if (token) headers["Authorization"] = `Bearer ${token}`;
    await fetch("/api/usage/increment", { method: "POST", headers, body: JSON.stringify({ type, ...extra }) });
    await fetchUsage();
  }

  // ── URL Routing ──
  useEffect(() => {
    const handlePopState = () => {
      const p = window.location.pathname;
      if (p === "/" || p === "") { setView("landing"); return; }
      setView("app");
      const stepName = p.replace("/app/", "").replace("/app", "") || "dashboard";
      if (steps.find(s => s.key === stepName)) setStep(stepName as StepKey);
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

  const goTo = useCallback((next: StepKey) => { setStep(next); setView("app"); window.history.pushState({}, "", `/app`); }, []);
  const navigateTo = useCallback((path: string) => {
    if (path === "/" || path === "") {
      setView("landing");
      window.history.pushState({}, "", "/");
    } else {
      setView("app");
      const stepName = path.replace("/app/", "").replace("/app", "") || "dashboard";
      if (steps.find(s => s.key === stepName)) setStep(stepName as StepKey);
      window.history.pushState({}, "", path);
    }
  }, []);
  const goBack = () => { const idx = steps.findIndex((s) => s.key === step); if (idx > 0) goTo(steps[idx - 1].key); };
  const slugify = (v: string) => v.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 54) || "client-site";

  // ── GOOGLE SIGN IN ──
  async function handleGoogleLogin() {
    if (googleSigningIn) return;
    setGoogleSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
      setShowLoginModal(false);
      setToast("Signed in successfully!");
    } catch (e: any) {
      const msg = e.code === "auth/popup-closed-by-user"
        ? "Sign-in cancelled."
        : e.code === "auth/unauthorized-domain"
        ? "Domain not authorized. Check Firebase Console."
        : e.code === "auth/network-request-failed"
        ? "Network error. Check your connection."
        : e.code === "auth/popup-blocked"
        ? "Popup blocked. Allow popups for this site."
        : "Sign-in failed. Try again.";
      setToast(msg);
    } finally {
      setGoogleSigningIn(false);
    }
  }

  async function handleLogout() {
    await signOut(auth);
    goTo("dashboard");
    setToast("Signed out.");
  }

  // ── SEARCH LEADS ──
  async function searchLeads() {
    if (!searchQuery.trim()) { setToast("Enter a business name to search."); return; }
    const maxLeads = Math.min(searchCount, limits.leadsPerMonth - usage.leadsUsed);
    if (maxLeads <= 0) { setToast("No leads remaining. Upgrade your plan."); goTo("plans"); return; }
    const allowed = await checkLimit("leads");
    if (!allowed) return;
    setRewardedFor("find");
    setPendingAction(() => () => doSearch(maxLeads));
  }

  async function doSearch(maxLeads: number) {
    setSearchStatus("searching");
    setLeads([]);
    setSelectedLeadId("");
    setLeadCardIndex(0);
    try {
      const response = await fetch("/api/leads", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ businessName: searchQuery.trim(), location: searchLocation.trim() || "Pakistan" }) });
      const data = await response.json();

      if (data.rateLimited) {
        setToast("Too many requests right now. Models are busy — try again in a minute.");
        setSearchStatus("error");
        return;
      }

      if (data.leads && data.leads.length > 0) {
        const limited = data.leads.slice(0, maxLeads);
        setLeads(limited);
        setSearchStatus("done");
        await incrementUsage("leads", { count: limited.length });
        goTo("leads");
      } else {
        setToast(data.error || "No leads found. Try a different search.");
        setSearchStatus("error");
      }
    } catch (err: any) { setToast(err.message || "Search failed. Check your connection."); setSearchStatus("error"); }
  }

  // ── SELECT LEAD ──
  function selectLead(lead: Lead) {
    setSelectedLeadId(lead.id);
    setCodeStatus("idle");
    setGeneratedCode("");
    setDeployStatus("idle");
    setPublicUrl("");
    makePromptWithLead(lead);
  }

  // ── MAKE PROMPT ──
  async function makePromptWithLead(lead: Lead) {
    setPromptStatus("making");
    goTo("prompt");
    try {
      const response = await fetch("/api/prompt", { method: "POST", headers: authHeaders(), body: JSON.stringify({ lead: { ...lead, extraInfo: lead.notes?.[0] || "" } }) });
      const data = await response.json();
      setSitePrompt(data.prompt || buildLocalPrompt(lead));
    } catch { setSitePrompt(buildLocalPrompt(lead)); }
    setPromptStatus("ready");
  }

  // ── GENERATE SITE ──
  async function generateSite() {
    const allowed = await checkLimit("sites");
    if (!allowed) return;
    setCodeStatus("coding");
    setGeneratedCode("");
    goTo("code");
    try {
      const response = await fetch("/api/generate", { method: "POST", headers: authHeaders(), body: JSON.stringify({ prompt: sitePrompt, lead: selectedLead }) });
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
              high_demand: "AI is experiencing high demand. Please try again in a few moments.",
              service_unavailable: "AI service is temporarily unavailable. Try again shortly.",
              auth_error: "API configuration error. Contact support.",
              generation_failed: "Something went wrong. Please try again.",
            };
            setToast(errorMessages[data.error] || data.message || "An error occurred.");
            setCodeStatus("error");
          }
          if (data.chunk) { fullCode += data.chunk; setGeneratedCode(fullCode); }
          if (data.reset && data.cleanCode) { fullCode = data.cleanCode; setGeneratedCode(fullCode); }
        }
      }
      if (!fullCode.trim()) { fullCode = sampleCode.replaceAll("786 Beauty Parlor", selectedLead.name); setGeneratedCode(fullCode); }
      setCodeStatus("done");
      await incrementUsage("sites");
    } catch { setGeneratedCode(sampleCode.replaceAll("786 Beauty Parlor", selectedLead?.name || "Business")); setCodeStatus("done"); setToast("Using backup design. AI generation is busy."); }
  }

  // ── PUBLISH ──
  async function publishSite() {
    if (!selectedLead) { setToast("No lead to publish."); return; }
    const allowed = await checkLimit("live");
    if (!allowed) return;
    setRewardedFor("host");
    setPendingAction(() => () => doPublish());
  }

  async function doPublish() {
    setDeployStatus("deploying");
    try {
      const response = await fetch("/api/publish", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({
          html: generatedCode,
          slug: slugify(selectedLead.name),
          leadName: selectedLead.name,
          leadPhone: selectedLead.phone,
          leadCategory: selectedLead.category,
          leadLocation: selectedLead.location,
          userName: user?.displayName || user?.email?.split("@")[0] || "user",
        }),
      });
      if (!response.ok) throw new Error("Publish failed");
      const data = await response.json();
      const url = data.url || `/sites/${user?.uid || "local"}/${slugify(selectedLead.name)}/`;
      const siteId = data.siteId || `site-${Date.now()}`;
      setPublicUrl(url);
      setDeployStatus("done");

      const site: SavedSite = { id: siteId, name: selectedLead.name, slug: slugify(selectedLead.name), phone: selectedLead.phone, category: selectedLead.category, location: selectedLead.location, url, createdAt: Date.now() };
      setSavedSites(prev => [site, ...prev]);
      await incrementUsage("sites");

      goTo("publish");
    } catch { setDeployStatus("done"); setToast("Publishing issue. Site may still be live."); goTo("publish"); }
  }

  // ── DELETE SITE ──
  async function deleteSite(site: SavedSite) {
    try {
      const headers: Record<string, string> = {};
      if (user) { headers["x-user-id"] = user.uid; headers["x-user-email"] = user.email || ""; }
      const token = await getIdToken();
      if (token) headers["Authorization"] = `Bearer ${token}`;
      const res = await fetch(`/api/sites/${site.id}`, { method: "DELETE", headers });
      const data = await res.json();
      setSavedSites(prev => prev.filter(s => s.id !== site.id));
      // Only decrement live count, don't refetch all usage
      setUsage(prev => ({ ...prev, liveUsed: Math.max(0, prev.liveUsed - 1) }));
      setToast(`"${site.name}" deleted.`);
    } catch { setToast("Failed to delete. Check your connection."); }
  }

  // ── DOWNLOAD ──
  function downloadHtml() {
    if (!limits.codeDownload && userPlan === "free") { setToast(getLimitMessage("codeDownload", userPlan)); goTo("plans"); return; }
    const blob = new Blob([generatedCode], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = `${slugify(selectedLead?.name || "site")}-index.html`;
    document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
  }

  function openWhatsApp() {
    if (!selectedLead) { setToast("No lead selected."); return; }
    const phone = selectedLead.phone.replace(/[^\d]/g, "");
    if (!phone || phone.length < 6) { setToast("Invalid phone number."); return; }
    window.open(`https://wa.me/${phone}?text=${encodeURIComponent(outreachText)}`, "_blank", "noopener,noreferrer");
    setToast("WhatsApp opened with your pitch.");
  }

  function copyLink() {
    const absolute = publicUrl.startsWith("http") ? publicUrl : `${window.location.origin}${publicUrl}`;
    navigator.clipboard.writeText(absolute);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  }

  // ── VOICE ──
  async function startCall() {
    if (!await checkLimit("calls")) return;
    setCallStatus("connecting");
    setCallError("");
    setCallTimeLeft(limits.callMinutesPerDay * 60);
    try {
      const wsProtocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      const socket = new WebSocket(`${wsProtocol}//${window.location.host}`);
      wsRef.current = socket;
      socket.onopen = () => { socket.send(JSON.stringify({ type: "setup", config: { voiceName: "Puck", systemInstruction: buildOwnerRoleplayInstruction(selectedLead) } })); };
      socket.onmessage = async (event) => {
        const message = JSON.parse(event.data);
        if (message.type === "ready") {
          setCallStatus("live");
          await captureMic(socket);
          callTimerRef.current = setInterval(() => {
            setCallTimeLeft((prev) => {
              if (prev <= 1) { stopCall(); setToast("Call ended — time limit reached."); return 0; }
              if (prev === 61) setToast("1 minute left — wrap up!");
              return prev - 1;
            });
          }, 1000);
        }
        if (message.type === "audio") await playAudio(message.audio);
        if (message.type === "interrupted") clearAudioQueue();
        if (message.type === "error") {
          const err = String(message.error || "").toLowerCase();
          let friendly = "Voice call failed. Try again.";
          if (err.includes("429") || err.includes("quota")) friendly = "Voice service is busy. Try again in a moment.";
          else if (err.includes("503") || err.includes("unavailable")) friendly = "Voice service is temporarily down. Try again shortly.";
          else if (err.includes("api key") || err.includes("permission")) friendly = "Voice config error. Contact support.";
          setCallError(friendly); setCallStatus("error");
        }
      };
      socket.onerror = () => { setCallError("Could not connect to voice service. Check your connection."); setCallStatus("error"); };
    } catch (err: any) { setCallError(err.message || "Call failed"); setCallStatus("error"); }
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
    source.connect(processor); processor.connect(context.destination);
  }

  async function playAudio(base64: string) {
    audioQueueRef.current.push(base64);
    if (!isPlayingRef.current) processAudioQueue();
  }

  async function processAudioQueue() {
    if (audioQueueRef.current.length === 0) { isPlayingRef.current = false; return; }
    isPlayingRef.current = true;
    const base64 = audioQueueRef.current.shift()!;
    const context = audioContextRef.current || new AudioContext({ sampleRate: 24000 });
    audioContextRef.current = context;
    const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
    const pcm = new Int16Array(bytes.buffer);
    const audioBuffer = context.createBuffer(1, pcm.length, 24000);
    const channel = audioBuffer.getChannelData(0);
    for (let i = 0; i < pcm.length; i++) channel[i] = pcm[i] / 32768;
    const source = context.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(context.destination);
    currentSourceRef.current = source;
    source.onended = () => { currentSourceRef.current = null; processAudioQueue(); };
    source.start();
  }

  function clearAudioQueue() {
    audioQueueRef.current = [];
    if (currentSourceRef.current) { try { currentSourceRef.current.stop(); } catch {} currentSourceRef.current = null; }
    isPlayingRef.current = false;
  }

  function stopCall() {
    if (callTimerRef.current) { clearInterval(callTimerRef.current); callTimerRef.current = null; }
    clearAudioQueue();
    processorRef.current?.disconnect();
    streamRef.current?.getTracks().forEach((track) => track.stop());
    try { wsRef.current?.send(JSON.stringify({ type: "close" })); wsRef.current?.close(); } catch {}
    processorRef.current = null; streamRef.current = null; wsRef.current = null;
    const elapsed = Math.ceil((limits.callMinutesPerDay * 60 - callTimeLeft) / 60);
    if (elapsed > 0 && user) incrementUsage("calls", { minutes: elapsed });
    setCallStatus("idle"); setCallTimeLeft(limits.callMinutesPerDay * 60);
    goTo("dashboard");
    setToast("Call ended. Back to dashboard.");
  }

  // ── UPDATE DISPLAY NAME ──
  async function updateDisplayName(newName: string) {
    if (!newName.trim() || !user) return;
    try {
      const headers = authHeaders();
      const token = await getIdToken();
      if (token) headers["Authorization"] = `Bearer ${token}`;
      await fetch("/api/profile/update", { method: "POST", headers, body: JSON.stringify({ name: newName.trim() }) });
      setToast("Display name updated!");
    } catch { setToast("Failed to update name."); }
  }

  // ── USAGE PERCENT ──
  function usagePercent(used: number, limit: number) { return limit >= 999999 ? 0 : Math.min(100, Math.round((used / limit) * 100)); }

  // ── EDIT SITE ──
  async function startEditing(site: SavedSite) {
    if (limits.editsPerSite <= 0) {
      setToast(getLimitMessage("edits", userPlan));
      goTo("plans");
      return;
    }
    setEditingSite(site);
    setEditMessages([]);
    setEditInput("");
    setEditError("");
    goTo("edit");
    // Fetch current site code
    try {
      const res = await fetch(site.url);
      if (res.ok) {
        const code = await res.text();
        setEditCode(code);
      } else {
        setEditError("Could not load site code.");
      }
    } catch {
      setEditError("Could not load site code. Check your connection.");
    }
  }

  async function sendEditMessage() {
    if (!editInput.trim() || !editingSite || editLoading) return;
    if (!user) { setShowLoginModal(true); return; }

    const userMsg = editInput.trim();
    setEditInput("");
    setEditMessages(prev => [...prev, { role: "user", text: userMsg }]);
    setEditLoading(true);
    setEditError("");

    try {
      const headers = authHeaders();
      const token = await getIdToken();
      if (token) headers["Authorization"] = `Bearer ${token}`;
      const res = await fetch("/api/edit", {
        method: "POST",
        headers,
        body: JSON.stringify({
          siteId: editingSite.id,
          currentCode: editCode,
          userMessage: userMsg,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        const errMsg = data.message || data.error || "Edit failed.";
        if (data.error === "edits_locked") {
          setToast(errMsg);
          goTo("plans");
          return;
        }
        if (data.error === "edits_exhausted") {
          setToast(errMsg);
          goTo("plans");
          return;
        }
        throw new Error(errMsg);
      }
      if (data.newCode) {
        setEditCode(data.newCode);
        setEditMessages(prev => [...prev, { role: "ai", text: `Done! Updated your site. ${data.editsRemaining} edits remaining.` }]);
      }
    } catch (err: any) {
      setEditError(err.message || "Edit failed. Try again.");
      setEditMessages(prev => [...prev, { role: "ai", text: `Error: ${err.message || "Edit failed."}` }]);
    } finally {
      setEditLoading(false);
    }
  }

  // ── RENDER ──
  if (view === "landing") {
    return <LandingPage onNavigate={navigateTo} />;
  }

  return (
    <div className="app-container min-h-screen relative text-[var(--ink)] overflow-hidden">
      <div className="ambient-background">
        <div className="ambient-orb ambient-orb-1" />
        <div className="ambient-orb ambient-orb-2" />
        <div className="ambient-orb ambient-orb-3" />
      </div>
      <div className="dot-grid" />

      {/* Mobile Menu */}
      <button className="mobile-menu-btn" onClick={() => setMobileMenuOpen(!mobileMenuOpen)}>
        {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
      </button>
      {mobileMenuOpen && <div className="mobile-backdrop" onClick={() => setMobileMenuOpen(false)} />}

      {/* Sidebar */}
      <aside className={`sidebar ${sidebarOpen ? 'expanded' : 'collapsed'} ${mobileMenuOpen ? 'mobile-open' : ''}`}>
        <div className="sidebar-brand">
          <button className="sidebar-brand-btn" onClick={() => { goTo("dashboard"); setMobileMenuOpen(false); }}>
            <div className="sidebar-logo"><Sparkles size={16} /></div>
            {sidebarOpen && <span className="sidebar-brand-text">AllEasy.ai</span>}
          </button>
        </div>

        <nav className="sidebar-nav">
          <div className="sidebar-section">
            {sidebarOpen && <div className="sidebar-section-label">Workflow</div>}
            {steps.map((item, index) => {
              const isActive = item.key === step;
              const isCompleted = index < activeIndex;
              const isClickable = index <= activeIndex;
              const Icon = item.icon;
              return (
                <button key={item.key} onClick={() => { if (isClickable) { goTo(item.key); setMobileMenuOpen(false); } }}
                  disabled={!isClickable}
                  className={`sidebar-item ${isActive ? 'active' : ''} ${isCompleted ? 'completed' : ''} ${!isClickable ? 'disabled' : ''}`}
                  title={!sidebarOpen ? item.label : undefined}>
                  <div className="sidebar-item-icon"><Icon size={18} /></div>
                  {sidebarOpen && <div className="sidebar-item-text"><span className="sidebar-item-label">{item.label}</span><span className="sidebar-item-detail">{item.detail}</span></div>}
                  {isActive && <div className="sidebar-active-indicator" />}
                </button>
              );
            })}
          </div>
        </nav>

        {/* Sidebar Footer: Auth + Plan */}
        <div className="sidebar-footer">
          {sidebarOpen && user && (
            <div className="sidebar-plan-badge" onClick={() => setPlansComingSoon(true)}>
              <Zap size={12} />
              <span>{PLANS[userPlan].name}</span>
              {userPlan !== "free" && <span className="sidebar-plan-price">{PLANS[userPlan].price}/mo</span>}
            </div>
          )}
          <button className="sidebar-collapse-btn" onClick={() => setSidebarOpen(!sidebarOpen)} title={sidebarOpen ? "Collapse" : "Expand"}>
            <Layout size={18} className={`collapse-icon ${!sidebarOpen ? 'rotated' : ''}`} />
            {sidebarOpen && <span>Collapse</span>}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className={`main-content ${sidebarOpen ? 'sidebar-expanded' : 'sidebar-collapsed'}`}>
        <div className="ferrofluid-bg">
          <Ferrofluid colors={["#6366f1", "#818cf8", "#a5b4fc"]} speed={0.25} scale={1.8} turbulence={0.6} fluidity={0.12} rimWidth={0.12} sharpness={3} shimmer={0.8} glow={1.2} flowDirection="down" opacity={0.4} mouseInteraction={false} paused={false} dpr={1} />
        </div>

        {rewardedFor && (
          <RewardedAd
            zoneId="11212939"
            duration={8}
            label={rewardedFor === "find" ? "Watch Ad to Find Leads" : "Watch Ad to Host Site"}
            onComplete={() => {
              const action = pendingAction;
              setRewardedFor(null);
              setPendingAction(null);
              if (action) action();
            }}
            onCancel={() => { setRewardedFor(null); setPendingAction(null); }}
          />
        )}

        <div className={`content-panel ${(step === "search" || step === "leads") ? "single" : ""} ${(step === "dashboard" || step === "plans") ? "full" : ""}`}>
          <div className="panel-left">

            {/* ═══════════ DASHBOARD ═══════════ */}
            {step === "dashboard" && (
              <div className="dashboard animate-fade-in">
                {/* Welcome Header */}
                <div className="dashboard-welcome">
                  <div className="dashboard-welcome-content">
                    {user ? (
                      <>
                        <div className="dashboard-avatar">
                          {user.photoURL ? (
                            <img src={user.photoURL} alt="" className="w-full h-full rounded-full" />
                          ) : (
                            <span className="text-lg font-bold text-white">{(user.displayName?.[0] || user.email?.[0] || "?").toUpperCase()}</span>
                          )}
                        </div>
                        <div>
                          <h1 className="dashboard-greeting">
                            Welcome back, {user.displayName?.split(" ")[0] || "there"} 👋
                            <button className="dashboard-edit-name" onClick={async () => {
                              const name = prompt("Enter your display name:", user.displayName || "");
                              if (name && name.trim()) await updateDisplayName(name.trim());
                            }} title="Edit name">
                              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                            </button>
                          </h1>
                          <p className="dashboard-subtitle">Your AI sales co-pilot is ready to go.</p>
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="dashboard-welcome-icon">
                          <Zap size={24} />
                        </div>
                        <div>
                          <h1 className="dashboard-greeting">Turn Cold Leads Into Customers</h1>
                          <p className="dashboard-subtitle">Find businesses, build sites, make calls, close deals.</p>
                        </div>
                      </>
                    )}
                  </div>
                  {!authLoading && !user && (
                    <button className="dashboard-signin-btn" onClick={() => setShowLoginModal(true)}>
                      <LogIn size={14} /> Sign In
                    </button>
                  )}
                  {!authLoading && user && (
                    <button className="dashboard-signout-btn" onClick={handleLogout}>
                      <LogOut size={14} /> Sign Out
                    </button>
                  )}
                </div>

                {/* Stat Cards Grid */}
                {user && (
                  <div className="dashboard-stats">
                    <div className="stat-card stat-card-accent" style={{ animationDelay: "0ms" }}>
                      <div className="stat-card-icon"><Search size={18} /></div>
                      <div className="stat-card-info">
                        <span className="stat-card-value">{usage.leadsUsed}</span>
                        <span className="stat-card-limit">/ {usage.leadsLimit >= 999999 ? "∞" : usage.leadsLimit}</span>
                      </div>
                      <span className="stat-card-label">Leads Found</span>
                      <div className="stat-card-bar"><div className="stat-card-bar-fill" style={{ width: usage.leadsLimit >= 999999 ? "0%" : `${Math.min(100, (usage.leadsUsed / usage.leadsLimit) * 100)}%` }} /></div>
                    </div>
                    <div className="stat-card stat-card-green" style={{ animationDelay: "60ms" }}>
                      <div className="stat-card-icon"><Code2 size={18} /></div>
                      <div className="stat-card-info">
                        <span className="stat-card-value">{usage.sitesUsed}</span>
                        <span className="stat-card-limit">/ {usage.sitesLimit >= 999999 ? "∞" : usage.sitesLimit}</span>
                      </div>
                      <span className="stat-card-label">Sites Built</span>
                      <div className="stat-card-bar"><div className="stat-card-bar-fill" style={{ width: usage.sitesLimit >= 999999 ? "0%" : `${Math.min(100, (usage.sitesUsed / usage.sitesLimit) * 100)}%` }} /></div>
                    </div>
                    <div className="stat-card stat-card-violet" style={{ animationDelay: "120ms" }}>
                      <div className="stat-card-icon"><Globe2 size={18} /></div>
                      <div className="stat-card-info">
                        <span className="stat-card-value">{usage.liveUsed}</span>
                        <span className="stat-card-limit">/ {usage.liveLimit >= 999999 ? "∞" : usage.liveLimit}</span>
                      </div>
                      <span className="stat-card-label">Sites Live</span>
                      <div className="stat-card-bar"><div className="stat-card-bar-fill" style={{ width: usage.liveLimit >= 999999 ? "0%" : `${Math.min(100, (usage.liveUsed / usage.liveLimit) * 100)}%` }} /></div>
                    </div>
                    <div className="stat-card stat-card-rose" style={{ animationDelay: "180ms" }}>
                      <div className="stat-card-icon"><Phone size={18} /></div>
                      <div className="stat-card-info">
                        <span className="stat-card-value">{usage.callsUsed}</span>
                        <span className="stat-card-limit">/ {usage.callsLimit >= 999999 ? "∞" : usage.callsLimit}</span>
                      </div>
                      <span className="stat-card-label">Call Minutes</span>
                      <div className="stat-card-bar"><div className="stat-card-bar-fill" style={{ width: usage.callsLimit >= 999999 ? "0%" : `${Math.min(100, (usage.callsUsed / usage.callsLimit) * 100)}%` }} /></div>
                    </div>
                  </div>
                )}

                {/* Quick Actions */}
                <div className="dashboard-section">
                  <h3 className="dashboard-section-title">Quick Actions</h3>
                  <div className="dashboard-actions">
                    {user ? (
                      <>
                        <button className="action-card" onClick={() => goTo("search")}>
                          <div className="action-card-icon accent"><Search size={20} /></div>
                          <div className="action-card-text">
                            <span className="action-card-title">Find Leads</span>
                            <span className="action-card-desc">Search Google Maps for businesses</span>
                          </div>
                          <svg className="action-card-arrow" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="9 18 15 12 9 6"/></svg>
                        </button>
                        <button className="action-card" onClick={() => goTo("search")}>
                          <div className="action-card-icon green"><Code2 size={20} /></div>
                          <div className="action-card-text">
                            <span className="action-card-title">Build Website</span>
                            <span className="action-card-desc">AI generates a site in seconds</span>
                          </div>
                          <svg className="action-card-arrow" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="9 18 15 12 9 6"/></svg>
                        </button>
                        <button className="action-card" onClick={() => goTo("search")}>
                          <div className="action-card-icon violet"><Phone size={20} /></div>
                          <div className="action-card-text">
                            <span className="action-card-title">Practice Call</span>
                            <span className="action-card-desc">Roleplay as the business owner</span>
                          </div>
                          <svg className="action-card-arrow" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="9 18 15 12 9 6"/></svg>
                        </button>
                      </>
                    ) : (
                      <>
                        <div className="action-card disabled">
                          <div className="action-card-icon accent"><Search size={20} /></div>
                          <div className="action-card-text">
                            <span className="action-card-title">Find Leads</span>
                            <span className="action-card-desc">Sign in to start searching</span>
                          </div>
                        </div>
                        <div className="action-card disabled">
                          <div className="action-card-icon green"><Code2 size={20} /></div>
                          <div className="action-card-text">
                            <span className="action-card-title">Build Website</span>
                            <span className="action-card-desc">AI generates a site in seconds</span>
                          </div>
                        </div>
                        <div className="action-card disabled">
                          <div className="action-card-icon violet"><Phone size={20} /></div>
                          <div className="action-card-text">
                            <span className="action-card-title">Practice Call</span>
                            <span className="action-card-desc">Roleplay as the business owner</span>
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                </div>

                {/* Free User Ads — In-Page Push notifications + MultiTag (auto banners/vignettes) */}
                {user && userPlan === "free" && (
                  <div className="dashboard-section">
                    <MonetagAd zoneId="11212939" />
                  </div>
                )}

                {/* Your Sites */}
                <div className="dashboard-section">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="dashboard-section-title">Your Sites</h3>
                    {savedSites.length > 0 && <span className="text-[10px] font-mono text-[var(--ink-muted)]">{savedSites.length} total</span>}
                  </div>
                  {savedSites.length > 0 ? (
                    <div className="dashboard-sites-grid">
                      {savedSites.slice(0, 6).map((site, i) => (
                        <div key={site.id} className="site-card" style={{ animationDelay: `${i * 50}ms` }}>
                          <div className="site-card-header">
                            <Globe2 size={14} className="text-[var(--accent)]" />
                            <span className="site-card-status live">Live</span>
                          </div>
                          <h4 className="site-card-name">{site.name}</h4>
                          <p className="site-card-meta">{site.category} · {site.location}</p>
                          <div className="site-card-actions">
                            <a href={site.url} target="_blank" rel="noopener noreferrer" className="site-card-btn"><Globe2 size={12} /> Visit</a>
                            {user && limits.editsPerSite > 0 && (
                              <button className="site-card-btn" onClick={() => startEditing(site)}><Wand2 size={12} /> Edit</button>
                            )}
                            <button className="site-card-btn" onClick={() => copySiteLink(site)}><Copy size={12} /> Copy</button>
                            <button className="site-card-btn danger" onClick={() => deleteSite(site)}><Trash2 size={12} /></button>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="dashboard-empty">
                      <div className="dashboard-empty-icon"><Globe2 size={28} /></div>
                      <p className="dashboard-empty-title">No sites yet</p>
                      <p className="dashboard-empty-desc">{user ? "Start your first deal to build a website." : "Sign in to start building sites."}</p>
                    </div>
                  )}
                </div>

                {/* Upgrade Banner */}
                {user && userPlan === "free" && (
                  <div className="dashboard-upgrade" onClick={() => setPlansComingSoon(true)}>
                    <div className="dashboard-upgrade-glow" />
                    <div className="dashboard-upgrade-content">
                      <div className="dashboard-upgrade-icon"><Zap size={20} /></div>
                      <div>
                        <h4 className="dashboard-upgrade-title">Plans Coming Soon — Use Free for Now</h4>
                        <p className="dashboard-upgrade-desc">3 leads, 1 site, 3 min calls. We're making sure AllEasy.ai is perfect for you!</p>
                      </div>
                    </div>
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="flex-shrink-0 text-amber-500"><polyline points="9 18 15 12 9 6"/></svg>
                  </div>
                )}
              </div>
            )}

            {/* ═══════════ PLANS ═══════════ */}
            {step === "plans" && (
              <div className="plans-page animate-fade-in">
                <div className="plans-page-header">
                  <button className="plans-back" onClick={() => goTo("dashboard")}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="15 18 9 12 15 6"/></svg>
                    Back
                  </button>
                  <div className="plans-page-title-group">
                    <h1 className="plans-page-title">Choose Your Plan</h1>
                    <p className="plans-page-subtitle">Start free, upgrade when you're ready to grow.</p>
                  </div>
                </div>

                {/* Coming Soon Banner */}
                <div className="plans-coming-soon-banner" style={{
                  display: "flex", alignItems: "center", gap: "12px", padding: "16px 20px",
                  borderRadius: "12px", background: "linear-gradient(135deg, rgba(245,158,11,0.08), rgba(249,115,22,0.08))",
                  border: "1px solid rgba(245,158,11,0.2)", marginBottom: "24px", maxWidth: "600px", marginLeft: "auto", marginRight: "auto"
                }}>
                  <span style={{ fontSize: "24px", flexShrink: 0 }}>🚀</span>
                  <div>
                    <strong style={{ display: "block", color: "var(--ink)", fontSize: "14px", marginBottom: "2px" }}>Plans Coming Soon!</strong>
                    <p style={{ color: "var(--ink-secondary)", fontSize: "13px", lineHeight: 1.5, margin: 0 }}>
                      We're making sure AllEasy.ai is perfect for you. <strong style={{ color: "var(--accent)" }}>Use the Free plan for now</strong> — no credit card needed!
                    </p>
                  </div>
                </div>

                <div className="plans-page-grid">
                  {PLAN_ORDER.map((key) => {
                    const plan = PLANS[key];
                    const isCurrent = key === userPlan;
                    const isFree = key === "free";
                    const isPopular = key === "easyDollar";
                    return (
                      <div key={key} className={`plan-page-card ${isCurrent ? "current" : ""} ${isPopular ? "popular" : ""}`}>
                        {isPopular && <div className="plan-page-popular">Most Popular</div>}
                        <div className="plan-page-icon">
                          {isFree ? "🎯" : key === "easyCents" ? "🪙" : key === "easyDollar" ? "💰" : "👑"}
                        </div>
                        <h3 className="plan-page-name">{plan.name}</h3>
                        <div className="plan-page-price">
                          <span className="plan-page-price-value">{plan.price}</span>
                          <span className="plan-page-price-period">/mo</span>
                        </div>
                        {!isFree && (
                          <div style={{
                            display: "inline-block", padding: "2px 8px", borderRadius: "6px", fontSize: "10px",
                            fontWeight: 700, color: "#f59e0b", background: "rgba(245,158,11,0.1)",
                            border: "1px solid rgba(245,158,11,0.2)", marginBottom: "12px",
                            textTransform: "uppercase", letterSpacing: "0.05em"
                          }}>Coming Soon</div>
                        )}
                        <div className="plan-page-features">
                          <div className="plan-page-feature">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#10b981" strokeWidth="2.5"><polyline points="20 6 9 17 4 12"/></svg>
                            <span>{plan.limits.leadsPerMonth >= 999999 ? "Unlimited" : plan.limits.leadsPerMonth} leads/month</span>
                          </div>
                          <div className="plan-page-feature">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#10b981" strokeWidth="2.5"><polyline points="20 6 9 17 4 12"/></svg>
                            <span>{plan.limits.sitesPerMonth >= 999999 ? "Unlimited" : plan.limits.sitesPerMonth} sites/month</span>
                          </div>
                          <div className="plan-page-feature">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#10b981" strokeWidth="2.5"><polyline points="20 6 9 17 4 12"/></svg>
                            <span>{plan.limits.sitesLive >= 999999 ? "Unlimited" : plan.limits.sitesLive} sites live</span>
                          </div>
                          <div className="plan-page-feature">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#10b981" strokeWidth="2.5"><polyline points="20 6 9 17 4 12"/></svg>
                            <span>{plan.limits.callMinutesPerDay >= 999999 ? "Unlimited" : plan.limits.callMinutesPerDay} min calls/day</span>
                          </div>
                          {!isFree && (
                            <div className="plan-page-feature">
                              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#10b981" strokeWidth="2.5"><polyline points="20 6 9 17 4 12"/></svg>
                              <span>{plan.limits.editsPerSite} edits/site</span>
                            </div>
                          )}
                          {plan.limits.codeDownload && (
                            <div className="plan-page-feature">
                              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#10b981" strokeWidth="2.5"><polyline points="20 6 9 17 4 12"/></svg>
                              <span>Code download</span>
                            </div>
                          )}
                          {plan.limits.prioritySupport && (
                            <div className="plan-page-feature">
                              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#10b981" strokeWidth="2.5"><polyline points="20 6 9 17 4 12"/></svg>
                              <span>Priority support</span>
                            </div>
                          )}
                        </div>
                        {isCurrent ? (
                          <div className="plan-page-btn current">Current Plan</div>
                        ) : isFree ? (
                          <button className="plan-page-btn secondary" onClick={() => goTo("dashboard")}>Switch to Free</button>
                        ) : (
                          <button className={`plan-page-btn ${isPopular ? "primary" : "secondary"}`} onClick={() => setPlansComingSoon(true)}>
                            Coming Soon
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ═══════════ SEARCH ═══════════ */}
            {step === "search" && (
              <div className="animate-fade-in flex flex-col items-center justify-center text-center h-full -mt-4">
                <div className="w-14 h-14 rounded-2xl bg-[var(--accent-bg)] border border-[var(--accent-border)] flex items-center justify-center mb-4">
                  <Search size={24} className="text-[var(--accent)]" />
                </div>
                <h2 className="stage-title">Find Businesses</h2>
                <p className="stage-copy max-w-[280px]">Real businesses from Google Maps. Real phone numbers. Ready to call.</p>
                <div className="w-full max-w-[320px] space-y-2.5">
                  <div className="minimal-field">
                    <label>Business or Niche</label>
                    <input value={searchQuery} onChange={e => setSearchQuery(e.target.value)} placeholder="Beauty Salon, Cafe, Gym..." onKeyDown={e => e.key === "Enter" && searchLeads()} />
                  </div>
                  <div className="minimal-field">
                    <label>Location</label>
                    <input value={searchLocation} onChange={e => setSearchLocation(e.target.value)} placeholder="Lahore, Karachi, Islamabad..." onKeyDown={e => e.key === "Enter" && searchLeads()} />
                  </div>
                  <div className="minimal-field">
                    <label>How many leads? <span className="text-[var(--ink-muted)]">(max {limits.leadsPerMonth >= 999999 ? "∞" : limits.leadsPerMonth - usage.leadsUsed} left)</span></label>
                    <div className="flex items-center gap-2">
                      {[1, 3, 5, 10, 20].filter(n => n <= Math.min(limits.maxLeadsPerSearch, limits.leadsPerMonth - usage.leadsUsed)).map(n => (
                        <button key={n} className={`flex-1 py-2 rounded-lg text-xs font-semibold border transition-all ${searchCount === n ? "bg-[var(--accent)] text-white border-[var(--accent)]" : "bg-[var(--surface)] text-[var(--ink-secondary)] border-[var(--border)] hover:border-[var(--accent-border)]"}`} onClick={() => setSearchCount(n)}>{n}</button>
                      ))}
                    </div>
                  </div>
                </div>
                <button className="btn-primary w-full max-w-[320px] mt-5" onClick={searchLeads} disabled={searchStatus === "searching"}>
                  {searchStatus === "searching" ? <><Loader2 className="spin" size={14} /> Searching Maps...</> : <><Search size={14} /> Find Leads</>}
                </button>
              </div>
            )}

            {/* ═══════════ LEADS ═══════════ */}
            {step === "leads" && (
              <div className="animate-fade-in flex flex-col h-full">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <div className="stage-kicker mb-0"><Search size={13} /> 01. Find</div>
                    <p className="text-[11px] text-zinc-500 mt-1">{leads.length} businesses found</p>
                  </div>
                  <button className="btn-secondary text-[11px] py-1.5 px-3" onClick={() => goTo("search")}><Search size={11} /> New Search</button>
                </div>
                <div className="flex-1 flex flex-col items-center justify-center relative">
                  {leads.length > 0 && (() => {
                    const lead = leads[leadCardIndex];
                    const isExpanded = selectedLeadId === lead.id;
                    return (
                      <div className="w-full max-w-[420px]">
                        <div className={`bg-white border rounded-2xl p-5 transition-all duration-200 ${isExpanded ? "border-[var(--accent-border)] shadow-md" : "border-[var(--border)] hover:border-[var(--ink-muted)] hover:shadow-sm"}`}>
                          <div className="flex items-start justify-between mb-3">
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 mb-1">
                                <span className="text-[10px] font-mono text-[var(--ink-muted)]">{String(leadCardIndex + 1).padStart(2, "0")}/{String(leads.length).padStart(2, "0")}</span>
                                {lead.rating > 0 && <span className="flex items-center gap-0.5 text-[11px] font-semibold text-[#f59e0b]"><Star size={10} className="fill-[#f59e0b]" /> {lead.rating}</span>}
                                {lead.reviews > 0 && <span className="text-[10px] text-[var(--ink-muted)]">({lead.reviews})</span>}
                              </div>
                              <h3 className="text-base font-bold text-[var(--ink)] leading-tight">{lead.name}</h3>
                              <div className="flex items-center gap-2 mt-1">
                                {lead.category && <span className="text-[9px] font-semibold uppercase tracking-wider text-[var(--accent)] bg-[var(--accent-bg)] px-2 py-0.5 rounded">{lead.category}</span>}
                                {lead.priceRange && <span className="text-[10px] text-[var(--ink-muted)]">{lead.priceRange}</span>}
                              </div>
                            </div>
                          </div>
                          <div className="space-y-1.5 mb-3">
                            <div className="flex items-center gap-2.5"><Phone size={11} className="text-[var(--ink-muted)] shrink-0" /><span className="text-sm text-[var(--ink-secondary)] font-mono">{lead.phone}</span></div>
                            {lead.address && <div className="flex items-start gap-2.5"><MapPin size={11} className="text-[var(--ink-muted)] shrink-0 mt-0.5" /><span className="text-[11px] text-[var(--ink-muted)] leading-relaxed">{lead.address}</span></div>}
                          </div>
                          {isExpanded && (
                            <div className="animate-fade-in border-t border-[var(--border-light)] pt-3 mb-3 space-y-2">
                              {lead.website && <div className="flex items-center gap-2.5"><Globe2 size={11} className="text-[var(--ink-muted)] shrink-0" /><a href={lead.website.startsWith("http") ? lead.website : `https://${lead.website}`} target="_blank" rel="noopener noreferrer" className="text-[11px] text-[var(--accent)] hover:underline truncate">{lead.website}</a></div>}
                              {lead.notes?.[0] && <div className="text-[10px] text-[var(--ink-muted)] leading-relaxed line-clamp-3">{lead.notes[0]}</div>}
                            </div>
                          )}
                          <div className="flex gap-2">
                            <a href={lead.mapsUrl || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(lead.name + " " + lead.location)}`} target="_blank" rel="noopener noreferrer" className="flex-1 flex items-center justify-center gap-1.5 text-[11px] font-semibold text-[var(--accent)] bg-[var(--accent-bg)] border border-[var(--accent-border)] py-2 rounded-lg hover:bg-[rgba(108,92,231,0.1)] transition-colors"><MapPin size={11} /> Maps</a>
                            <a href={`https://wa.me/${lead.phone.replace(/[^\d]/g, "")}`} target="_blank" rel="noopener noreferrer" className="flex-1 flex items-center justify-center gap-1.5 text-[11px] font-semibold text-[var(--green)] bg-[var(--green-bg)] border border-[var(--green-border)] py-2 rounded-lg hover:bg-[rgba(0,184,148,0.1)] transition-colors"><ExternalLink size={11} /> WhatsApp</a>
                          </div>
                          <button className="btn-primary w-full mt-3" onClick={() => selectLead(lead)}>Choose {lead.name.split(" ")[0]} <ArrowRight size={14} /></button>
                        </div>
                        <div className="flex items-center justify-center gap-2 mt-4">
                          <button className="w-7 h-7 rounded-full bg-[var(--surface)] border border-[var(--border)] flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--surface-active)] transition-colors disabled:opacity-30" onClick={() => setLeadCardIndex(i => Math.max(0, i - 1))} disabled={leadCardIndex === 0}><ChevronLeft size={13} /></button>
                          <div className="flex gap-1.5">{leads.map((_, i) => <button key={i} className={`h-1.5 rounded-full transition-all duration-200 ${i === leadCardIndex ? "w-5 bg-[var(--accent)]" : "w-1.5 bg-[var(--border)] hover:bg-[var(--ink-muted)]"}`} onClick={() => setLeadCardIndex(i)} />)}</div>
                          <button className="w-7 h-7 rounded-full bg-[var(--surface)] border border-[var(--border)] flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--surface-active)] transition-colors disabled:opacity-30" onClick={() => setLeadCardIndex(i => Math.min(leads.length - 1, i + 1))} disabled={leadCardIndex === leads.length - 1}><ArrowRight size={14} /></button>
                        </div>
                      </div>
                    );
                  })()}
                </div>
              </div>
            )}

            {/* ═══════════ PROMPT ═══════════ */}
            {step === "prompt" && (
              <div className="stage-view animate-fade-in">
                <div className="stage-kicker"><Wand2 size={13} /> 02. Brief</div>
                <BlurText text="Your AI designed this." className="stage-title" />
                <p className="stage-copy">Review the blueprint. Edit if you want — or just approve and let AI build it.</p>
                <div className="prompt-box">
                  <header><span className="text-[10px] uppercase tracking-wider font-semibold text-[var(--ink-muted)]">Design Brief</span>{promptStatus === "making" && <Loader2 className="spin text-[var(--accent)]" size={12} />}</header>
                  {promptStatus === "making" ? <div className="h-[180px] flex items-center justify-center"><Loader2 className="spin text-[var(--accent)]" size={20} /></div> : <textarea className="h-[180px] text-xs p-3 leading-relaxed text-[var(--ink-secondary)]" value={sitePrompt} onChange={e => setSitePrompt(e.target.value)} placeholder="Write your design brief here..." />}
                </div>
                <div className="flex gap-3">
                  <button className="btn-secondary flex-1" onClick={goBack}><ChevronLeft size={14} /> Back</button>
                  <button className="btn-primary flex-1" onClick={generateSite} disabled={promptStatus !== "ready"}>Build Website <Code2 size={14} /></button>
                </div>
              </div>
            )}

            {/* ═══════════ CODE ═══════════ */}
            {step === "code" && (
              <div className="stage-view animate-fade-in">
                <div className="stage-kicker"><Code2 size={13} /> 03. Build</div>
                <BlurText text="Building your website." className="stage-title" />
                <p className="stage-copy">{codeStatus === "coding" ? "AI is writing the code right now. This takes 10-20 seconds..." : codeStatus === "error" ? "Generation failed. You can try again." : "Done. Your site is ready to go live."}</p>
                {user && userPlan === "free" && <TextAd zoneId="11212939" />}
                <div className="flex gap-3">
                  <button className="btn-secondary flex-1" onClick={goBack} disabled={codeStatus === "coding"}><ChevronLeft size={14} /> Back</button>
                  {userPlan !== "free" && <button className="btn-secondary flex-1" onClick={downloadHtml} disabled={!generatedCode}><Download size={14} /> Download</button>}
                  <button className="btn-primary flex-1" onClick={publishSite} disabled={codeStatus !== "done" || deployStatus === "deploying"}>
                    {deployStatus === "deploying" ? <><Loader2 className="spin" size={14} /> Deploying...</> : deployStatus === "done" ? <><Check size={14} /> Live!</> : <><Globe2 size={14} /> Go Live</>}
                  </button>
                </div>
              </div>
            )}

            {/* ═══════════ PUBLISH ═══════════ */}
            {step === "publish" && (
              <div className="stage-view animate-fade-in">
                <div className="stage-kicker"><Globe2 size={13} /> 04. Host</div>
                <BlurText text="Your site is live." className="stage-title" />
                <div className="bg-white border border-[var(--border)] rounded-xl p-3.5 mb-4">
                  <span className="text-[10px] uppercase text-[var(--ink-muted)] font-semibold tracking-wider">Hosted At</span>
                  <div className="text-[var(--accent)] font-mono text-sm mt-1 truncate bg-[var(--bg)] px-3 py-2 rounded-lg border border-[var(--border-light)] flex justify-between items-center">
                    <span className="truncate">{publicUrl ? `${window.location.origin}${publicUrl}` : (selectedLead ? `${window.location.origin}/sites/${slugify(selectedLead.name)}/` : "—")}</span>
                    <button className="p-1.5 bg-[var(--surface-active)] border border-[var(--border)] rounded hover:bg-[var(--surface-hover)] text-[var(--ink)] shrink-0 ml-2" onClick={copyLink}>{copied ? <Check size={11} /> : <Copy size={11} />}</button>
                  </div>
                </div>
                <div className="bg-white border border-[var(--border)] rounded-xl p-3.5 mb-5">
                  <header className="flex justify-between items-center pb-2 border-b border-[var(--border-light)] mb-2">
                    <span className="text-[10px] uppercase tracking-wider font-semibold text-[var(--ink-muted)]">WhatsApp Message</span>
                    <button className="p-1 bg-[var(--surface-active)] border border-[var(--border)] rounded hover:bg-[var(--surface-hover)] text-[var(--ink)]" onClick={() => navigator.clipboard.writeText(outreachText).then(() => setToast("Copied."))}><Copy size={11} /></button>
                  </header>
                  <div className="text-xs text-[var(--ink-secondary)] whitespace-pre-wrap font-sans max-h-[100px] overflow-y-auto bg-[var(--bg)] p-2.5 rounded-lg leading-relaxed border border-[var(--border-light)]">{outreachText || "Fill lead details first."}</div>
                </div>
                <div className="flex gap-2">
                  <button className="btn-primary flex-[2]" onClick={openWhatsApp}><Send size={13} /> Send on WhatsApp</button>
                  <button className="btn-secondary flex-1" onClick={() => goTo("practice")}><Mic size={12} /> Practice Call</button>
                </div>
              </div>
            )}

            {/* ═══════════ PRACTICE ═══════════ */}
            {step === "practice" && (
              <div className="stage-view animate-fade-in">
                <div className="stage-kicker"><Mic size={13} /> 05. Practice</div>
                <BlurText text={callStatus === "live" ? "Live Call..." : "Practice your pitch"} className="stage-title" />
                {user && userPlan === "free" && <MonetagAd zoneId="11212939" />}
                {callStatus === "live" ? (
                  <div className="space-y-3 text-center">
                    <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-mono font-semibold ${callTimeLeft <= 60 ? "bg-[var(--rose-bg)] border border-[rgba(232,67,147,0.2)] text-[var(--rose)] animate-pulse" : callTimeLeft <= 120 ? "bg-[rgba(253,203,110,0.15)] border border-[rgba(253,203,110,0.3)] text-[#d4a017]" : "bg-[var(--surface-active)] border border-[var(--border)] text-[var(--ink-secondary)]"}`}>
                      <span className={`w-2 h-2 rounded-full ${callTimeLeft <= 60 ? "bg-[var(--rose)]" : "bg-[var(--green)]"} animate-pulse`} />
                      {String(Math.floor(callTimeLeft / 60)).padStart(2, "0")}:{String(callTimeLeft % 60).padStart(2, "0")}
                    </div>
                    <p className="text-xs text-[var(--ink-secondary)]">AI is roleplaying as <span className="text-[var(--ink)] font-semibold">{selectedLead?.name?.split(" ")[0]}</span>.</p>
                    {callTimeLeft <= 60 && <p className="text-[10px] text-[var(--rose)] font-semibold">Less than 1 minute left — close the deal!</p>}
                    <button className="btn-primary w-full bg-[var(--rose)] hover:bg-[#d63384] text-white flex items-center justify-center gap-2" onClick={stopCall}><Square size={14} /> Hang Up</button>
                  </div>
                ) : (
                  <div className="text-center">
                    {!selectedLead ? <div className="text-xs text-zinc-500 py-8">Complete previous steps first.</div> : (
                      <>
                        <div className="w-14 h-14 rounded-full bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center mx-auto mb-3"><Phone size={22} className="text-emerald-400" /></div>
                        <h4 className="text-sm font-bold text-white mb-1">Call {selectedLead.name}</h4>
                        <p className="text-[11px] text-zinc-500 mb-4 max-w-[240px] mx-auto">AI pretends to be {selectedLead.name.split(" ")[0]} — skeptical, busy, needs convincing.</p>
                        <button className="btn-primary w-full py-2.5 text-xs flex items-center justify-center gap-2" onClick={startCall} disabled={callStatus === "connecting"}>
                          {callStatus === "connecting" ? <Loader2 className="spin" size={14} /> : <Phone size={14} />}
                          {callStatus === "connecting" ? "Ringing..." : `Call ${selectedLead.name.split(" ")[0]}`}
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* ═══════════ EDIT ═══════════ */}
            {step === "edit" && (
              <div className="animate-fade-in flex flex-col h-full">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <div className="stage-kicker mb-0"><Wand2 size={13} /> Edit Site</div>
                    <p className="text-[11px] text-zinc-500 mt-1">{editingSite?.name || "—"}</p>
                  </div>
                  <button className="btn-secondary text-[11px] py-1.5 px-3" onClick={() => goTo("dashboard")}><ChevronLeft size={11} /> Dashboard</button>
                </div>

                {/* Chat messages */}
                <div className="flex-1 overflow-y-auto space-y-3 mb-3 pr-1" style={{ maxHeight: "calc(100vh - 340px)" }}>
                  {editMessages.length === 0 && (
                    <div className="text-center py-8">
                      <div className="w-12 h-12 rounded-2xl bg-[var(--accent-bg)] border border-[var(--accent-border)] flex items-center justify-center mx-auto mb-3"><Wand2 size={20} className="text-[var(--accent)]" /></div>
                      <p className="text-xs font-semibold text-[var(--ink)] mb-1">Ask AI to edit your site</p>
                      <p className="text-[10px] text-[var(--ink-muted)] max-w-[220px] mx-auto">Describe what you want changed. AI reads the full code and returns the updated version.</p>
                      <div className="flex flex-wrap gap-1.5 justify-center mt-3">
                        {["Change header color to blue", "Add a testimonials section", "Make the font bigger"].map(suggestion => (
                          <button key={suggestion} className="text-[10px] px-2.5 py-1 rounded-full bg-[var(--surface)] border border-[var(--border)] text-[var(--ink-secondary)] hover:border-[var(--accent-border)] hover:text-[var(--accent)] transition-colors" onClick={() => setEditInput(suggestion)}>{suggestion}</button>
                        ))}
                      </div>
                    </div>
                  )}
                  {editMessages.map((msg, i) => (
                    <div key={i} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                      <div className={`max-w-[85%] px-3 py-2 rounded-xl text-[11px] leading-relaxed ${msg.role === "user" ? "bg-[var(--accent)] text-white" : "bg-[var(--surface)] border border-[var(--border)] text-[var(--ink-secondary)]"}`}>
                        {msg.text}
                      </div>
                    </div>
                  ))}
                  {editLoading && (
                    <div className="flex justify-start">
                      <div className="px-3 py-2 rounded-xl bg-[var(--surface)] border border-[var(--border)] text-[11px] text-[var(--ink-muted)] flex items-center gap-2">
                        <Loader2 className="spin" size={12} /> AI is editing...
                      </div>
                    </div>
                  )}
                  <div ref={editChatEndRef} />
                </div>

                {/* Edit input */}
                <div className="flex gap-2">
                  <input
                    className="flex-1 bg-[var(--surface)] border border-[var(--border)] rounded-xl px-3 py-2 text-xs text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:border-[var(--accent-border)]"
                    value={editInput}
                    onChange={e => setEditInput(e.target.value)}
                    onKeyDown={e => e.key === "Enter" && !e.shiftKey && sendEditMessage()}
                    placeholder="Describe what to change..."
                    disabled={editLoading}
                  />
                  <button
                    className="btn-primary px-4 py-2 text-xs"
                    onClick={sendEditMessage}
                    disabled={!editInput.trim() || editLoading}
                  >
                    <Send size={13} />
                  </button>
                </div>
                <div className="text-[9px] text-[var(--ink-muted)] text-center mt-2">
                  {limits.editsPerSite >= 999999 ? "Unlimited edits" : `${limits.editsPerSite} edits per site`} · {limits.editsPerSite <= 0 ? "Upgrade to edit" : `Model: ${limits.editModel}`}
                </div>
              </div>
            )}
          </div>

          {/* Right Panel */}
          {(step !== "search" && step !== "leads" && step !== "dashboard" && step !== "plans" && step !== "edit") && (
            <div className="panel-right">
              {step === "prompt" && (
                <div className="h-full flex items-center justify-center rounded-xl overflow-hidden">
                  <div className="flex flex-col items-center gap-3">
                    <div className="w-14 h-14 rounded-2xl bg-[var(--accent-bg)] border border-[var(--accent-border)] flex items-center justify-center"><Wand2 size={22} className="text-[var(--accent)]" /></div>
                    <div className="text-center"><p className="text-xs font-semibold text-[var(--ink)] mb-1">Design Brief Ready</p><p className="text-[10px] text-[var(--ink-muted)]">Review the prompt on the left, then click Build.</p></div>
                  </div>
                </div>
              )}
              {step === "code" && (
                <div className="h-full bg-[var(--surface)] border border-[var(--border)] rounded-xl flex flex-col items-center justify-center relative overflow-hidden">
                  <div className="relative z-10 flex flex-col items-center text-center">
                    <div className={`w-12 h-12 rounded-xl flex items-center justify-center mb-2 transition-all duration-300 ${codeStatus === "coding" ? "bg-[var(--accent-bg)] border border-[var(--accent-border)]" : codeStatus === "error" ? "bg-[var(--rose-bg)] border border-[rgba(244,63,94,0.2)]" : "bg-[var(--green-bg)] border border-[var(--green-border)]"}`}>
                      {codeStatus === "coding" ? <Code2 size={20} className="text-[var(--accent)] animate-pulse" /> : codeStatus === "error" ? <AlertTriangle size={20} className="text-[var(--rose)]" /> : <Check size={20} className="text-[var(--green)]" />}
                    </div>
                    <div className="flex items-center gap-2 mb-1 mt-3">
                      <span className="text-sm font-semibold text-[var(--ink)] font-mono">index.html</span>
                      <span className={`px-2 py-0.5 rounded-full text-[9px] font-semibold uppercase tracking-wider ${codeStatus === "coding" ? "bg-[var(--accent-bg)] text-[var(--accent)] border border-[var(--accent-border)]" : codeStatus === "error" ? "bg-[var(--rose-bg)] text-[var(--rose)] border border-[rgba(244,63,94,0.2)]" : "bg-[var(--green-bg)] text-[var(--green)] border border-[var(--green-border)]"}`}>
                        {codeStatus === "coding" ? "Writing..." : codeStatus === "error" ? "Failed" : "Done"}
                      </span>
                    </div>
                    <div className="text-3xl font-bold text-[var(--ink)] font-mono mb-0.5 tabular-nums">{generatedCode ? generatedCode.split("\n").length : 0}</div>
                    <p className="text-[10px] text-[var(--ink-muted)] mb-5">lines generated</p>
                    {codeStatus === "done" && generatedCode && <button className="btn-primary" onClick={() => setShowPreview(true)}><Globe2 size={14} /> Full Screen Preview</button>}
                    {codeStatus === "coding" && <p className="text-[11px] text-zinc-500">Gemini is writing your site...</p>}
                  </div>
                </div>
              )}
              {showPreview && (
                <div className="preview-overlay">
                  <div className="preview-bar">
                    <span>index.html — Preview</span>
                    <button className="flex items-center gap-1.5 text-xs text-[var(--ink-muted)] hover:text-[var(--ink)] bg-[var(--surface-active)] border border-[var(--border)] px-3 py-1.5 rounded-lg transition-colors" onClick={() => setShowPreview(false)}><ChevronLeft size={12} /> Exit Preview</button>
                  </div>
                  <iframe srcDoc={generatedCode} className="flex-1 border-0 bg-white" sandbox="allow-scripts" title="Site Preview" />
                </div>
              )}
              {step === "publish" && (
                <div className="h-full bg-black/35 border border-white/5 rounded-xl p-5 flex flex-col justify-center items-center text-center overflow-hidden">
                  <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-emerald-400 to-teal-500 flex items-center justify-center mx-auto mb-4 shadow-lg shadow-emerald-500/20"><Globe2 size={22} className="text-black" /></div>
                  <h3 className="text-white text-sm font-extrabold mb-1">Site is Live</h3>
                  <p className="text-[11px] text-zinc-400 max-w-[220px] mb-5 leading-relaxed">Your concept site is hosted and ready to share.</p>
                  {selectedLead && <div className="bg-white border border-[var(--border)] rounded-lg p-3 w-full max-w-[200px]"><div className="text-[10px] text-[var(--ink-muted)]">For</div><div className="text-xs font-semibold text-[var(--ink)] mt-0.5 truncate">{selectedLead.name}</div><div className="text-[9px] text-[var(--ink-muted)] mt-0.5">{selectedLead.phone}</div></div>}
                </div>
              )}
              {step === "practice" && (
                <div className="h-full relative flex flex-col justify-center">
                  {callStatus === "error" && callError ? (
                    <div className="flex flex-col items-center justify-center text-center p-5 animate-fade-in">
                      <div className="w-16 h-16 rounded-full bg-[var(--rose-bg)] border border-[rgba(232,67,147,0.2)] flex items-center justify-center mx-auto mb-3"><AlertTriangle size={24} className="text-[var(--rose)]" /></div>
                      <h3 className="text-sm font-semibold text-[var(--ink)] mb-1">Call Failed</h3>
                      <p className="text-[11px] text-[var(--ink-muted)] max-w-[260px] leading-relaxed mb-3">{callError}</p>
                      <button className="btn-secondary text-[11px] py-2 px-4" onClick={() => { setCallError(""); setCallStatus("idle"); }}>Try Again</button>
                    </div>
                  ) : callStatus === "live" ? (
                    <div className="calling-visualizer animate-fade-in"><div className="wave-ring" /><div className="wave-ring" /><div className="wave-ring" /><div className="live-calling-avatar"><Mic size={18} className="text-[var(--accent)] animate-pulse" /></div></div>
                  ) : (
                    <div className="flex flex-col items-center justify-center text-center p-5 animate-fade-in">
                      <div className="w-14 h-14 rounded-2xl bg-[var(--accent-bg)] border border-[var(--accent-border)] flex items-center justify-center mb-3"><Phone size={22} className="text-[var(--accent)]" /></div>
                      <h3 className="text-sm font-semibold text-[var(--ink)] mb-1">EasyCall</h3>
                      <p className="text-[11px] text-[var(--ink-muted)] max-w-[240px] leading-relaxed">AI roleplays as the business owner. Speak naturally.</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </main>

      {/* ═══════════ LOGIN MODAL ═══════════ */}
      {showLoginModal && (
        <div className="modal-overlay" onClick={() => setShowLoginModal(false)}>
          <div className="login-card animate-fade-in" onClick={e => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setShowLoginModal(false)}><X size={16} /></button>

            {/* Brand header */}
            <div className="login-header">
              <div className="login-logo">
                <span className="text-lg font-extrabold tracking-tight text-white">ae</span>
              </div>
              <h2 className="login-title">Welcome to AllEasy.ai</h2>
              <p className="login-subtitle">Sign in to save sites, track leads, and close deals.</p>
            </div>

            {/* Google sign-in button */}
            <button className="login-google-btn" onClick={handleGoogleLogin} disabled={googleSigningIn}>
              {googleSigningIn ? (
                <div className="w-5 h-5 border-2 border-gray-300 border-t-gray-600 rounded-full" style={{ animation: "spin360 0.6s linear infinite" }} />
              ) : (
                <svg width="20" height="20" viewBox="0 0 24 24"><path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4"/><path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/><path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/><path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/></svg>
              )}
              <span>{googleSigningIn ? "Signing in..." : "Continue with Google"}</span>
            </button>

            {/* Divider */}
            <div className="login-divider">
              <span>or</span>
            </div>

            {/* Features list */}
            <div className="login-features">
              <div className="login-feature">
                <div className="w-5 h-5 rounded-md bg-emerald-50 flex items-center justify-center flex-shrink-0">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#10b981" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                </div>
                <span>Find local business leads instantly</span>
              </div>
              <div className="login-feature">
                <div className="w-5 h-5 rounded-md bg-blue-50 flex items-center justify-center flex-shrink-0">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#3b82f6" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                </div>
                <span>AI builds websites in seconds</span>
              </div>
              <div className="login-feature">
                <div className="w-5 h-5 rounded-md bg-violet-50 flex items-center justify-center flex-shrink-0">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#8b5cf6" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                </div>
                <span>Practice cold calls with AI</span>
              </div>
            </div>

            {/* Footer */}
            <p className="login-footer">Free plan included. No credit card needed.</p>
          </div>
        </div>
      )}

      {/* Plans are now a full page step */}

      {/* ═══════════ PLANS COMING SOON MODAL ═══════════ */}
      {plansComingSoon && (
        <div className="modal-overlay" onClick={() => setPlansComingSoon(false)}>
          <div className="login-card animate-fade-in" onClick={e => e.stopPropagation()} style={{ maxWidth: "420px" }}>
            <button className="modal-close" onClick={() => setPlansComingSoon(false)}><X size={16} /></button>
            <div className="login-header">
              <div className="login-logo" style={{ background: "linear-gradient(135deg, #f59e0b, #f97316)" }}>
                <span className="text-lg font-extrabold tracking-tight text-white">🚀</span>
              </div>
              <h2 className="login-title">Plans Coming Soon!</h2>
              <p className="login-title" style={{ fontSize: "13px", fontWeight: 500, color: "var(--ink-secondary)", marginTop: "4px" }}>
                We're making sure AllEasy.ai is perfect for you.<br />
                <strong style={{ color: "var(--accent)" }}>Use the Free plan for now</strong> — no credit card needed!
              </p>
            </div>
            <div className="login-features">
              <div className="login-feature">
                <div className="w-5 h-5 rounded-md bg-emerald-50 flex items-center justify-center flex-shrink-0">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#10b981" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                </div>
                <span>3 leads per month — start finding customers</span>
              </div>
              <div className="login-feature">
                <div className="w-5 h-5 rounded-md bg-blue-50 flex items-center justify-center flex-shrink-0">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#3b82f6" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                </div>
                <span>1 AI website — build & publish for free</span>
              </div>
              <div className="login-feature">
                <div className="w-5 h-5 rounded-md bg-violet-50 flex items-center justify-center flex-shrink-0">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#8b5cf6" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                </div>
                <span>3 min call practice daily — refine your pitch</span>
              </div>
            </div>
            <button className="btn-primary w-full mt-4" onClick={() => { setPlansComingSoon(false); }}>
              Got it — Let's Go!
            </button>
          </div>
        </div>
      )}

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}

// ── USAGE BAR COMPONENT ──
function UsageBar({ label, used, limit, icon, color, resetText }: { label: string; used: number; limit: number; icon: React.ReactNode; color: string; resetText: string }) {
  const isUnlimited = limit >= 999999;
  const pct = isUnlimited ? 0 : Math.min(100, Math.round((used / limit) * 100));
  const isHigh = pct >= 80;
  return (
    <div className="usage-bar-card">
      <div className="flex items-center justify-between mb-1.5">
        <div className="flex items-center gap-2">
          <span style={{ color }} className="flex-shrink-0">{icon}</span>
          <span className="text-xs font-semibold text-[var(--ink)]">{label}</span>
        </div>
        <span className="text-[10px] font-mono text-[var(--ink-muted)]">{isUnlimited ? "Unlimited" : `${used} / ${limit}`}</span>
      </div>
      <div className="usage-bar-track">
        <div className="usage-bar-fill" style={{ width: isUnlimited ? "0%" : `${pct}%`, background: isHigh ? "var(--rose)" : color }} />
      </div>
      <div className="text-[9px] text-[var(--ink-muted)] mt-1">{isUnlimited ? resetText : `${limit - used} remaining · ${resetText}`}</div>
    </div>
  );
}

function copySiteLink(site: SavedSite) {
  const url = site.url.startsWith("http") ? site.url : `${window.location.origin}${site.url}`;
  navigator.clipboard.writeText(url);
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
1. CHARACTER: You ARE the business owner. Never break character.
2. LANGUAGE: Speak ONLY in English. Switch only if caller asks.
3. PERSONALITY: Busy, slightly skeptical, not rude. Answer naturally: "Hello, who is this?"
4. BEHAVIOR:
   - Be skeptical: "Who are you?", "What do you mean free?", "What's the catch?"
   - If handled well, warm up gradually.
   - Keep replies SHORT — 1-2 sentences max.
5. DO NOT mention the website until the caller brings it up.
6. TIME LIMIT: 5-minute max. By 4-minute mark, move to conclusion.
7. NEVER: Reveal you are AI, break character, or give long speeches.`;
}

function floatToPcm16(input: Float32Array) {
  const output = new Int16Array(input.length);
  for (let i = 0; i < input.length; i++) {
    const sample = Math.max(-1, Math.min(1, input[i]));
    output[i] = sample < 0 ? sample * 0x8000 : sample * 0x7fff;
  }
  return output;
}

function arrayBufferToBase64(buffer: ArrayBuffer) {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

export default App;
