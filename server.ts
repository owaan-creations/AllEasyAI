import express from "express";
import { createServer } from "http";
import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";
import { WebSocketServer, WebSocket } from "ws";
import { GoogleGenAI, LiveServerMessage, Modality } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT || 3000);
const promptModel = process.env.GEMINI_PROMPT_MODEL || "gemini-3-flash-preview";
const codeModel = process.env.GEMINI_CODE_MODEL || "gemini-3.5-flash";

app.use(express.json({ limit: "4mb" }));
app.use("/sites", express.static(path.join(process.cwd(), "public", "sites")));

const server = createServer(app);
const wss = new WebSocketServer({ server });

const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) console.warn("⚠️ GEMINI_API_KEY is not defined!");

let ai: GoogleGenAI | null = null;
try {
  if (apiKey) {
    ai = new GoogleGenAI({ apiKey, httpOptions: { headers: { "User-Agent": "alleasy-ai" } } });
    console.log("✅ GoogleGenAI SDK initialized.");
  }
} catch (e) { console.error("❌ Failed to initialize GoogleGenAI:", e); }

// Firebase Admin (lazy init, optional)
let adminModule: any = null;
async function getVerify() {
  if (!adminModule) adminModule = await import("./lib/firebase-admin");
  return adminModule.verifyIdToken;
}

// ── AUTH MIDDLEWARE ──
async function requireAuth(req: any, res: any, next: any) {
  const token = req.headers.authorization?.replace("Bearer ", "");
  if (!token) return res.status(401).json({ error: "auth_required", message: "Please sign in to continue." });
  try {
    const verify = await getVerify();
    const decoded = await verify(token);
    if (!decoded) return res.status(401).json({ error: "auth_invalid", message: "Invalid session. Please sign in again." });
    req.userId = decoded.uid;
    req.userEmail = decoded.email || "";
    next();
  } catch {
    res.status(401).json({ error: "auth_invalid", message: "Invalid session. Please sign in again." });
  }
}

// ── PLAN LIMITS ──
const PLANS: Record<string, any> = {
  free: { leadsPerMonth: 5, sitesPerMonth: 2, sitesLive: 1, callMinutesPerDay: 5, editsPerSite: 0 },
  easyCents: { leadsPerMonth: 399, sitesPerMonth: 50, sitesLive: 11, callMinutesPerDay: 40, editsPerSite: 3 },
  easyDollar: { leadsPerMonth: 1000, sitesPerMonth: 100, sitesLive: 25, callMinutesPerDay: 90, editsPerSite: 10 },
  easyGrand: { leadsPerMonth: 999999, sitesPerMonth: 999999, sitesLive: 999999, callMinutesPerDay: 999999, editsPerSite: 999999 },
};

function getPlanLimits(plan: string) { return PLANS[plan] || PLANS.free; }

// ── USAGE HELPERS ──
function getMonthKey() { return new Date().toISOString().slice(0, 7); }
function getDayKey() { return new Date().toISOString().slice(0, 10); }

// ── HEALTH ──
app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", hasApiKey: !!process.env.GEMINI_API_KEY, environment: process.env.NODE_ENV || "development" });
});

// ── AUTH ENDPOINTS ──
app.post("/api/auth/sync", requireAuth, async (req: any, res) => {
  try {
    const db = (await import("./lib/firebase-admin")).getFirebaseAdmin()?.database();
    if (!db) return res.json({ ok: true, message: "Firebase not configured, using local mode" });

    const userRef = db.ref(`allEasy/users/${req.userId}`);
    const snap = await userRef.child("profile").once("value");
    if (!snap.exists()) {
      await userRef.child("profile").set({
        name: req.body.name || req.userEmail.split("@")[0],
        email: req.userEmail,
        plan: "free",
        createdAt: Date.now(),
      });
    }
    const profile = (await userRef.child("profile").once("value")).val();
    const usage = (await userRef.child("usage").once("value")).val();
    const sitesSnap = await userRef.child("sites").once("value");
    const sites = sitesSnap.val() || {};

    res.json({ profile, usage: usage || {}, sites: Object.entries(sites).map(([id, s]: any) => ({ id, ...s })) });
  } catch (err: any) {
    console.error("Auth sync error:", err);
    res.status(500).json({ error: "sync_failed", message: "Failed to sync your data." });
  }
});

// ── USAGE CHECK ──
app.post("/api/usage/check", requireAuth, async (req: any, res) => {
  try {
    const { type } = req.body;
    const db = (await import("./lib/firebase-admin")).getFirebaseAdmin()?.database();
    if (!db) return res.json({ allowed: true });

    const userRef = db.ref(`allEasy/users/${req.userId}`);
    const profile = (await userRef.child("profile").once("value")).val() || {};
    const usage = (await userRef.child("usage").once("value")).val() || {};
    const limits = getPlanLimits(profile.plan || "free");
    const sites = (await userRef.child("sites").once("value")).val() || {};

    if (type === "leads") {
      const monthKey = getMonthKey();
      const used = usage.leadsResetAt === monthKey ? (usage.leadsSearched || 0) : 0;
      res.json({ allowed: used < limits.leadsPerMonth, used, limit: limits.leadsPerMonth, remaining: limits.leadsPerMonth - used });
    } else if (type === "sites") {
      const monthKey = getMonthKey();
      const used = usage.sitesResetAt === monthKey ? (usage.sitesCreated || 0) : 0;
      res.json({ allowed: used < limits.sitesPerMonth, used, limit: limits.sitesPerMonth, remaining: limits.sitesPerMonth - used });
    } else if (type === "live") {
      const liveCount = Object.keys(sites).length;
      res.json({ allowed: liveCount < limits.sitesLive, used: liveCount, limit: limits.sitesLive, remaining: limits.sitesLive - liveCount });
    } else if (type === "calls") {
      const dayKey = getDayKey();
      const used = usage.callsResetAt === dayKey ? (usage.callMinutesToday || 0) : 0;
      res.json({ allowed: used < limits.callMinutesPerDay, used, limit: limits.callMinutesPerDay, remaining: limits.callMinutesPerDay - used });
    } else {
      res.json({ allowed: true });
    }
  } catch (err: any) {
    res.status(500).json({ error: "check_failed", message: "Could not verify your limits." });
  }
});

// ── USAGE INCREMENT ──
app.post("/api/usage/increment", requireAuth, async (req: any, res) => {
  try {
    const { type } = req.body;
    const db = (await import("./lib/firebase-admin")).getFirebaseAdmin()?.database();
    if (!db) return res.json({ ok: true });

    const userRef = db.ref(`allEasy/users/${req.userId}`);
    const updates: any = {};

    if (type === "leads") {
      const usage = (await userRef.child("usage").once("value")).val() || {};
      const monthKey = getMonthKey();
      if (usage.leadsResetAt !== monthKey) { updates["usage/leadsSearched"] = 1; updates["usage/leadsResetAt"] = monthKey; }
      else updates["usage/leadsSearched"] = (usage.leadsSearched || 0) + 1;
    } else if (type === "sites") {
      const usage = (await userRef.child("usage").once("value")).val() || {};
      const monthKey = getMonthKey();
      if (usage.sitesResetAt !== monthKey) { updates["usage/sitesCreated"] = 1; updates["usage/sitesResetAt"] = monthKey; }
      else updates["usage/sitesCreated"] = (usage.sitesCreated || 0) + 1;
    } else if (type === "calls") {
      const usage = (await userRef.child("usage").once("value")).val() || {};
      const dayKey = getDayKey();
      const mins = Number(req.body.minutes || 1);
      if (usage.callsResetAt !== dayKey) { updates["usage/callMinutesToday"] = mins; updates["usage/callsResetAt"] = dayKey; }
      else updates["usage/callMinutesToday"] = (usage.callMinutesToday || 0) + mins;
    }

    await userRef.update(updates);
    res.json({ ok: true });
  } catch (err: any) {
    res.status(500).json({ error: "increment_failed", message: "Could not update usage." });
  }
});

// ── SITES CRUD ──
app.get("/api/sites", requireAuth, async (req: any, res) => {
  try {
    const db = (await import("./lib/firebase-admin")).getFirebaseAdmin()?.database();
    if (!db) return res.json({ sites: [] });
    const snap = await db.ref(`allEasy/users/${req.userId}/sites`).once("value");
    const data = snap.val() || {};
    res.json({ sites: Object.entries(data).map(([id, s]: any) => ({ id, ...s })) });
  } catch { res.json({ sites: [] }); }
});

app.delete("/api/sites/:id", requireAuth, async (req: any, res) => {
  try {
    const db = (await import("./lib/firebase-admin")).getFirebaseAdmin()?.database();
    if (!db) return res.json({ ok: true });
    const { id } = req.params;
    const snap = await db.ref(`allEasy/users/${req.userId}/sites/${id}`).once("value");
    const site = snap.val();
    if (site?.slug) {
      const siteDir = path.join(process.cwd(), "public", "sites", site.slug);
      await fs.rm(siteDir, { recursive: true, force: true }).catch(() => {});
    }
    await db.ref(`allEasy/users/${req.userId}/sites/${id}`).remove();
    res.json({ ok: true });
  } catch { res.status(500).json({ error: "delete_failed", message: "Could not delete site." }); }
});

// ── SLUG HELPER ──
function slugify(value: string) {
  return String(value || "client-site").toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 54) || "client-site";
}

function extractHtml(raw: string): string {
  let cleaned = raw.replace(/```html\s*/gi, "").replace(/```\s*/g, "");
  const doctypeIdx = cleaned.search(/<!doctype|<!DOCTYPE/i);
  const htmlOpenIdx = cleaned.search(/<html/i);
  const htmlCloseIdx = cleaned.lastIndexOf("</html>");
  const startIdx = doctypeIdx >= 0 ? doctypeIdx : htmlOpenIdx;
  if (startIdx >= 0 && htmlCloseIdx > startIdx) return cleaned.slice(startIdx, htmlCloseIdx + 7).trim();
  if (htmlOpenIdx >= 0 && htmlCloseIdx > htmlOpenIdx) return cleaned.slice(htmlOpenIdx, htmlCloseIdx + 7).trim();
  return cleaned.trim();
}

function localPrompt(lead: any) {
  const extra = lead.extraInfo ? `\nExtra context: ${lead.extraInfo}\n` : '';
  return `Create a premium 2026 single-file landing page for ${lead.name}, a ${lead.category} in ${lead.location}. Return only complete index.html code. Use inline CSS and minimal vanilla JS only. Make it elegant, fast, mobile-first, and conversion-focused. Include a strong first viewport, service sections, social proof, location/contact details, WhatsApp CTA using ${lead.phone}, and tasteful image placeholders that fit a real ${String(lead.category).toLowerCase()} business.${extra}Avoid markdown and explanations.`;
}

function localHtml(lead: any) {
  const safeName = String(lead?.name || "Local Business");
  const phone = String(lead?.phone || "").replace(/[^\d]/g, "");
  const category = String(lead?.category || "local business");
  const location = String(lead?.location || "your area");
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeName}</title>
  <style>
    *{box-sizing:border-box}body{margin:0;font-family:Inter,ui-sans-serif,system-ui;background:#0f1115;color:#fff}main{overflow:hidden}.hero{min-height:92vh;display:grid;align-items:center;padding:7vw;background:radial-gradient(circle at 18% 20%,#ffd7e840,transparent 28%),radial-gradient(circle at 78% 18%,#9be7ff33,transparent 24%),#0f1115}.eyebrow{color:#ffd7e8;text-transform:uppercase;font-size:12px;letter-spacing:.16em}h1{max-width:950px;margin:12px 0;font-size:clamp(52px,11vw,132px);line-height:.88;letter-spacing:-.04em}.copy{max-width:660px;color:#d6dbe5;font-size:20px;line-height:1.6}.cta{display:inline-flex;margin-top:24px;padding:15px 22px;border-radius:999px;background:#ffd7e8;color:#120b12;text-decoration:none;font-weight:800}.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:1px;background:#2a2f3a}.card{min-height:260px;padding:34px;background:#151923}.card h2{margin:0 0 12px;font-size:28px}.card p{color:#aeb8c8;line-height:1.65}.footer{padding:34px 7vw;color:#aeb8c8;background:#0b0d10}@media(max-width:760px){.grid{grid-template-columns:1fr}.hero{padding:32px}h1{font-size:56px}.copy{font-size:17px}}
  </style>
</head>
<body>
  <main>
    <section class="hero">
      <div>
        <div class="eyebrow">${category} - ${location}</div>
        <h1>${safeName}</h1>
        <p class="copy">A polished new web presence for bookings, location searches, and customers who want to message before they visit.</p>
        <a class="cta" href="https://wa.me/${phone}">Book on WhatsApp</a>
      </div>
    </section>
    <section class="grid">
      <article class="card"><h2>Services</h2><p>Clear packages, quick contact, and a first impression that feels current on mobile.</p></article>
      <article class="card"><h2>Trust</h2><p>Reviews, location details, and social proof placed where customers naturally decide.</p></article>
      <article class="card"><h2>Visit</h2><p>${lead?.address || location}<br/>Call or WhatsApp: ${lead?.phone || ""}</p></article>
    </section>
  </main>
  <footer class="footer">Website concept prepared for ${safeName}.</footer>
</body>
</html>`;
}

// ── LEADS ──
app.post("/api/leads", async (req: any, res) => {
  const { businessName = "Salon", location = "Pakistan" } = req.body || {};
  const locationMap: Record<string, { ll: string; gl: string }> = {
    "karachi": { ll: "@24.8607,67.0011,12z", gl: "pk" }, "lahore": { ll: "@31.5204,74.3587,12z", gl: "pk" },
    "islamabad": { ll: "@33.6844,73.0479,12z", gl: "pk" }, "rawalpindi": { ll: "@33.5651,73.0169,12z", gl: "pk" },
    "faisalabad": { ll: "@31.4504,73.1350,12z", gl: "pk" }, "multan": { ll: "@30.1575,71.5249,12z", gl: "pk" },
    "peshawar": { ll: "@34.0151,71.5249,12z", gl: "pk" }, "quetta": { ll: "@30.1798,66.9750,12z", gl: "pk" },
    "sialkot": { ll: "@32.4945,74.5229,12z", gl: "pk" }, "gujranwala": { ll: "@32.1877,74.1945,12z", gl: "pk" },
    "new york": { ll: "@40.7128,-74.0060,12z", gl: "us" }, "los angeles": { ll: "@34.0522,-118.2437,12z", gl: "us" },
    "chicago": { ll: "@41.8781,-87.6298,12z", gl: "us" }, "houston": { ll: "@29.7604,-95.3698,12z", gl: "us" },
    "london": { ll: "@51.5074,-0.1278,12z", gl: "uk" }, "dubai": { ll: "@25.2048,55.2708,12z", gl: "ae" },
    "default": { ll: "@30.3753,69.3451,6z", gl: "pk" },
  };
  const locKey = location.trim().toLowerCase();
  const locData = locationMap[locKey] || locationMap["default"];
  const searchQuery = `${businessName} in ${location}`;

  try {
    console.log(`\n🔍 Search: "${searchQuery}" | Coords: ${locData.ll}`);
    const response = await fetch("https://cloud.gmapsextractor.com/api/v2/search", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Authorization": "Bearer 0TVhWSTodWAMZSanqPTzsmqqPrDBChzMuLPF3h1J9FHQZrJ7" },
      body: JSON.stringify({ q: searchQuery, page: 1, ll: locData.ll, hl: "en", gl: locData.gl, extra: true }),
    });
    const rawBody = await response.text();
    if (!response.ok) throw new Error(`Maps API returned ${response.status}: ${rawBody.slice(0, 200)}`);
    let data: any;
    try { data = JSON.parse(rawBody); } catch { throw new Error("Invalid JSON from Maps API"); }
    const results = data.local_results || data.results || data.data || data.items || data.places || [];
    const leads: any[] = [];
    const seen = new Set<string>();
    for (const item of results) {
      if (leads.length >= 10) break;
      const name = item.Name || item.name || item.title || "";
      const phone = (item.Phone || item.phone || item.Telephone || item.telephone || item.primary_phone || item.Primaryphone || "").toString().trim();
      const address = item.Fulladdress || item.fulladdress || item.address || item.vicinity || "";
      const category = (Array.isArray(item.Categories) ? item.Categories[0] : item.Categories) || item.category || item.type || businessName;
      const rating = parseFloat(item["Average Rating"] || item.Rating || item.rating || item.stars || "0") || 0;
      const reviews = parseInt(item["Review Count"] || item.Reviews || item.reviews || item.review_count || "0", 10) || 0;
      const website = item.Website || item.website || item.url || "";
      const priceRange = item.Price || item.PriceRange || item.price_range || item.priceLevel || "";
      const mapsUrl = item["Google Maps URL"] || item.google_maps_url || "";
      const emails = item.emails || [];
      const about = item.About || "";
      if (!phone) continue;
      const cleanPhone = phone.replace(/[^\d+]/g, "");
      if (seen.has(cleanPhone)) continue;
      seen.add(cleanPhone);
      leads.push({
        id: `lead-${leads.length}-${Date.now()}`, name, phone: cleanPhone, location, address: address || location,
        category: typeof category === "string" ? category : businessName, rating, reviews,
        priceRange: typeof priceRange === "string" ? priceRange : "", website, mapsUrl, socials: [],
        notes: [about || "", emails.length > 0 ? `Emails: ${emails.join(", ")}` : ""].filter(Boolean),
        score: Math.floor(85 + Math.random() * 13),
      });
    }
    if (leads.length > 0) { leads.sort((a: any, b: any) => b.score - a.score); return res.json({ leads, source: "gmaps-extractor" }); }
    res.status(404).json({ error: "No leads found with phone numbers. Try a different niche or location.", leads: [] });
  } catch (err: any) {
    console.error("Lead error:", err.message);
    res.status(500).json({ error: err.message, leads: [] });
  }
});

// ── PROMPT ──
app.post("/api/prompt", async (req, res) => {
  const { lead } = req.body || {};
  if (!lead) return res.status(400).json({ error: "lead is required" });
  if (!ai) return res.json({ prompt: localPrompt(lead), source: "fallback" });
  try {
    const leadInfo = [`Business Name: ${lead.name || "N/A"}`, `Phone: ${lead.phone || "N/A"}`, `Category: ${lead.category || "N/A"}`, `Location: ${lead.location || "N/A"}`, lead.extraInfo ? `Extra: ${lead.extraInfo}` : null].filter(Boolean).join("\n");
    const response = await ai.models.generateContent({
      model: promptModel,
      contents: `You are an elite creative director writing a detailed website design brief. Return ONLY the design brief. No greetings, no preamble.\n\nBRIEF STRUCTURE:\n1. VISUAL IDENTITY: Colors (hex), typography, mood.\n2. HERO SECTION: Headline, subheadline, CTA, background, Unsplash/Picsum image URLs.\n3. CONTENT SECTIONS: 3+ sections with title, description, layout.\n4. IMAGES: 3-5 real Unsplash URLs.\n5. ANIMATIONS: CSS fade-in, hover transforms, button glow, text reveal.\n6. INTERACTIVE: WhatsApp float, smooth scroll, click-to-call.\n7. LAYOUT: Mobile-first, hero full-viewport, sticky nav, footer.\n8. WHATSAPP CTA using ${lead.phone}.\n\nBusiness: ${lead.name}\nCategory: ${lead.category}\nLocation: ${lead.location}\nPhone: ${lead.phone}\nAddress: ${lead.address || lead.location}\nRating: ${lead.rating || "N/A"} (${lead.reviews || 0} reviews)\n${lead.extraInfo ? `Extra: ${lead.extraInfo}` : ""}`,
    });
    res.json({ prompt: (response.text || localPrompt(lead)).trim(), source: "ai" });
  } catch (err: any) {
    console.warn("Prompt error:", err.message);
    res.json({ prompt: localPrompt(lead), source: "fallback" });
  }
});

// ── GENERATE ──
app.post("/api/generate", async (req, res) => {
  const { prompt, lead } = req.body || {};
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  const send = (payload: any) => res.write(`data: ${JSON.stringify(payload)}\n\n`);
  if (!ai) { send({ chunk: localHtml(lead) }); send({ done: true }); return res.end(); }
  try {
    const stream = await ai.models.generateContentStream({
      model: codeModel,
      config: {
        systemInstruction: `You are an elite frontend developer who creates stunning single-file landing pages.\n\nRULES:\n- Output ONLY complete HTML starting with <!DOCTYPE html> ending with </html>.\n- NO markdown, backticks, explanations, comments.\n- ALL CSS in <style>, ALL JS in <script>.\n- NO external resources. System fonts only.\n- Premium dark theme (#0a0a0f), vibrant accents.\n- Mobile-first responsive CSS Grid/Flexbox.\n- Rich CSS animations (fade-in-up, hover scale, button glow, text shimmer).\n- Hero: Full viewport, large bold headline, gradient text, WhatsApp CTA pulse.\n- 3+ content sections with card hover lift.\n- Floating WhatsApp button fixed bottom-right with pulse.\n- Every interactive element has hover/active states.`,
      },
      contents: `${prompt || localPrompt(lead)}\n\nClient data:\n${JSON.stringify(lead || {}, null, 2)}`,
    });
    let fullCode = "";
    for await (const chunk of stream as any) {
      const text = chunk.text || "";
      if (text) { fullCode += text; send({ chunk: text }); }
    }
    const cleanCode = extractHtml(fullCode);
    if (cleanCode && cleanCode !== fullCode) send({ chunk: "", reset: true, cleanCode });
    send({ done: true });
    res.end();
  } catch (err: any) {
    console.warn("Generate error:", err.message);
    const msg = String(err.message || "").toLowerCase();
    if (msg.includes("429") || msg.includes("resource_exhausted") || msg.includes("quota")) send({ error: "high_demand", message: "AI is experiencing high demand. Please try again in a few moments." });
    else if (msg.includes("503") || msg.includes("unavailable")) send({ error: "service_unavailable", message: "AI service is temporarily unavailable. Try again shortly." });
    else if (msg.includes("api key") || msg.includes("permission")) send({ error: "auth_error", message: "API configuration error. Please contact support." });
    else send({ error: "generation_failed", message: "Something went wrong. Please try again." });
    send({ done: true, fallback: true });
    res.end();
  }
});

// ── PUBLISH (user-based paths) ──
app.post("/api/publish", async (req: any, res) => {
  try {
    const { html, slug } = req.body || {};
    if (!html || typeof html !== "string") return res.status(400).json({ error: "html is required" });
    const safeSlug = slugify(slug);
    const siteDir = path.join(process.cwd(), "public", "sites", safeSlug);
    await fs.mkdir(siteDir, { recursive: true });
    await fs.writeFile(path.join(siteDir, "index.html"), html, "utf8");
    res.json({ url: `/sites/${safeSlug}/` });
  } catch (err: any) {
    console.error("Publish error:", err);
    res.status(500).json({ error: err.message || "Failed to publish" });
  }
});

// ── SUMMARIZE ──
app.post("/api/summarize", async (req, res) => {
  try {
    const { transcript, clientName, niche, offer } = req.body;
    if (!ai) return res.status(500).json({ error: "AI not configured." });
    if (!transcript?.trim()) return res.json({ summary: "No conversation occurred.", objections: "None.", nextSteps: [], outcome: "No Dialogue", rating: 0 });
    const response = await ai.models.generateContent({
      model: process.env.GEMINI_SUMMARIZE_MODEL || "gemini-3.0-flash",
      contents: `Analyze this cold call transcript. CLIENT: ${clientName || "Unknown"} (${niche || "Unknown"}). OFFER: ${offer || "Custom Website Package"}.\n\nTRANSCRIPT:\n${transcript}\n\nReturn JSON: {"summary":"...","objections":"...","nextSteps":["..."],"outcome":"Google Meet Booked|Follow up Required|Not Interested|No Answer","rating":85}`,
    });
    const text = (response.text || "{}").replace(/```json/gi, "").replace(/```/g, "").trim();
    let parsed;
    try { parsed = JSON.parse(text); } catch { const s = text.indexOf("{"); const e = text.lastIndexOf("}"); parsed = s >= 0 ? JSON.parse(text.slice(s, e + 1)) : {}; }
    res.json(parsed);
  } catch (err: any) { res.status(500).json({ error: err.message || "Failed to summarize" }); }
});

// ── WEBSOCKET (VOICE) ──
wss.on("connection", (clientWs: WebSocket) => {
  console.log("🔌 Voice socket connected.");
  let session: any = null;
  let isConnecting = false;
  clientWs.on("message", async (messageBuffer) => {
    try {
      const data = JSON.parse(messageBuffer.toString());
      if (data.type === "setup") {
        if (session || isConnecting) { clientWs.send(JSON.stringify({ type: "warning", message: "Session active." })); return; }
        if (!ai) { clientWs.send(JSON.stringify({ type: "error", error: "Voice service not configured." })); return; }
        isConnecting = true;
        const { systemInstruction, voiceName } = data.config || {};
        try {
          session = await ai.live.connect({
            model: "gemini-3.1-flash-live-preview",
            config: {
              responseModalities: [Modality.AUDIO],
              speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voiceName || "Puck" } } },
              systemInstruction: systemInstruction || "You are a helpful assistant.",
              outputAudioTranscription: {}, inputAudioTranscription: {},
            },
            callbacks: {
              onmessage: (message: LiveServerMessage) => {
                const audio = message.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
                if (audio) clientWs.send(JSON.stringify({ type: "audio", audio }));
                if (message.serverContent?.interrupted) clientWs.send(JSON.stringify({ type: "interrupted" }));
              },
            },
          });
          isConnecting = false;
          clientWs.send(JSON.stringify({ type: "ready" }));
        } catch (e: any) {
          isConnecting = false;
          clientWs.send(JSON.stringify({ type: "error", error: `Voice connection failed: ${e.message || e}` }));
        }
      }
      if (data.type === "audio" && session) session.sendRealtimeInput({ audio: { data: data.audio, mimeType: "audio/pcm;rate=16000" } });
      if (data.type === "text" && session) session.sendRealtimeInput({ text: data.text });
      if (data.type === "close" && session) { await session.close(); session = null; clientWs.send(JSON.stringify({ type: "closed" })); }
    } catch (err: any) { clientWs.send(JSON.stringify({ type: "error", error: err.message })); }
  });
  clientWs.on("close", async () => {
    if (session) { try { await session.close(); } catch {} session = null; }
  });
});

// ── VITE / STATIC ──
async function configureApp() {
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({ server: { middlewareMode: true }, appType: "spa" });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => res.sendFile(path.join(distPath, "index.html")));
  }
  server.listen(PORT, "0.0.0.0", () => console.log(`🌐 Server running at http://localhost:${PORT}`));
}

configureApp();
