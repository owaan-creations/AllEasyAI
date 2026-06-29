/**
 * Browser-side API — replaces all /api/* server endpoints.
 * Gemini calls run directly in the browser using the user's API key.
 * Data stored in Firebase RTDB via client SDK.
 */
import { rtdbGet, rtdbSet, rtdbUpdate, rtdbRemove, db } from "./firebase";
import { ref } from "firebase/database";
import {
  generateWithFallback,
  generateStreamWithFallback,
  hasValidApiKey,
  isRateLimited,
  isNotFound,
} from "./gemini-browser";
import { getPlanLimits } from "./plans";

// ═══════════════════════════════════════════
// CONSTANTS
// ═══════════════════════════════════════════
function getMonthKey() {
  return new Date().toISOString().slice(0, 7);
}
function getDayKey() {
  return new Date().toISOString().slice(0, 10);
}
function slugify(value: string) {
  return String(value || "site")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 54) || "site";
}
function extractHtml(raw: string): string {
  let c = raw.replace(/```html\s*/gi, "").replace(/```\s*/g, "");
  const di = c.search(/<!doctype|<!DOCTYPE/i);
  const oi = c.search(/<html/i);
  const ci = c.lastIndexOf("</html>");
  const s = di >= 0 ? di : oi;
  if (s >= 0 && ci > s) return c.slice(s, ci + 7).trim();
  if (oi >= 0 && ci > oi) return c.slice(oi, ci + 7).trim();
  return c.trim();
}
function localPrompt(lead: any) {
  return `Create a premium 2026 single-file landing page for ${lead.name}, a ${lead.category} in ${lead.location}. Return only complete index.html. Inline CSS + minimal JS. Elegant, mobile-first, conversion-focused. Hero, services, social proof, WhatsApp CTA using ${lead.phone}. Avoid markdown.`;
}
function localHtml(lead: any) {
  const n = String(lead?.name || "Business"),
    p = String(lead?.phone || "").replace(/[^\d]/g, ""),
    c = String(lead?.category || "business"),
    l = String(lead?.location || "your area");
  return `<!doctype html><html lang="en"><head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1.0"/><title>${n}</title><style>*{box-sizing:border-box}body{margin:0;font-family:Inter,system-ui;background:#0f1115;color:#fff}.hero{min-height:92vh;display:grid;align-items:center;padding:7vw;background:radial-gradient(circle at 18% 20%,#ffd7e840,transparent 28%),radial-gradient(circle at 78% 18%,#9be7ff33,transparent 24%),#0f1115}h1{font-size:clamp(48px,10vw,120px);margin:12px 0;line-height:.9}.cta{display:inline-flex;margin-top:24px;padding:14px 22px;border-radius:999px;background:#ffd7e8;color:#120b12;text-decoration:none;font-weight:800}.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:1px;background:#2a2f3a}.card{min-height:240px;padding:32px;background:#151923}.card h2{margin:0 0 12px;font-size:24px}.card p{color:#aeb8c8;line-height:1.6}.footer{padding:32px 7vw;color:#aeb8c8;background:#0b0d10}@media(max-width:760px){.grid{grid-template-columns:1fr}.hero{padding:24px}}</style></head><body><main><section class="hero"><div><div style="color:#ffd7e8;text-transform:uppercase;font-size:12px;letter-spacing:.16em">${c} - ${l}</div><h1>${n}</h1><p style="color:#d6dbe5;font-size:18px;max-width:500px">Professional web presence for bookings and customer contact.</p><a class="cta" href="https://wa.me/${p}">Book on WhatsApp</a></div></section><section class="grid"><article class="card"><h2>Services</h2><p>Clear packages and quick contact.</p></article><article class="card"><h2>Trust</h2><p>Reviews and social proof.</p></article><article class="card"><h2>Visit</h2><p>${lead?.address || l}<br>WhatsApp: ${lead?.phone || ""}</p></article></section></main><footer class="footer">Website for ${n}</footer></body></html>`;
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

const GENERATOR_SYSTEM = `You are an elite frontend developer creating a PREMIUM single-file website. Output ONLY complete HTML (<!DOCTYPE> to </html>). NO markdown, NO backticks, NO explanations.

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

BUSINESS DETAILS: Use the provided lead information to customize EVERYTHING — colors, content, imagery suggestions, CTAs with the actual phone number.`;

const EDITOR_SYSTEM = `Elite frontend dev. You receive full HTML code and a user request. Return the COMPLETE updated HTML file (<!DOCTYPE> to </html>). Make ONLY the requested changes. Output ONLY the HTML — no markdown, no backticks, no explanations.`;

// ═══════════════════════════════════════════
// AUTH SYNC
// ═══════════════════════════════════════════
export async function syncUser(uid: string, name: string, email: string) {
  const path = `allEasy/users/${uid}/profile`;
  const existing = await rtdbGet(path);
  if (!existing) {
    await rtdbSet(path, { name: name || "User", email: email || "", plan: "free", createdAt: Date.now() });
  } else if (name) {
    await rtdbSet(`${path}/name`, name);
  }
  const profile = await rtdbGet(path);
  const usage = (await rtdbGet(`allEasy/users/${uid}/usage`)) || {};
  const sitesRaw = (await rtdbGet(`allEasy/users/${uid}/sites`)) || {};
  const sites = Object.entries(sitesRaw).map(([id, s]: any) => ({ id, ...s }));
  return { profile, usage, sites };
}

// ═══════════════════════════════════════════
// PROFILE UPDATE
// ═══════════════════════════════════════════
export async function updateDisplayName(uid: string, name: string) {
  await rtdbSet(`allEasy/users/${uid}/profile/name`, name);
}

export async function updateApiKey(uid: string, apiKey: string) {
  if (apiKey && apiKey.length > 5) {
    await rtdbSet(`allEasy/users/${uid}/profile/apiKey`, apiKey);
  } else {
    await rtdbRemove(`allEasy/users/${uid}/profile/apiKey`);
  }
}

// ═══════════════════════════════════════════
// USAGE CHECK
// ═══════════════════════════════════════════
export async function checkUsage(uid: string, type: string, siteId?: string) {
  const profile = (await rtdbGet(`allEasy/users/${uid}/profile`)) || {};
  const usage = (await rtdbGet(`allEasy/users/${uid}/usage`)) || {};
  const sites = (await rtdbGet(`allEasy/users/${uid}/sites`)) || {};
  const limits = getPlanLimits(profile.plan || "free");

  if (type === "leads") {
    const monthKey = getMonthKey();
    const used = usage.leadsResetAt === monthKey ? (usage.leadsSearched || 0) : 0;
    return { allowed: used < limits.leadsPerMonth, used, limit: limits.leadsPerMonth };
  } else if (type === "sites") {
    const monthKey = getMonthKey();
    const used = usage.sitesResetAt === monthKey ? (usage.sitesCreated || 0) : 0;
    return { allowed: used < limits.sitesPerMonth, used, limit: limits.sitesPerMonth };
  } else if (type === "live") {
    const liveCount = Object.keys(sites).length;
    return { allowed: liveCount < limits.sitesLive, used: liveCount, limit: limits.sitesLive };
  } else if (type === "calls") {
    const dayKey = getDayKey();
    const used = usage.callsResetAt === dayKey ? (usage.callMinutesToday || 0) : 0;
    return { allowed: used < limits.callMinutesPerDay, used, limit: limits.callMinutesPerDay };
  } else if (type === "edits" && siteId) {
    const siteSnap = (await rtdbGet(`allEasy/users/${uid}/sites/${siteId}`)) || {};
    const used = siteSnap.editsUsed || 0;
    return { allowed: used < limits.editsPerSite, used, limit: limits.editsPerSite };
  }
  return { allowed: true, used: 0, limit: 999999 };
}

// ═══════════════════════════════════════════
// USAGE INCREMENT
// ═══════════════════════════════════════════
export async function incrementUsage(uid: string, type: string, extra?: any) {
  const path = `allEasy/users/${uid}`;
  const usage = (await rtdbGet(`${path}/usage`)) || {};
  const updates: any = {};

  if (type === "leads") {
    const monthKey = getMonthKey();
    const inc = Number(extra?.count || 1);
    if (usage.leadsResetAt !== monthKey) {
      updates["usage/leadsSearched"] = inc;
      updates["usage/leadsResetAt"] = monthKey;
    } else {
      updates["usage/leadsSearched"] = (usage.leadsSearched || 0) + inc;
    }
  } else if (type === "sites") {
    const monthKey = getMonthKey();
    if (usage.sitesResetAt !== monthKey) {
      updates["usage/sitesCreated"] = 1;
      updates["usage/sitesResetAt"] = monthKey;
    } else {
      updates["usage/sitesCreated"] = (usage.sitesCreated || 0) + 1;
    }
  } else if (type === "calls") {
    const dayKey = getDayKey();
    const mins = Number(extra?.minutes || 1);
    if (usage.callsResetAt !== dayKey) {
      updates["usage/callMinutesToday"] = mins;
      updates["usage/callsResetAt"] = dayKey;
    } else {
      updates["usage/callMinutesToday"] = (usage.callMinutesToday || 0) + mins;
    }
  } else if (type === "edits" && extra?.siteId) {
    const siteSnap = (await rtdbGet(`${path}/sites/${extra.siteId}`)) || {};
    const newCount = (siteSnap.editsUsed || 0) + 1;
    updates[`sites/${extra.siteId}/editsUsed`] = newCount;
    const history = siteSnap.editHistory || [];
    history.push({ message: extra.message || "", timestamp: Date.now() });
    updates[`sites/${extra.siteId}/editHistory`] = history;
  }

  await rtdbUpdate(path, updates);
}

// ═══════════════════════════════════════════
// FETCH SITES
// ═══════════════════════════════════════════
export async function fetchSites(uid: string) {
  const sitesRaw = (await rtdbGet(`allEasy/users/${uid}/sites`)) || {};
  return Object.entries(sitesRaw).map(([id, s]: any) => ({ id, ...s }));
}

// ═══════════════════════════════════════════
// LEADS — Gemini with map grounding
// ═══════════════════════════════════════════
export async function fetchLeads(
  businessName: string,
  location: string,
  maxLeads: number
): Promise<{ leads: any[]; model: string; error?: string; rateLimited?: boolean }> {
  if (!hasValidApiKey()) {
    return { leads: [], model: "", error: "API key not configured. Add your Gemini API key in Settings." };
  }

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
      contents: systemPrompt,
      config: { tools: [{ googleMaps: {} }] },
    });

    const text = (response as any).text || "";
    const jsonMatch = text.match(/\[[\s\S]*\]/);
    if (!jsonMatch) {
      return { leads: [], model: modelUsed, error: "Could not parse leads. Try different search terms." };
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
      return { leads, model: modelUsed };
    }
    return { leads: [], model: modelUsed, error: "No leads found. Try different niche or location." };
  } catch (err: any) {
    if (isRateLimited(err)) {
      return { leads: [], model: "", error: "AI is experiencing high demand right now. Please wait a minute and try again.", rateLimited: true };
    }
    if (isNotFound(err)) {
      return { leads: [], model: "", error: "We're setting things up. Please try again in a moment." };
    }
    return { leads: [], model: "", error: "Something went wrong while searching. Please try again." };
  }
}

// ═══════════════════════════════════════════
// PROMPT — generate design brief
// ═══════════════════════════════════════════
export async function fetchPrompt(lead: any): Promise<{ prompt: string; source: string; modelUsed: string }> {
  if (!hasValidApiKey()) {
    return { prompt: localPrompt(lead), source: "fallback", modelUsed: "" };
  }

  try {
    const { result: r, modelUsed } = await generateWithFallback({
      contents: `Generate a detailed website design brief for "${lead.name}" (${lead.category}) in ${lead.location}. Phone: ${lead.phone}. Address: ${lead.address || "N/A"}. Rating: ${lead.rating || "N/A"}/5 with ${lead.reviews || "N/A"} reviews. Website: ${lead.website || "None"}.`,
      config: { systemInstruction: PROMPTER_SYSTEM },
    });
    const text = (r as any).text || "";
    return { prompt: text.trim() || localPrompt(lead), source: "ai", modelUsed };
  } catch {
    return { prompt: localPrompt(lead), source: "fallback", modelUsed: "" };
  }
}

// ═══════════════════════════════════════════
// GENERATE — stream site HTML
// ═══════════════════════════════════════════
export async function generateSiteStream(
  prompt: string,
  lead: any,
  onChunk: (chunk: string) => void,
  onDone: (fullCode: string, modelUsed: string) => void,
  onError: (error: string) => void
) {
  if (!hasValidApiKey()) {
    const fallback = localHtml(lead);
    onChunk(fallback);
    onDone(fallback, "local");
    return;
  }

  try {
    const { stream, modelUsed } = await generateStreamWithFallback({
      config: { systemInstruction: GENERATOR_SYSTEM },
      contents: `${prompt || localPrompt(lead)}\n\nClient: ${JSON.stringify(lead || {})}`,
    });

    let full = "";
    for await (const chunk of stream as any) {
      const t = (chunk as any).text || "";
      if (t) {
        full += t;
        onChunk(full);
      }
    }
    const clean = extractHtml(full);
    if (clean && clean !== full) full = clean;
    onDone(full, modelUsed);
  } catch (err: any) {
    if (isRateLimited(err)) {
      onError("AI is experiencing high demand. Please try again in a few moments.");
    } else if (isNotFound(err)) {
      onError("AI is temporarily unavailable. Try again shortly.");
    } else {
      onError("Something went wrong. Please try again.");
    }
  }
}

// ═══════════════════════════════════════════
// EDIT — chatbot code editor
// ═══════════════════════════════════════════
export async function editSite(
  uid: string,
  siteId: string,
  currentCode: string,
  userMessage: string
): Promise<{ newCode?: string; error?: string }> {
  if (!hasValidApiKey()) {
    return { error: "AI not configured. Add your API key in Settings." };
  }

  try {
    const { result: r, modelUsed } = await generateWithFallback({
      config: { systemInstruction: EDITOR_SYSTEM },
      contents: `Current HTML code:\n${currentCode}\n\nUser request: ${userMessage}\n\nReturn the complete updated HTML file.`,
    });

    let newCode = (r as any).text || "";
    const clean = extractHtml(newCode);
    if (clean) newCode = clean;

    // Update site in RTDB
    const sitePath = `allEasy/users/${uid}/sites/${siteId}`;
    const siteSnap = (await rtdbGet(sitePath)) || {};
    const newEditsUsed = (siteSnap.editsUsed || 0) + 1;
    const history = siteSnap.editHistory || [];
    history.push({ message: userMessage, timestamp: Date.now() });

    await rtdbUpdate(sitePath, {
      editsUsed: newEditsUsed,
      editHistory: history,
      html: newCode, // Store updated HTML in RTDB
    });

    return { newCode };
  } catch (err: any) {
    return { error: "Edit failed. Please try again." };
  }
}

// ═══════════════════════════════════════════
// PUBLISH — save to RTDB + blob URL
// ═══════════════════════════════════════════
export async function publishSite(
  uid: string,
  html: string,
  lead: any,
  userName: string
): Promise<{ url: string; siteId: string; error?: string }> {
  try {
    const safeSlug = slugify(lead.name);
    const siteId = `site-${Date.now()}`;
    const url = `blob:${window.location.origin}/${siteId}`;

    // Store site metadata + HTML in RTDB
    await rtdbSet(`allEasy/users/${uid}/sites/${siteId}`, {
      id: siteId,
      name: lead.name || safeSlug,
      slug: safeSlug,
      phone: lead.phone || "",
      category: lead.category || "",
      location: lead.location || "",
      url,
      html, // Store the full HTML in RTDB
      createdAt: Date.now(),
      editsUsed: 0,
      editHistory: [],
    });

    return { url, siteId };
  } catch (err: any) {
    return { url: "", siteId: "", error: err.message || "Publish failed" };
  }
}

// ═══════════════════════════════════════════
// DELETE SITE
// ═══════════════════════════════════════════
export async function deleteSite(uid: string, siteId: string) {
  await rtdbRemove(`allEasy/users/${uid}/sites/${siteId}`);
}

// ═══════════════════════════════════════════
// LOAD SITE HTML from RTDB
// ═══════════════════════════════════════════
export async function loadSiteHtml(uid: string, siteId: string): Promise<string> {
  const site = await rtdbGet(`allEasy/users/${uid}/sites/${siteId}`);
  return site?.html || "";
}
