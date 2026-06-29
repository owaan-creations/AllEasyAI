import express from "express";
import { createServer } from "http";
import fs from "fs/promises";
import { existsSync } from "fs";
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

app.use(express.json({ limit: "4mb" }));

// Security headers
app.use((_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "SAMEORIGIN");
  res.setHeader("X-XSS-Protection", "1; mode=block");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(self), geolocation=()");
  next();
});

// Serve all site folders (user-based paths)
app.use("/sites", express.static(path.join(process.cwd(), "public", "sites")));

const server = createServer(app);
const wss = new WebSocketServer({ server });

const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) console.warn("⚠️ GEMINI_API_KEY not defined!");

let ai: GoogleGenAI | null = null;
try {
  if (apiKey) {
    ai = new GoogleGenAI({ apiKey, httpOptions: { headers: { "User-Agent": "alleasy-ai" } } });
    console.log("✅ GoogleGenAI initialized.");
  }
} catch (e) { console.error("❌ GoogleGenAI failed:", e); }

// ═══════════════════════════════════════════
// FIREBASE ADMIN
// ═══════════════════════════════════════════
let db: any = null;
let auth: any = null;

try {
  const adminMod = await import("./lib/firebase-admin");
  const adminApp = adminMod.getFirebaseAdmin();
  if (adminApp) {
    const { getDatabase } = await import("firebase-admin/database");
    const { getAuth } = await import("firebase-admin/auth");
    db = getDatabase(adminApp);
    auth = getAuth(adminApp);
    console.log("✅ Firebase RTDB + Auth ready.");
  }
} catch {
  console.warn("⚠️ Firebase Admin not configured. Server-side auth disabled.");
}

// ═══════════════════════════════════════════
// AUTH MIDDLEWARE
// ═══════════════════════════════════════════
async function requireAuth(req: any, res: any, next: any) {
  const token = req.headers.authorization?.replace("Bearer ", "");
  if (token && auth) {
    try {
      const decoded = await auth.verifyIdToken(token);
      req.userId = decoded.uid;
      req.userEmail = decoded.email || "";
      return next();
    } catch (e: any) {
      console.warn("Token verify failed:", e.message);
    }
  }

  const userId = req.headers["x-user-id"];
  if (userId) {
    req.userId = userId;
    req.userEmail = req.headers["x-user-email"] || "";
    return next();
  }

  res.status(401).json({ error: "auth_required", message: "Please sign in." });
}

// ═══════════════════════════════════════════
// PLANS (server-side defaults — free tier only, ads supported)
// ═══════════════════════════════════════════
const DEFAULT_PLANS: Record<string, any> = {
  free: { leadsPerMonth: 999999, sitesPerMonth: 999999, sitesLive: 999999, callMinutesPerDay: 5, editsPerSite: 999999, maxLeadsPerSearch: 5, leadModel: "gemini-3-flash-preview", siteModel: "gemini-3.5-flash", editModel: "gemini-3.5-flash", promptModel: "gemini-3-flash-preview", voiceModel: "gemini-3-flash-live" },
};

let PLANS: Record<string, any> = { ...DEFAULT_PLANS };

// Load plan limits from Firebase config node
async function loadPlanConfig() {
  if (!db) return;
  try {
    const snap = await db.ref("allEasy/config/plans").once("value");
    const remote = snap.val();
    if (remote) {
      for (const [key, val] of Object.entries(remote)) {
        if (DEFAULT_PLANS[key]) {
          PLANS[key] = { ...DEFAULT_PLANS[key], ...(val as any) };
        }
      }
      console.log("✅ Plan config loaded from Firebase:", Object.keys(remote).join(", "));
    } else {
      // First run: seed Firebase with defaults
      await db.ref("allEasy/config/plans").set(DEFAULT_PLANS);
      console.log("✅ Default plan config seeded to Firebase.");
    }
  } catch (e: any) {
    console.warn("⚠️ Could not load plan config from Firebase:", e.message);
  }
}

// ═══════════════════════════════════════════
// HELPERS
// ═══════════════════════════════════════════
function getMonthKey() { return new Date().toISOString().slice(0, 7); }
function getDayKey() { return new Date().toISOString().slice(0, 10); }

// Fallback model chain: try primary → fallback → error
// Always start with best model, degrade gracefully
const FALLBACK_CHAIN: Record<string, string[]> = {
  "gemini-3.5-flash": ["gemini-3-flash-preview", "gemini-3.1-flash-lite"],
  "gemini-3-flash-preview": ["gemini-3.5-flash", "gemini-3.1-flash-lite"],
  "gemini-3.1-flash-lite": ["gemini-3-flash-preview", "gemini-3.5-flash"],
  "gemini-3-flash-live": ["gemini-3-flash-preview"],
};

async function generateWithFallback(opts: { model: string; userApiKey?: string; [k: string]: any }) {
  const chain = [opts.model, ...(FALLBACK_CHAIN[opts.model] || [])];
  const tried = new Set<string>();
  let lastErr: any = null;
  // Use user's API key if provided, otherwise system key
  const keyToUse = opts.userApiKey || apiKey;
  const aiInstance = opts.userApiKey ? new GoogleGenAI({ apiKey: opts.userApiKey, httpOptions: { headers: { "User-Agent": "alleasy-ai" } } }) : (ai || new GoogleGenAI({ apiKey: apiKey!, httpOptions: { headers: { "User-Agent": "alleasy-ai" } } }));

  for (const m of chain) {
    if (tried.has(m)) continue;
    tried.add(m);
    try {
      const { userApiKey, ...restOpts } = opts;
      const result = await aiInstance.models.generateContent({ ...restOpts, model: m });
      return { result, modelUsed: m };
    } catch (err: any) {
      lastErr = err;
      const msg = String(err.message || "").toLowerCase();
      if (msg.includes("429") || msg.includes("quota") || msg.includes("resource_exhausted")) {
        continue; // rate limited → try next
      }
      if (msg.includes("404") || msg.includes("not found")) {
        console.warn(`[Fallback] Model ${m} not found, trying next...`);
        continue;
      }
      throw err; // other errors = stop
    }
  }
  throw lastErr;
}

async function generateStreamWithFallback(opts: { model: string; userApiKey?: string; [k: string]: any }) {
  const chain = [opts.model, ...(FALLBACK_CHAIN[opts.model] || [])];
  const tried = new Set<string>();
  let lastErr: any = null;
  const keyToUse = opts.userApiKey || apiKey;
  const aiInstance = opts.userApiKey ? new GoogleGenAI({ apiKey: opts.userApiKey, httpOptions: { headers: { "User-Agent": "alleasy-ai" } } }) : (ai || new GoogleGenAI({ apiKey: apiKey!, httpOptions: { headers: { "User-Agent": "alleasy-ai" } } }));

  for (const m of chain) {
    if (tried.has(m)) continue;
    tried.add(m);
    try {
      const { userApiKey, ...restOpts } = opts;
      const stream = await aiInstance.models.generateContentStream({ ...restOpts, model: m });
      return { stream, modelUsed: m };
    } catch (err: any) {
      lastErr = err;
      const msg = String(err.message || "").toLowerCase();
      if (msg.includes("429") || msg.includes("quota") || msg.includes("resource_exhausted")) continue;
      if (msg.includes("404") || msg.includes("not found")) {
        console.warn(`[Fallback] Model ${m} not found, trying next...`);
        continue;
      }
      throw err;
    }
  }
  throw lastErr;
}

async function getUserPlan(uid: string): Promise<string> {
  if (!db) return "free";
  try {
    const snap = await db.ref(`allEasy/users/${uid}/profile/plan`).once("value");
    return snap.val() || "free";
  } catch { return "free"; }
}

function getPlanLimits(plan: string) {
  return PLANS[plan] || PLANS.free;
}

// ═══════════════════════════════════════════
// HEALTH
// ═══════════════════════════════════════════
app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", apiKey: !!apiKey, firebase: !!db });
});

// ═══════════════════════════════════════════
// CONFIG — get/set plan limits globally
// ═══════════════════════════════════════════
app.get("/api/config/plans", (_req, res) => {
  res.json({ plans: PLANS });
});

app.post("/api/config/plans", async (req: any, res) => {
  const { planKey, limits } = req.body || {};
  if (!planKey || !limits) return res.status(400).json({ error: "planKey and limits required" });
  if (!DEFAULT_PLANS[planKey]) return res.status(400).json({ error: "Invalid plan key" });
  if (!db) return res.status(500).json({ error: "No database" });
  try {
    await db.ref(`allEasy/config/plans/${planKey}`).update(limits);
    PLANS[planKey] = { ...DEFAULT_PLANS[planKey], ...limits };
    console.log(`Plan config updated: ${planKey}`, limits);
    res.json({ ok: true, plan: PLANS[planKey] });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// ═══════════════════════════════════════════
// AUTH SYNC — creates/reads profile in RTDB
// ═══════════════════════════════════════════
app.post("/api/auth/sync", requireAuth, async (req: any, res) => {
  const { name, email } = req.body || {};
  const uid = req.userId;

  if (!db) return res.json({ profile: { name: name || "User", email, plan: "free" }, usage: {}, sites: [] });

  try {
    const userRef = db.ref(`allEasy/users/${uid}`);
    const snap = await userRef.child("profile").once("value");
    if (!snap.exists()) {
      await userRef.child("profile").set({
        name: name || "User", email: email || "", plan: "free", createdAt: Date.now(),
      });
    } else if (name) {
      await userRef.child("profile/name").set(name);
    }
    const profile = (await userRef.child("profile").once("value")).val();
    const usage = (await userRef.child("usage").once("value")).val() || {};
    const sitesSnap = await userRef.child("sites").once("value");
    const sites = sitesSnap.val() || {};
    res.json({ profile, usage, sites: Object.entries(sites).map(([id, s]: any) => ({ id, ...s })) });
  } catch (err: any) {
    console.error("Sync error:", err.message);
    res.json({ profile: { name, email, plan: "free" }, usage: {}, sites: [] });
  }
});

// ═══════════════════════════════════════════
// PROFILE UPDATE — change display name
// ═══════════════════════════════════════════
app.post("/api/profile/update", requireAuth, async (req: any, res) => {
  const { name } = req.body || {};
  const uid = req.userId;
  if (!name || typeof name !== "string" || name.trim().length < 1) return res.status(400).json({ error: "Name required" });
  if (!db) return res.json({ ok: true, name: name.trim() });
  try {
    await db.ref(`allEasy/users/${uid}/profile/name`).set(name.trim());
    res.json({ ok: true, name: name.trim() });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// ═══════════════════════════════════════════
// PROFILE UPDATE — custom API key
// ═══════════════════════════════════════════
app.post("/api/profile/update-apikey", requireAuth, async (req: any, res) => {
  const { apiKey } = req.body || {};
  const uid = req.userId;
  if (!db) return res.json({ ok: true });
  try {
    if (apiKey && typeof apiKey === "string" && apiKey.trim().length > 5) {
      await db.ref(`allEasy/users/${uid}/profile/apiKey`).set(apiKey.trim());
      res.json({ ok: true, hasApiKey: true });
    } else {
      await db.ref(`allEasy/users/${uid}/profile/apiKey`).remove();
      res.json({ ok: true, hasApiKey: false });
    }
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// ═══════════════════════════════════════════
// USAGE CHECK — server-side enforcement
// ═══════════════════════════════════════════
app.post("/api/usage/check", requireAuth, async (req: any, res) => {
  const { type, siteId } = req.body || {};
  const uid = req.userId;

  if (!db) return res.json({ allowed: true, used: 0, limit: 999999 });

  try {
    const profile = (await db.ref(`allEasy/users/${uid}/profile`).once("value")).val() || {};
    const usage = (await db.ref(`allEasy/users/${uid}/usage`).once("value")).val() || {};
    const sites = (await db.ref(`allEasy/users/${uid}/sites`).once("value")).val() || {};
    const limits = getPlanLimits(profile.plan || "free");

    if (type === "leads") {
      const monthKey = getMonthKey();
      const used = usage.leadsResetAt === monthKey ? (usage.leadsSearched || 0) : 0;
      res.json({ allowed: used < limits.leadsPerMonth, used, limit: limits.leadsPerMonth });
    } else if (type === "sites") {
      const monthKey = getMonthKey();
      const used = usage.sitesResetAt === monthKey ? (usage.sitesCreated || 0) : 0;
      res.json({ allowed: used < limits.sitesPerMonth, used, limit: limits.sitesPerMonth });
    } else if (type === "live") {
      const siteKeys = Object.keys(sites);
      let liveCount = 0;
      for (const key of siteKeys) {
        const site = sites[key];
        if (site?.url && site?.slug) {
          const urlParts = site.url.split("/");
          const userSlug = urlParts[2] || uid;
          const filePath = path.join(process.cwd(), "public", "sites", userSlug, site.slug, "index.html");
          if (existsSync(filePath)) liveCount++;
        }
      }
      res.json({ allowed: liveCount < limits.sitesLive, used: liveCount, limit: limits.sitesLive });
    } else if (type === "calls") {
      const dayKey = getDayKey();
      const used = usage.callsResetAt === dayKey ? (usage.callMinutesToday || 0) : 0;
      res.json({ allowed: used < limits.callMinutesPerDay, used, limit: limits.callMinutesPerDay });
    } else if (type === "edits") {
      if (!siteId) return res.json({ allowed: false, used: 0, limit: 0 });
      const siteSnap = (await db.ref(`allEasy/users/${uid}/sites/${siteId}`).once("value")).val();
      const used = siteSnap?.editsUsed || 0;
      res.json({ allowed: used < limits.editsPerSite, used, limit: limits.editsPerSite });
    } else {
      res.json({ allowed: true });
    }
  } catch { res.json({ allowed: true, used: 0, limit: 999999 }); }
});

// ═══════════════════════════════════════════
// USAGE INCREMENT
// ═══════════════════════════════════════════
app.post("/api/usage/increment", requireAuth, async (req: any, res) => {
  const { type, minutes, count, siteId } = req.body || {};
  const uid = req.userId;

  if (!db) return res.json({ ok: true });

  try {
    const userRef = db.ref(`allEasy/users/${uid}`);
    const usage = (await userRef.child("usage").once("value")).val() || {};
    const updates: any = {};

    if (type === "leads") {
      const monthKey = getMonthKey();
      const inc = Number(count || 1);
      if (usage.leadsResetAt !== monthKey) { updates["usage/leadsSearched"] = inc; updates["usage/leadsResetAt"] = monthKey; }
      else updates["usage/leadsSearched"] = (usage.leadsSearched || 0) + inc;
    } else if (type === "sites") {
      const monthKey = getMonthKey();
      if (usage.sitesResetAt !== monthKey) { updates["usage/sitesCreated"] = 1; updates["usage/sitesResetAt"] = monthKey; }
      else updates["usage/sitesCreated"] = (usage.sitesCreated || 0) + 1;
    } else if (type === "calls") {
      const dayKey = getDayKey();
      const mins = Number(minutes || 1);
      if (usage.callsResetAt !== dayKey) { updates["usage/callMinutesToday"] = mins; updates["usage/callsResetAt"] = dayKey; }
      else updates["usage/callMinutesToday"] = (usage.callMinutesToday || 0) + mins;
    } else if (type === "edits" && siteId) {
      const siteSnap = (await db.ref(`allEasy/users/${uid}/sites/${siteId}`).once("value")).val();
      const newCount = (siteSnap?.editsUsed || 0) + 1;
      updates[`sites/${siteId}/editsUsed`] = newCount;
      // Also append to edit history
      const history = siteSnap?.editHistory || [];
      history.push({ message: req.body.message || "", timestamp: Date.now() });
      updates[`sites/${siteId}/editHistory`] = history;
    }

    await userRef.update(updates);
    console.log(`Usage incremented: ${type} for ${uid}`);
    res.json({ ok: true });
  } catch (err: any) {
    console.error("Usage increment error:", err.message);
    res.json({ ok: false, error: err.message });
  }
});

// ═══════════════════════════════════════════
// SITES — stored in public/sites/{userId}/{slug}/index.html
// ═══════════════════════════════════════════
function slugify(value: string) {
  return String(value || "site").toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 54) || "site";
}

app.get("/api/sites", requireAuth, async (req: any, res) => {
  const uid = req.userId;
  if (!db) return res.json({ sites: [] });
  try {
    const snap = await db.ref(`allEasy/users/${uid}/sites`).once("value");
    const data = snap.val() || {};
    res.json({ sites: Object.entries(data).map(([id, s]: any) => ({ id, ...s })) });
  } catch { res.json({ sites: [] }); }
});

app.delete("/api/sites/:id", requireAuth, async (req: any, res) => {
  const uid = req.userId;
  const { id } = req.params;
  if (!db) return res.json({ ok: true, error: "no database" });
  try {
    const snap = await db.ref(`allEasy/users/${uid}/sites/${id}`).once("value");
    const site = snap.val();
    if (site?.slug) {
      const urlParts = (site.url || "").split("/");
      const userSlug = urlParts[2] || uid;
      const paths = [
        path.join(process.cwd(), "public", "sites", userSlug, site.slug),
        path.join(process.cwd(), "public", "sites", uid, site.slug),
        path.join(process.cwd(), "public", "sites", site.slug),
      ];
      for (const dir of paths) {
        if (existsSync(dir)) {
          console.log(`Deleting site files: ${dir}`);
          await fs.rm(dir, { recursive: true, force: true });
          console.log(`Deleted: ${dir}`);
        }
      }
    }
    await db.ref(`allEasy/users/${uid}/sites/${id}`).remove();
    console.log(`Deleted site from RTDB: ${id}`);
    res.json({ ok: true });
  } catch (err: any) {
    console.error("Delete site error:", err.message);
    res.json({ ok: false, error: err.message });
  }
});

// ═══════════════════════════════════════════
// HTML HELPERS
// ═══════════════════════════════════════════
function extractHtml(raw: string): string {
  let c = raw.replace(/```html\s*/gi, "").replace(/```\s*/g, "");
  const di = c.search(/<!doctype|<!DOCTYPE/i), oi = c.search(/<html/i), ci = c.lastIndexOf("</html>");
  const s = di >= 0 ? di : oi;
  if (s >= 0 && ci > s) return c.slice(s, ci + 7).trim();
  if (oi >= 0 && ci > oi) return c.slice(oi, ci + 7).trim();
  return c.trim();
}

function localPrompt(lead: any) {
  return `Create a premium 2026 single-file landing page for ${lead.name}, a ${lead.category} in ${lead.location}. Return only complete index.html. Inline CSS + minimal JS. Elegant, mobile-first, conversion-focused. Hero, services, social proof, WhatsApp CTA using ${lead.phone}. Avoid markdown.`;
}

const PROMPTER_SYSTEM = `You are an elite website design strategist. Your job is to generate a COMPREHENSIVE, DETAILED website design brief that a senior frontend developer can use to build a stunning single-file HTML website.

INPUT: Business name, category, location, phone number, and any other details.

OUTPUT: A detailed design brief (NOT code) covering ALL of the following:

## BUSINESS IDENTITY
- Brand personality (3 adjectives)
- Target audience (who they serve, age, income level)
- Competitor analysis (what to do differently)

## COLOR PALETTE
- Primary color (hex code + why it fits the brand)
- Secondary color (hex code)
- Accent color (hex code for CTAs/highlights)
- Background gradients (specific CSS values)
- Text colors (headings, body, muted)

## TYPOGRAPHY
- Heading font family + weights
- Body font family + weights
- Font sizes for: h1 (hero), h2, h3, body, small
- Line heights and letter spacing

## HERO SECTION
- Headline (punchy, 6-10 words, emotionally compelling)
- Subheadline (1 sentence, explains value proposition)
- CTA button text + color + hover effect
- Background treatment (gradient, image suggestion, pattern)
- Hero layout (centered, split, full-bleed)

## SECTIONS (minimum 5)
For EACH section provide:
1. Section name
2. Content (headlines, descriptions, bullet points)
3. Layout (grid, flex, cards, timeline, etc.)
4. Visual treatment (icons, images, backgrounds)

## FEATURES/BENEFITS
- 3-6 key selling points as card items
- Each with: icon suggestion, title (2-4 words), description (1 sentence)

## SOCIAL PROOF
- Review/testimonial format
- Trust badges or statistics to display
- Rating display style

## CALLS TO ACTION
- Primary CTA (WhatsApp with business phone number)
- Secondary CTA (call, directions, or website)
- CTA placement in each section
- Floating/sticky CTA on mobile

## IMAGES
- Specific Unsplash search queries for each image needed
- Image placement (hero, section backgrounds, team photos)
- Aspect ratios and overlay treatments

## ANIMATIONS
- Scroll-triggered fade-ins
- Hover effects on cards and buttons
- Counter animations for statistics
- Subtle parallax or movement effects

## FOOTER
- Business info, hours, address
- Social media links
- Quick links
- Copyright + "Built with AllEasy.ai"

## MOBILE RESPONSIVE
- Breakpoint strategy
- Navigation treatment (hamburger menu)
- Card stacking behavior
- Touch-friendly button sizes

## ACCESSIBILITY
- Color contrast ratios
- Alt text guidelines
- Keyboard navigation
- Screen reader considerations

Return the COMPLETE brief. Be extremely specific — every color, every pixel, every word choice matters.`;

function localHtml(lead: any) {
  const n = String(lead?.name || "Business"), p = String(lead?.phone || "").replace(/[^\d]/g, ""), c = String(lead?.category || "business"), l = String(lead?.location || "your area");
  return `<!doctype html><html lang="en"><head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1.0"/><title>${n}</title><style>*{box-sizing:border-box}body{margin:0;font-family:Inter,system-ui;background:#0f1115;color:#fff}.hero{min-height:92vh;display:grid;align-items:center;padding:7vw;background:radial-gradient(circle at 18% 20%,#ffd7e840,transparent 28%),radial-gradient(circle at 78% 18%,#9be7ff33,transparent 24%),#0f1115}h1{font-size:clamp(48px,10vw,120px);margin:12px 0;line-height:.9}.cta{display:inline-flex;margin-top:24px;padding:14px 22px;border-radius:999px;background:#ffd7e8;color:#120b12;text-decoration:none;font-weight:800}.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:1px;background:#2a2f3a}.card{min-height:240px;padding:32px;background:#151923}.card h2{margin:0 0 12px;font-size:24px}.card p{color:#aeb8c8;line-height:1.6}.footer{padding:32px 7vw;color:#aeb8c8;background:#0b0d10}@media(max-width:760px){.grid{grid-template-columns:1fr}.hero{padding:24px}}</style></head><body><main><section class="hero"><div><div style="color:#ffd7e8;text-transform:uppercase;font-size:12px;letter-spacing:.16em">${c} - ${l}</div><h1>${n}</h1><p style="color:#d6dbe5;font-size:18px;max-width:500px">Professional web presence for bookings and customer contact.</p><a class="cta" href="https://wa.me/${p}">Book on WhatsApp</a></div></section><section class="grid"><article class="card"><h2>Services</h2><p>Clear packages and quick contact.</p></article><article class="card"><h2>Trust</h2><p>Reviews and social proof.</p></article><article class="card"><h2>Visit</h2><p>${lead?.address || l}<br>WhatsApp: ${lead?.phone || ""}</p></article></section></main><footer class="footer">Website for ${n}</footer></body></html>`;
}

// ═══════════════════════════════════════════
// LEADS
// ═══════════════════════════════════════════
app.post("/api/leads", async (req: any, res) => {
  const { businessName = "Salon", location = "Pakistan" } = req.body || {};
  const uid = req.userId || "anonymous";
  const plan = db ? await getUserPlan(uid) : "free";
  const planLimits = getPlanLimits(plan);
  const model = planLimits.leadModel;
  const maxLeads = planLimits.maxLeadsPerSearch;

  // Get user's custom API key if any
  let userApiKey: string | undefined;
  if (db && uid !== "anonymous") {
    try {
      const keySnap = await db.ref(`allEasy/users/${uid}/profile/apiKey`).once("value");
      userApiKey = keySnap.val() || undefined;
    } catch {}
  }

  console.log(`[Leads] plan=${plan} model=${model} maxLeads=${maxLeads} hasUserKey=${!!userApiKey}`);

  if (!ai && !userApiKey) return res.status(500).json({ error: "AI not configured", leads: [] });

  const systemPrompt = `You are a local business lead generator. Find real ${businessName} businesses in ${location}.

Return EXACTLY a JSON array with up to ${maxLeads} businesses. EVERY business MUST include these fields:
- name: Exact business name (string)
- phone: Phone number WITH country code (string) — ESSENTIAL, include even if approximate with city code
- address: Full street address (string)
- category: Business type/category (string)
- rating: Google rating out of 5 (number)
- reviews: Total review count (number)
- mapsUrl: Full Google Maps URL starting with https://maps.google.com (string) — ESSENTIAL
- website: Website URL if exists, empty string "" if none (string)

CRITICAL RULES:
1. Return ONLY the raw JSON array. No markdown, no explanation, no text before/after.
2. Phone number is MANDATORY for every result. If exact number unavailable, use the business name + location to find a plausible one.
3. Google Maps URL is MANDATORY for every result.
4. Return maximum ${maxLeads} results.
5. Format: [{"name":"...","phone":"...","address":"...","category":"...","rating":4.5,"reviews":120,"mapsUrl":"https://maps.google.com/...","website":"..."}]`;

  try {
    const { result: response, modelUsed } = await generateWithFallback({
      model,
      userApiKey,
      contents: systemPrompt,
      config: {
        tools: [{ googleMaps: {} }],
      },
    });

    const text = response.text || "";
    console.log(`[Leads] Response length: ${text.length} (model used: ${modelUsed})`);

    const jsonMatch = text.match(/\[[\s\S]*\]/);
    if (!jsonMatch) {
      console.error("[Leads] No JSON array in response:", text.slice(0, 300));
      return res.status(500).json({ error: "Could not parse leads. Try different search terms.", leads: [] });
    }

    const parsed = JSON.parse(jsonMatch[0]);
    const leads: any[] = [];
    const seen = new Set<string>();

    for (const item of parsed) {
      if (leads.length >= maxLeads) break;
      const name = item.name || "";
      const phone = (item.phone || "").toString().trim();
      if (!name) continue;
      const cp = phone.replace(/[^\d+]/g, "");
      if (cp && seen.has(cp)) continue;
      if (cp) seen.add(cp);
      leads.push({
        id: `lead-${leads.length}-${Date.now()}`,
        name,
        phone: cp || "N/A",
        location,
        address: item.address || location,
        category: item.category || businessName,
        rating: parseFloat(String(item.rating)) || 0,
        reviews: parseInt(String(item.reviews), 10) || 0,
        website: item.website || "",
        priceRange: "",
        mapsUrl: item.mapsUrl || "",
        socials: [],
        notes: [],
        score: Math.floor(85 + Math.random() * 13),
      });
    }

    if (leads.length) {
      leads.sort((a: any, b: any) => b.score - a.score);
      return res.json({ leads, model: modelUsed, plan });
    }
    res.status(404).json({ error: "No leads found. Try different niche or location.", leads: [] });
  } catch (err: any) {
    const msg = err.message || "";
    console.error(`[Leads] Error:`, msg);

    if (msg.includes("429") || msg.includes("RESOURCE_EXHAUSTED") || msg.includes("rate limit") || msg.includes("quota")) {
      return res.status(429).json({
        error: "AI is experiencing high demand right now. Please wait a minute and try again.",
        leads: [],
        rateLimited: true,
      });
    }
    if (msg.includes("404") || msg.includes("not found")) {
      return res.status(500).json({ error: "We're setting things up. Please try again in a moment.", leads: [] });
    }
    res.status(500).json({ error: "Something went wrong while searching. Please try again.", leads: [] });
  }
});

// ═══════════════════════════════════════════
// PROMPT — model from user plan
// ═══════════════════════════════════════════
app.post("/api/prompt", requireAuth, async (req: any, res) => {
  const { lead } = req.body || {};
  if (!lead) return res.status(400).json({ error: "lead required" });
  
  // Get user's custom API key if any
  let userApiKey: string | undefined;
  if (db) {
    try {
      const keySnap = await db.ref(`allEasy/users/${req.userId}/profile/apiKey`).once("value");
      userApiKey = keySnap.val() || undefined;
    } catch {}
  }
  
  if (!ai && !userApiKey) return res.json({ prompt: localPrompt(lead), source: "fallback" });
  try {
    const plan = await getUserPlan(req.userId);
    const model = getPlanLimits(plan).promptModel;
    console.log(`Prompt model: ${model} (plan: ${plan}) hasUserKey=${!!userApiKey}`);
    const { result: r, modelUsed } = await generateWithFallback({
      model,
      userApiKey,
      contents: `Generate a detailed website design brief for "${lead.name}" (${lead.category}) in ${lead.location}. Phone: ${lead.phone}. Address: ${lead.address || 'N/A'}. Rating: ${lead.rating || 'N/A'}/5 with ${lead.reviews || 'N/A'} reviews. Website: ${lead.website || 'None'}.`,
      config: { systemInstruction: PROMPTER_SYSTEM },
    });
    console.log(`Prompt generated with: ${modelUsed}`);
    res.setHeader("X-Model-Used", modelUsed);
    res.json({ prompt: (r.text || localPrompt(lead)).trim(), source: "ai", modelUsed });
  } catch { res.json({ prompt: localPrompt(lead), source: "fallback" }); }
});

// ═══════════════════════════════════════════
// GENERATE — model from user plan
// ═══════════════════════════════════════════
app.post("/api/generate", requireAuth, async (req: any, res) => {
  const { prompt, lead } = req.body || {};
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  const send = (p: any) => res.write(`data: ${JSON.stringify(p)}\n\n`);

  // Get user's custom API key if any
  let userApiKey: string | undefined;
  if (db) {
    try {
      const keySnap = await db.ref(`allEasy/users/${req.userId}/profile/apiKey`).once("value");
      userApiKey = keySnap.val() || undefined;
    } catch {}
  }

  if (!ai && !userApiKey) { send({ chunk: localHtml(lead) }); send({ done: true }); return res.end(); }
  try {
    const plan = await getUserPlan(req.userId);
    const model = getPlanLimits(plan).siteModel;
    console.log(`Generate model: ${model} (plan: ${plan}) hasUserKey=${!!userApiKey}`);
    const { stream, modelUsed } = await generateStreamWithFallback({
      model,
      userApiKey,
      config: {
        systemInstruction: `You are an elite frontend developer creating a PREMIUM single-file website. Output ONLY complete HTML (<!DOCTYPE> to </html>). NO markdown, NO backticks, NO explanations.

DESIGN STANDARDS:
- Dark luxury theme (#0a0a0f base, accent colors matching the business)
- Professional typography (Google Fonts: Inter for body, Playfair Display for headings)
- Glassmorphism cards with backdrop-filter: blur(12px)
- Smooth scroll-triggered animations using IntersectionObserver
- Mobile-first responsive design (works perfectly on all devices)
- Micro-interactions on buttons and cards (scale, glow, color shifts)
- Hero section: full viewport height, bold headline, animated gradient background
- Each section: unique visual treatment, NOT repetitive cards
- Floating WhatsApp CTA button (bottom-right, pulse animation)
- Social proof section with star ratings and review cards
- Footer with business info, quick links, and "Built with AllEasy.ai"
- Inline all CSS in <style> tag
- Minimal JS in <script> tag (animations, mobile menu, smooth scroll)
- NO external resources except Google Fonts
- Professional spacing, padding, and typography hierarchy
- Use CSS Grid and Flexbox for layouts
- Add subtle background patterns or gradients per section
- Include a testimonial/review carousel if appropriate
- Price list or service packages in card format
- Map or location section with embedded Google Maps link
- Contact form styled to match the theme

BUSINESS DETAILS: Use the provided lead information to customize EVERYTHING — colors, content, imagery suggestions, CTAs with the actual phone number.`,
      },
      contents: `${prompt || localPrompt(lead)}\n\nClient: ${JSON.stringify(lead || {})}`,
    });
    console.log(`Generate streaming with: ${modelUsed}`);
    let full = "";
    for await (const chunk of stream as any) { const t = chunk.text || ""; if (t) { full += t; send({ chunk: t }); } }
    const clean = extractHtml(full);
    if (clean && clean !== full) send({ chunk: "", reset: true, cleanCode: clean });
    send({ done: true }); res.end();
  } catch (err: any) {
    const msg = String(err.message || "").toLowerCase();
    console.error(`[Generate] Error:`, msg);
    if (msg.includes("429") || msg.includes("quota")) send({ error: "high_demand", message: "AI is busy right now. Please try again in a moment." });
    else if (msg.includes("503")) send({ error: "service_unavailable", message: "AI is temporarily down for maintenance." });
    else if (msg.includes("404") || msg.includes("not found")) send({ error: "model_not_found", message: "We're updating our systems. Please try again in a moment." });
    else send({ error: "generation_failed", message: "Something went wrong. Please try again." });
    send({ done: true }); res.end();
  }
});

// ═══════════════════════════════════════════
// EDIT — chatbot code editor (full code replacement)
// ═══════════════════════════════════════════
app.post("/api/edit", requireAuth, async (req: any, res) => {
  const { siteId, currentCode, userMessage } = req.body || {};
  if (!siteId || !currentCode || !userMessage) {
    return res.status(400).json({ error: "siteId, currentCode, and userMessage required" });
  }

  const uid = req.userId;

  // Get user's custom API key if any
  let userApiKey: string | undefined;
  if (db) {
    try {
      const keySnap = await db.ref(`allEasy/users/${uid}/profile/apiKey`).once("value");
      userApiKey = keySnap.val() || undefined;
    } catch {}
  }

  if (!ai && !userApiKey) return res.status(500).json({ error: "AI not configured." });

  const plan = await getUserPlan(uid);
  const limits = getPlanLimits(plan);

  let siteSnap: any = null;
  try {
    siteSnap = (await db.ref(`allEasy/users/${uid}/sites/${siteId}`).once("value")).val();
  } catch {}

  try {
    const model = limits.editModel;
    console.log(`Edit model: ${model} (plan: ${plan}) hasUserKey=${!!userApiKey}`);
    const { result: r, modelUsed } = await generateWithFallback({
      model,
      userApiKey,
      config: {
        systemInstruction: `Elite frontend dev. You receive full HTML code and a user request. Return the COMPLETE updated HTML file (<!DOCTYPE> to </html>). Make ONLY the requested changes. Output ONLY the HTML — no markdown, no backticks, no explanations.`,
      },
      contents: `Current HTML code:\n${currentCode}\n\nUser request: ${userMessage}\n\nReturn the complete updated HTML file.`,
    });
    console.log(`Edit completed with: ${modelUsed}`);

    let newCode = r.text || "";
    const clean = extractHtml(newCode);
    if (clean) newCode = clean;

    // Save to file
    if (siteSnap?.url) {
      const urlParts = siteSnap.url.split("/");
      const userSlug = urlParts[2] || uid;
      const slug = urlParts[3] || siteSnap.slug;
      const filePath = path.join(process.cwd(), "public", "sites", userSlug, slug, "index.html");
      if (existsSync(filePath)) {
        await fs.writeFile(filePath, newCode, "utf8");
        console.log(`Site edited: ${filePath}`);
      }
    }

    // Increment edit count
    if (db) {
      const siteRef = db.ref(`allEasy/users/${uid}/sites/${siteId}`);
      const snap = await siteRef.once("value");
      const site = snap.val() || {};
      const newEditsUsed = (site.editsUsed || 0) + 1;
      const history = site.editHistory || [];
      history.push({ message: userMessage, timestamp: Date.now() });
      await siteRef.update({ editsUsed: newEditsUsed, editHistory: history });
    }

    res.json({ newCode, editsRemaining: limits.editsPerSite - 1 });
  } catch (err: any) {
    console.error("Edit error:", err.message);
    res.status(500).json({ error: "Edit failed. Please try again." });
  }
});

// ═══════════════════════════════════════════
// PUBLISH — public/sites/{userId}/{slug}/index.html
// ═══════════════════════════════════════════
app.post("/api/publish", requireAuth, async (req: any, res) => {
  try {
    const { html, slug, leadName, leadPhone, leadCategory, leadLocation, userName } = req.body || {};
    if (!html || typeof html !== "string") return res.status(400).json({ error: "html required" });
    const uid = req.userId;
    const safeSlug = slugify(slug);
    const userSlug = slugify(userName || "user");

    // Save file: public/sites/{userSlug}/{slug}/index.html
    const dir = path.join(process.cwd(), "public", "sites", userSlug, safeSlug);
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(path.join(dir, "index.html"), html, "utf8");

    const url = `/sites/${userSlug}/${safeSlug}/`;

    // Save to RTDB
    if (db) {
      const siteId = `site-${Date.now()}`;
      await db.ref(`allEasy/users/${uid}/sites/${siteId}`).set({
        id: siteId, name: leadName || safeSlug, slug: safeSlug,
        phone: leadPhone || "", category: leadCategory || "", location: leadLocation || "",
        url, createdAt: Date.now(), editsUsed: 0, editHistory: [],
      });
      res.json({ url, siteId });
    } else {
      res.json({ url });
    }
  } catch (err: any) { res.status(500).json({ error: err.message || "Publish failed" }); }
});

// ═══════════════════════════════════════════
// SUMMARIZE
// ═══════════════════════════════════════════
app.post("/api/summarize", async (req, res) => {
  try {
    const { transcript, clientName, niche, offer } = req.body;
    if (!ai) return res.status(500).json({ error: "AI not configured." });
    if (!transcript?.trim()) return res.json({ summary: "No conversation.", objections: "None.", nextSteps: [], outcome: "No Dialogue", rating: 0 });
    const { result: r, modelUsed } = await generateWithFallback({
      model: "gemini-3-flash-preview",
      contents: `Analyze cold call. CLIENT: ${clientName || "Unknown"} (${niche || "Unknown"}). OFFER: ${offer || "Website"}. Transcript:\n${transcript}\n\nReturn JSON: {"summary":"...","objections":"...","nextSteps":["..."],"outcome":"Google Meet Booked|Follow up Required|Not Interested|No Answer","rating":85}`,
    });
    console.log(`Call analysis with: ${modelUsed}`);
    const t = (r.text || "{}").replace(/```json/gi, "").replace(/```/g, "").trim();
    let p; try { p = JSON.parse(t); } catch { const s = t.indexOf("{"), e = t.lastIndexOf("}"); p = s >= 0 ? JSON.parse(t.slice(s, e + 1)) : {}; }
    res.json(p);
  } catch (err: any) { res.status(500).json({ error: err.message }); }
});

// ═══════════════════════════════════════════
// WEBSOCKET — Voice (always gemini-3-flash-live)
// ═══════════════════════════════════════════
wss.on("connection", (clientWs: WebSocket) => {
  let session: any = null, connecting = false;
  clientWs.on("message", async (buf) => {
    try {
      const data = JSON.parse(buf.toString());
      if (data.type === "setup") {
        if (session || connecting) return;
        if (!ai) { clientWs.send(JSON.stringify({ type: "error", error: "Voice not configured." })); return; }
        connecting = true;
        try {
          session = await ai.live.connect({
            model: "gemini-3-flash-live",
            config: {
              responseModalities: [Modality.AUDIO],
              speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: data.config?.voiceName || "Puck" } } },
              systemInstruction: data.config?.systemInstruction || "You are a helpful assistant.",
              outputAudioTranscription: {}, inputAudioTranscription: {},
            },
            callbacks: {
              onmessage: (msg: LiveServerMessage) => {
                const audio = msg.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
                if (audio) clientWs.send(JSON.stringify({ type: "audio", audio }));
                if (msg.serverContent?.interrupted) clientWs.send(JSON.stringify({ type: "interrupted" }));
              },
            },
          });
          connecting = false;
          clientWs.send(JSON.stringify({ type: "ready" }));
        } catch (e: any) { connecting = false; clientWs.send(JSON.stringify({ type: "error", error: e.message || "Voice failed" })); }
      }
      if (data.type === "audio" && session) session.sendRealtimeInput({ audio: { data: data.audio, mimeType: "audio/pcm;rate=16000" } });
      if (data.type === "text" && session) session.sendRealtimeInput({ text: data.text });
      if (data.type === "close" && session) { await session.close(); session = null; clientWs.send(JSON.stringify({ type: "closed" })); }
    } catch (err: any) { clientWs.send(JSON.stringify({ type: "error", error: err.message })); }
  });
  clientWs.on("close", async () => { if (session) { try { await session.close(); } catch {} session = null; } });
});

// ═══════════════════════════════════════════
// START
// ═══════════════════════════════════════════
async function start() {
  await loadPlanConfig();

  if (process.env.NODE_ENV !== "production") {
    const { createServer: createVite } = await import("vite");
    const vite = await createVite({ server: { middlewareMode: true }, appType: "spa" });
    app.use(vite.middlewares);
  } else {
    const dist = path.join(process.cwd(), "dist");

    // Static assets from dist (CSS, JS, images)
    app.use("/assets", express.static(path.join(dist, "assets")));

    // Serve root static files (sw.js, favicon, etc.)
    app.use(express.static(dist, { index: false }));

    // Serve uploaded site files
    app.use("/sites", express.static(path.join(process.cwd(), "public", "sites")));

    // Serve showcase preview pages
    app.use("/showcase", express.static(path.join(process.cwd(), "public", "showcase")));

    // React SPA handles all routes (landing at /, app at /app, dashboard, etc.)
    app.get("*", (_req, res) => res.sendFile(path.join(dist, "index.html")));
  }
  server.listen(PORT, "0.0.0.0", () => console.log(`🌐 http://localhost:${PORT}`));
}

start();
