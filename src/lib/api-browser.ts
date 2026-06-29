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
  return `Create a premium 2026 single-file landing page for ${lead.name}, a ${lead.category} in ${lead.location}. Return only complete index.html. Inline CSS + minimal JS. Elegant, mobile-first, conversion-focused. Include: hero section with bold headline and WhatsApp CTA using ${lead.phone}, services section (4-6 service cards with icons), about section with business story, testimonials/reviews section, photo gallery section with Unsplash images, location/map section, FAQ section, and footer with contact info. Add scroll animations, glassmorphism cards, dark luxury theme. Make it at least 8 sections. Avoid markdown.`;
}
function localHtml(lead: any) {
  const n = String(lead?.name || "Business"),
    p = String(lead?.phone || "").replace(/[^\d]/g, ""),
    c = String(lead?.category || "business"),
    l = String(lead?.location || "your area");
  return `<!doctype html><html lang="en"><head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1.0"/><title>${n}</title><link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Playfair+Display:wght@600;700;800&display=swap" rel="stylesheet"/><style>*{box-sizing:border-box;margin:0;padding:0}body{font-family:'Inter',system-ui,sans-serif;background:#0a0a0f;color:#e8e8f0;line-height:1.6}h1,h2,h3{font-family:'Playfair Display',serif}.hero{min-height:100vh;display:flex;align-items:center;padding:8vw;background:linear-gradient(135deg,#0a0a0f 0%,#1a1025 50%,#0a0a0f 100%);position:relative;overflow:hidden}.hero::before{content:'';position:absolute;width:600px;height:600px;background:radial-gradient(circle,rgba(99,102,241,0.15),transparent 70%);top:-200px;right:-100px}.hero::after{content:'';position:absolute;width:400px;height:400px;background:radial-gradient(circle,rgba(168,85,247,0.1),transparent 70%);bottom:-100px;left:-100px}.hero-content{max-width:650px;position:relative;z-index:1}.hero-tag{display:inline-block;padding:6px 16px;border-radius:20px;background:rgba(99,102,241,0.15);border:1px solid rgba(99,102,241,0.3);color:#818cf8;font-size:12px;font-weight:600;letter-spacing:1px;text-transform:uppercase;margin-bottom:20px}.hero h1{font-size:clamp(36px,6vw,72px);line-height:1.05;margin-bottom:20px;background:linear-gradient(135deg,#fff 0%,#a5b4fc 100%);-webkit-background-clip:text;-webkit-text-fill-color:transparent}.hero p{font-size:18px;color:#a0a0b8;max-width:480px;margin-bottom:32px}.cta-btn{display:inline-flex;align-items:center;gap:8px;padding:16px 32px;border-radius:12px;background:linear-gradient(135deg,#6366f1,#8b5cf6);color:#fff;font-weight:700;font-size:16px;text-decoration:none;border:none;cursor:pointer;transition:all .3s}.cta-btn:hover{transform:translateY(-2px);box-shadow:0 8px 30px rgba(99,102,241,0.4)}.section{padding:80px 8vw}.section-title{font-size:clamp(28px,4vw,48px);text-align:center;margin-bottom:16px}.section-desc{text-align:center;color:#8888a0;max-width:560px;margin:0 auto 48px}.services-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:24px}.service-card{background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.06);border-radius:16px;padding:32px;transition:all .3s}.service-card:hover{border-color:rgba(99,102,241,0.3);transform:translateY(-4px);box-shadow:0 12px 40px rgba(0,0,0,0.3)}.service-icon{width:48px;height:48px;border-radius:12px;background:linear-gradient(135deg,rgba(99,102,241,0.2),rgba(139,92,246,0.2));display:flex;align-items:center;justify-content:center;font-size:24px;margin-bottom:16px}.service-card h3{font-family:'Inter',sans-serif;font-size:18px;font-weight:700;margin-bottom:8px}.service-card p{color:#8888a0;font-size:14px}.about-grid{display:grid;grid-template-columns:1fr 1fr;gap:48px;align-items:center}.about-text h2{font-size:36px;margin-bottom:16px}.about-text p{color:#a0a0b8;margin-bottom:16px}.stats-row{display:flex;gap:40px;margin-top:24px}.stat-num{font-size:36px;font-weight:800;background:linear-gradient(135deg,#6366f1,#a855f7);-webkit-background-clip:text;-webkit-text-fill-color:transparent}.stat-label{font-size:12px;color:#8888a0;text-transform:uppercase;letter-spacing:1px}.about-img{width:100%;aspect-ratio:4/3;border-radius:20px;background:linear-gradient(135deg,#1a1025,#0a0a0f);display:flex;align-items:center;justify-content:center;overflow:hidden;border:1px solid rgba(255,255,255,0.06)}.about-img img{width:100%;height:100%;object-fit:cover}.testimonials{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:24px}.testimonial{background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.06);border-radius:16px;padding:28px}.testimonial .stars{color:#f59e0b;font-size:18px;margin-bottom:12px}.testimonial p{color:#a0a0b8;font-size:14px;line-height:1.7;margin-bottom:16px}.testimonial .author{font-weight:600;font-size:14px}.gallery{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:16px}.gallery-item{aspect-ratio:4/3;border-radius:12px;overflow:hidden;background:#151520}.gallery-item img{width:100%;height:100%;object-fit:cover;transition:transform .4s}.gallery-item:hover img{transform:scale(1.05)}.contact-grid{display:grid;grid-template-columns:1fr 1fr;gap:48px}.contact-info{display:flex;flex-direction:column;gap:20px}.contact-item{display:flex;gap:16px;align-items:flex-start}.contact-icon{width:44px;height:44px;border-radius:12px;background:rgba(99,102,241,0.15);display:flex;align-items:center;justify-content:center;flex-shrink:0;font-size:20px}.contact-item h4{font-family:'Inter',sans-serif;font-size:14px;font-weight:600;margin-bottom:2px}.contact-item p{color:#8888a0;font-size:13px}.faq{max-width:700px;margin:0 auto}.faq-item{border-bottom:1px solid rgba(255,255,255,0.06);padding:20px 0}.faq-item h4{font-family:'Inter',sans-serif;font-size:15px;font-weight:600;margin-bottom:8px;cursor:pointer}.faq-item p{color:#8888a0;font-size:14px}.footer{padding:40px 8vw;border-top:1px solid rgba(255,255,255,0.06);display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:16px}.footer-brand{font-weight:700;font-size:18px}.footer-links{display:flex;gap:24px}.footer-links a{color:#8888a0;text-decoration:none;font-size:13px}.whatsapp-float{position:fixed;bottom:24px;right:24px;width:60px;height:60px;border-radius:50%;background:#25d366;display:flex;align-items:center;justify-content:center;color:#fff;font-size:28px;text-decoration:none;box-shadow:0 4px 20px rgba(37,211,102,0.4);z-index:999;transition:transform .3s}.whatsapp-float:hover{transform:scale(1.1)}@media(max-width:768px){.about-grid,.contact-grid{grid-template-columns:1fr}.hero{padding:24px}.section{padding:48px 20px}.stats-row{flex-wrap:wrap;gap:24px}}</style></head><body><section class="hero"><div class="hero-content"><div class="hero-tag">${c} · ${l}</div><h1>${n}</h1><p>Professional ${c.toLowerCase()} services you can trust. Get in touch today for a free consultation.</p><a class="cta-btn" href="https://wa.me/${p}">💬 Chat on WhatsApp</a></div></section><section class="section"><h2 class="section-title">Our Services</h2><p class="section-desc">We deliver excellence across all our offerings.</p><div class="services-grid"><div class="service-card"><div class="service-icon">⭐</div><h3>Premium Quality</h3><p>Top-tier service delivery with attention to every detail.</p></div><div class="service-card"><div class="service-icon">🚀</div><h3>Fast Results</h3><p>Quick turnaround without compromising on quality.</p></div><div class="service-card"><div class="service-icon">💰</div><h3>Best Value</h3><p>Competitive pricing with transparent quotes.</p></div><div class="service-card"><div class="service-icon">🛡️</div><h3>Trusted &amp; Reliable</h3><p>Years of experience serving satisfied customers.</p></div></div></section><section class="section" style="background:rgba(99,102,241,0.03)"><div class="about-grid"><div class="about-text"><h2>About ${n}</h2><p>We are a leading ${c.toLowerCase()} business in ${l}, committed to delivering exceptional results for every client.</p><p>Our team combines expertise with passion, ensuring every project receives the care and attention it deserves.</p><div class="stats-row"><div><div class="stat-num">500+</div><div class="stat-label">Happy Clients</div></div><div><div class="stat-num">5★</div><div class="stat-label">Average Rating</div></div><div><div class="stat-num">10+</div><div class="stat-label">Years Experience</div></div></div></div><div class="about-img"><img src="https://images.unsplash.com/photo-1556761175-4b46a572b786?w=600&h=450&fit=crop" alt="${n} team"/></div></div></section><section class="section"><h2 class="section-title">What Our Clients Say</h2><p class="section-desc">Don't just take our word for it.</p><div class="testimonials"><div class="testimonial"><div class="stars">★★★★★</div><p>"Absolutely fantastic service! They went above and beyond my expectations."</p><div class="author">— Satisfied Customer</div></div><div class="testimonial"><div class="stars">★★★★★</div><p>"Professional, reliable, and great value. Highly recommend to anyone."</p><div class="author">— Happy Client</div></div><div class="testimonial"><div class="stars">★★★★★</div><p>"Best experience I've had. Will definitely be coming back again."</p><div class="author">— Repeat Customer</div></div></div></section><section class="section" style="background:rgba(99,102,241,0.03)"><h2 class="section-title">Gallery</h2><p class="section-desc">A look at our work and facilities.</p><div class="gallery"><div class="gallery-item"><img src="https://images.unsplash.com/photo-1521737711867-e3b97375f902?w=400&h=300&fit=crop" alt="Work 1"/></div><div class="gallery-item"><img src="https://images.unsplash.com/photo-1560472354-b33ff0c44a43?w=400&h=300&fit=crop" alt="Work 2"/></div><div class="gallery-item"><img src="https://images.unsplash.com/photo-1497366216548-37526070297c?w=400&h=300&fit=crop" alt="Work 3"/></div><div class="gallery-item"><img src="https://images.unsplash.com/photo-1497366811353-6870744d04b2?w=400&h=300&fit=crop" alt="Work 4"/></div></div></section><section class="section"><h2 class="section-title">Get In Touch</h2><p class="section-desc">Ready to get started? Contact us today.</p><div class="contact-grid"><div class="contact-info"><div class="contact-item"><div class="contact-icon">📍</div><div><h4>Location</h4><p>${lead?.address || l}</p></div></div><div class="contact-item"><div class="contact-icon">📞</div><div><h4>Phone</h4><p>${lead?.phone || "Contact us"}</p></div></div><div class="contact-item"><div class="contact-icon">⏰</div><div><h4>Hours</h4><p>Mon-Sat: 9AM - 7PM</p></div></div><div class="contact-item"><div class="contact-icon">💬</div><div><h4>WhatsApp</h4><p>Quick response guaranteed</p></div></div></div><div style="background:rgba(99,102,241,0.05);border-radius:16px;padding:32px;border:1px solid rgba(99,102,241,0.15)"><h3 style="font-family:'Inter',sans-serif;font-size:20px;margin-bottom:16px">Send Us a Message</h3><form onsubmit="event.preventDefault();window.open('https://wa.me/${p}?text=${encodeURIComponent("Hi " + n + "! I'm interested in your services.")}','_blank')"><input style="width:100%;padding:12px 16px;border-radius:8px;border:1px solid rgba(255,255,255,0.1);background:rgba(255,255,255,0.05);color:#fff;margin-bottom:12px;font-size:14px" placeholder="Your name" required/><textarea style="width:100%;padding:12px 16px;border-radius:8px;border:1px solid rgba(255,255,255,0.1);background:rgba(255,255,255,0.05);color:#fff;margin-bottom:12px;font-size:14px;min-height:80px;resize:vertical" placeholder="Your message" required></textarea><button type="submit" class="cta-btn" style="width:100%;justify-content:center">Send on WhatsApp</button></form></div></div></section><section class="section"><h2 class="section-title">Frequently Asked Questions</h2><div class="faq"><div class="faq-item"><h4>How do I get started?</h4><p>Simply reach out to us via WhatsApp or phone. We'll guide you through the entire process.</p></div><div class="faq-item"><h4>What are your prices?</h4><p>We offer competitive pricing tailored to your needs. Contact us for a free quote.</p></div><div class="faq-item"><h4>Do you offer guarantees?</h4><p>Yes! We stand behind our work with a satisfaction guarantee.</p></div></div></section><footer class="footer"><div class="footer-brand">${n}</div><div class="footer-links"><a href="https://wa.me/${p}">WhatsApp</a><a href="#">Privacy Policy</a><a href="#">Terms</a></div><div style="color:#8888a0;font-size:12px">Built with AllEasy.ai</div></footer><a class="whatsapp-float" href="https://wa.me/${p}">💬</a></body></html>`;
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

CRITICAL: This must be a FULL, COMPREHENSIVE landing page — NOT a simple 3-section site. Generate at least 8-10 distinct sections. The HTML file should be 300+ lines minimum.

DESIGN STANDARDS:
- Dark luxury theme (#0a0a0f base, accent colors matching the business)
- Professional typography (Google Fonts: Inter for body, Playfair Display for headings)
- Glassmorphism cards with backdrop-filter: blur(12px)
- Smooth scroll-triggered animations using IntersectionObserver
- Mobile-first responsive design (works perfectly on all devices)
- Micro-interactions on buttons and cards (scale, glow, color shifts)
- Hero section: full viewport height, bold headline, animated gradient background

REQUIRED SECTIONS (minimum 8):
1. Hero — full viewport, headline, subheadline, WhatsApp CTA button
2. Services/Features — grid of 4-6 service cards with emoji icons
3. About Us — business story, stats (clients, years, rating)
4. Photo Gallery — grid of images from Unsplash (use real Unsplash URLs like https://images.unsplash.com/photo-XXXX?w=400&h=300&fit=crop)
5. Testimonials — 3 review cards with star ratings
6. Location/Contact — address, phone, hours, contact form
7. FAQ — 3-4 accordion questions
8. Footer — brand, links, "Built with AllEasy.ai"

ADDITIONAL:
- Floating WhatsApp CTA button (bottom-right, pulse animation, links to business phone)
- Each section: unique visual treatment, NOT repetitive cards
- Subtle background patterns or gradients per section
- Use CSS Grid and Flexbox for layouts
- Inline ALL CSS in <style> tag
- Minimal JS in <script> tag (animations, mobile menu, smooth scroll)
- NO external resources except Google Fonts
- Include Unsplash image URLs in gallery and about sections
- Professional spacing, padding, and typography hierarchy

BUSINESS DETAILS: Use the provided lead information to customize EVERYTHING — colors, content, imagery, CTAs with the actual phone number.`;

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
      html: newCode,
    });
    // Also update public site
    await rtdbUpdate(`allEasy/publicSites/${siteId}`, {
      editsUsed: newEditsUsed,
      editHistory: history,
      html: newCode,
    });

    return { newCode };
  } catch (err: any) {
    return { error: "Edit failed. Please try again." };
  }
}

// ═══════════════════════════════════════════
// PUBLISH — save to public RTDB + clean URL
// ═══════════════════════════════════════════
export async function publishSite(
  uid: string,
  html: string,
  lead: any,
  userName: string
): Promise<{ url: string; siteId: string; error?: string }> {
  try {
    const baseSlug = slugify(lead.name);
    let siteId = baseSlug;
    // Ensure unique slug
    let existing = await rtdbGet(`allEasy/publicSites/${siteId}`);
    if (existing) {
      siteId = `${baseSlug}-${Date.now().toString(36)}`;
    }
    const url = `/sites/${siteId}`;

    const siteData = {
      id: siteId,
      name: lead.name || baseSlug,
      slug: baseSlug,
      phone: lead.phone || "",
      category: lead.category || "",
      location: lead.location || "",
      url,
      html,
      createdAt: Date.now(),
      editsUsed: 0,
      editHistory: [],
    };

    // Store in public path so anyone can view the site
    await rtdbSet(`allEasy/publicSites/${siteId}`, siteData);
    // Also store under user path for management
    await rtdbSet(`allEasy/users/${uid}/sites/${siteId}`, siteData);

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
  await rtdbRemove(`allEasy/publicSites/${siteId}`);
}

// ═══════════════════════════════════════════
// LOAD SITE HTML from RTDB
// ═══════════════════════════════════════════
export async function loadSiteHtml(uid: string, siteId: string): Promise<string> {
  const site = await rtdbGet(`allEasy/users/${uid}/sites/${siteId}`);
  return site?.html || "";
}

// ═══════════════════════════════════════════
// LOAD PUBLIC SITE — no auth needed
// ═══════════════════════════════════════════
export async function loadPublicSite(siteId: string): Promise<{ html: string; name: string } | null> {
  const site = await rtdbGet(`allEasy/publicSites/${siteId}`);
  if (!site?.html) return null;
  return { html: site.html, name: site.name || "Site" };
}
