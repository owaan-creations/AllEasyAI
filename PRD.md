# AllEasy.ai — Product Requirements Document (PRD)

## 1. Product Overview

**AllEasy.ai** is an AI-powered sales co-pilot for freelancers and small agencies. It helps users find local business leads, build AI-generated websites for those businesses, publish them instantly, practice cold calls with an AI that roleplays as the business owner, and close deals via WhatsApp.

**Core Value Proposition:** A freelancer can go from "I need clients" to "I just sent a business owner a demo website and practiced my pitch" in under 5 minutes — completely free.

**Target Users:** Freelancers, web designers, digital marketers in South Asia (Pakistan, India, Bangladesh), Southeast Asia, and Africa who do cold outreach to local businesses.

---

## 2. Tech Stack

| Layer | Technology | Why |
|-------|-----------|-----|
| Frontend | React 19 + Vite + Tailwind CSS v4 | Fast SPA, no server needed |
| Auth | Firebase Auth (Google sign-in only) | Simple, free, no email/password friction |
| Database | Firebase Realtime Database | Realtime sync, free tier generous |
| AI (Text) | Google Gemini API (via `@google/genai` client SDK) | Free tier, good at code gen + structured output |
| AI (Voice) | Gemini Live API (WebSocket, model: `gemini-3-flash-live`) | Real-time voice calls directly from browser |
| Hosting | Cloudflare Pages | Free, fast, custom domain support |
| Ads | Adsterra (7 units) | Highest revenue without popunder |
| Icons | Lucide React | Clean, minimal icon set |
| Animations | GSAP, Ferrofluid (custom WebGL) | Subtle background motion, not distracting |

### Gemini Models Used

| Task | Model | Fallback Chain |
|------|-------|----------------|
| Lead search (with Google Maps grounding) | `gemini-3.5-flash` | → `gemini-3-flash-preview` → `gemini-3.1-flash-lite` |
| Design brief generation | `gemini-3-flash-preview` | → `gemini-3.5-flash` → `gemini-3.1-flash-lite` |
| HTML site generation (streaming) | `gemini-3.5-flash` | → `gemini-3-flash-preview` → `gemini-3.1-flash-lite` |
| Site editing | `gemini-3.5-flash` | → `gemini-3-flash-preview` → `gemini-3.1-flash-lite` |
| Voice calls (Live API) | `gemini-3-flash-live` | No fallback — requires user's own API key |

**Important:** Voice calls require the user's own Gemini API key because the system key gets rate-limited (429) on the live model. Text features use a system key with fallback chain.

---

## 3. Design System

### Color Palette

- **Background:** `#f8f9fc` (very light gray-blue)
- **Surface:** `#ffffff` (white cards)
- **Surface Active:** `#f1f3f9`
- **Accent:** `#6366f1` (indigo-500) — primary buttons, links, active states
- **Accent Hover:** `#4f46e5` (indigo-600)
- **Text Primary:** `#0f172a` (slate-900)
- **Text Secondary:** `#475569` (slate-600)
- **Text Muted:** `#94a3b8` (slate-400)
- **Border:** `#e2e8f0` (slate-200)
- **Border Light:** `#f1f5f9` (slate-100)
- **Green:** `#10b981` — success, live status
- **Rose:** `#e11d48` — errors, danger, call timer warnings
- **Gradient:** `linear-gradient(135deg, #6366f1, #8b5cf6)` — primary buttons

### Typography

- **Font:** Inter (system-ui fallback)
- **Headings:** 600-800 weight
- **Body:** 400-500 weight
- **Mono (code, stats):** JetBrains Mono or system monospace

### Design Principles

1. **Clean, not fancy** — No unnecessary gradients, glows, or decorative elements. Every pixel should serve a purpose.
2. **Light mode only** for the app. Dark theme only for the landing page.
3. **Cards with subtle borders** — `border: 1px solid var(--border)` + `border-radius: 12px`
4. **Consistent spacing** — Use Tailwind's spacing scale (p-4, p-5, gap-3, etc.)
5. **Minimal animations** — Only fade-in transitions on page changes. No bouncing, no spinning decorative elements.
6. **Mobile-first** — All content must be usable on 375px width screens.

---

## 4. App Structure (SPA Routes)

| Route | View | Description |
|-------|------|-------------|
| `/` | Landing Page | Marketing page, sign-in CTA |
| `/app` or `/app/:step` | Dashboard App | Main workflow (sidebar + content panels) |
| `/sites/:slug` | Public Site Viewer | Renders published site in iframe |

---

## 5. Landing Page

### Purpose
Convert visitors to signed-in users. One scroll, one CTA.

### Structure
1. **Hero** — "Turn Cold Leads Into Customers" headline, subheadline explaining the 3-step process, Sign In / Get Started CTA button
2. **How It Works** — 3-step visual: Find Leads → AI Builds Site → Practice & Close
3. **Features Grid** — 4-6 feature cards (Lead Finder, AI Website Builder, Instant Hosting, AI Practice Calls, WhatsApp Outreach, Edit with AI)
4. **Social Proof** — Stats or testimonial placeholder
5. **Final CTA** — "Start for Free" button
6. **Footer** — Links, "Built with AllEasy.ai"

### Design Notes
- **Dark theme** (`#09090b` background, `#6366f1` accent)
- Scroll-triggered fade-in animations (GSAP or IntersectionObserver)
- No heavy libraries — keep it under 100KB
- Hero should have subtle animated background (Ferrofluid or simple gradient mesh)

---

## 6. Dashboard App — Layout

### Overall Layout

```
┌──────────┬──────────────────────────────┐
│          │  ┌─────────────┬───────────┐ │
│ Sidebar  │  │  Panel Left  │ Panel Right│ │
│ (fixed)  │  │  (workflow)  │  (ads)    │ │
│          │  │             │           │ │
│          │  └─────────────┴───────────┘ │
└──────────┴──────────────────────────────┘
```

- **Sidebar:** Fixed left, 240px expanded / 64px collapsed
- **Content Area:** Centered, max-width 1060px, two-column grid (`1fr 0.85fr`)
- **Panel Left:** Main workflow content, scrollable
- **Panel Right:** Ads only (Aternos-style), scrollable, min-height matches left panel

### Sidebar

**Always Active (clickable regardless of workflow position):**
- Dashboard
- Find (search)
- Settings

**Workflow Steps (locked until previous step completed):**
- Pick (leads) — unlocked after finding leads
- Brief (prompt) — unlocked after selecting a lead
- Build (code) — unlocked after approving brief
- Host (publish) — unlocked after site is generated
- Practice (voice call) — unlocked after site is published

**Key Behavior:** Going to Settings must NEVER unlock workflow steps. The sidebar tracks `maxWorkflowIndex` separately from the current step.

**Footer:** Free plan badge + Collapse button

### Panel Right (Ads)

The right panel is ALWAYS visible on every step. It shows:
- **Workflow-specific status cards** (e.g., "Design Brief Ready" on Prompt step, code status on Build step)
- **Ad units** below the status content

---

## 7. Workflow Steps (Detail)

### 7.1 Dashboard

**Left Panel:**
- Welcome header with user avatar, greeting, Settings button, Sign Out button
- Stat cards grid (4 cards): Leads Found, Sites Built, Sites Live, Call Minutes — all show `used / ∞`
- "Your Sites" section — grid of published site cards with Visit, Edit, Copy, Delete actions
- If no sites: empty state with CTA

**Right Panel:**
- 300×250 banner ad
- 728×90 banner ad

### 7.2 Find (Search)

**Left Panel:**
- Centered form: Business/Niche input, Location input, Lead count selector (1, 3, 5)
- "Find Leads" button
- Clean, focused — no distractions

**Right Panel:**
- 300×250 banner ad
- 728×90 banner ad

### 7.3 Pick (Leads)

**Left Panel:**
- Lead card carousel (one card at a time)
- Each card shows: name, category badge, rating, reviews, phone, address, Maps link, WhatsApp link
- "Choose [Business]" button to proceed
- Dot pagination at bottom

**Right Panel:**
- 300×250 banner ad
- 728×90 banner ad

### 7.4 Brief (Prompt)

**Left Panel:**
- Stage header: "Your AI designed this."
- Design brief textarea (editable)
- Back + Build Website buttons

**Right Panel:**
- Status card: "Design Brief Ready"
- 300×250 banner ad
- 160×300 banner ad

### 7.5 Build (Code)

**Left Panel:**
- Stage header: "Building your website."
- Back, Download, Go Live buttons
- Status text changes based on codeStatus (Writing... / Done / Failed)

**Right Panel:**
- Code status card: file name, status badge, line count, Preview button
- 300×250 banner ad
- 160×300 banner ad

### 7.6 Host (Publish)

**Left Panel:**
- Stage header: "Your site is live."
- Published URL display with copy button
- WhatsApp message preview with copy
- "Send on WhatsApp" + "Practice Call" buttons

**Right Panel:**
- "Site is Live" celebration card with lead info
- Native banner ad
- 300×250 banner ad

### 7.7 Practice (Voice Call)

**Left Panel:**
- Stage header: "Practice your pitch"
- Call UI: avatar, lead name, "Call [Name]" button
- During call: timer (5 min max), waveform visualizer, Hang Up button
- Post-call: auto-navigate to dashboard

**Right Panel:**
- EasyCall info card (when idle), waveform (when live), error state (when failed)
- 728×90 banner ad
- Smartlink button

### 7.8 Settings

**Left Panel:**
- Account info (avatar, name, email)
- Display name editor (input + Save)
- API key editor (password input + Save — stores in both localStorage and Firebase)
- Sign Out button
- Full-width, scrollable

**Right Panel:**
- 300×250 banner ad
- 728×90 banner ad

### 7.9 Edit (Site Editor)

**Left Panel:**
- Chat-based editor — user describes changes, AI updates the HTML
- Chat message history
- Input field + Send button
- Suggestion chips for common edits

**Right Panel:**
- 300×250 banner ad
- 728×90 banner ad

---

## 8. Ad Integration (Revenue Strategy)

### Ad Network: Adsterra (Non-Adult)

All 7 ad units are non-adult. No Popunder (UX tradeoff). Domain: `appointedbewitchbrakes.com`

### Ad Units

| ID | Format | Size | Placement | Code |
|----|--------|------|-----------|------|
| 30026374 | Smartlink | Button | Dashboard + Practice | Full URL: `https://appointedbewitchbrakes.com/e73dihd2fd?key=c40bffa9fde1048a7b11ba58f337eaa3` |
| 30026375 | Social Bar | Global script | Every page (in `<head>`) | `<script src="https://appointedbewitchbrakes.com/84/1a/d6/841ad669fdf20330a9f22c6ac2903412.js"></script>` |
| 30026376 | Native Banner | Dynamic | Leads + Publish | `<script async="async" data-cfasync="false" src="https://appointedbewitchbrakes.com/d58e8a16d75012d5baec95555a7d31c8/invoke.js"></script><div id="container-d58e8a16d75012d5baec95555a7d31c8"></div>` |
| 30026377 | Banner | 300×250 | Dashboard, Search, Leads, Brief, Host, Settings, Edit | Key: `fa13d4ab7e97e3032993ee22781fe39b` |
| 30026378 | Banner | 160×300 | Brief, Build (right panel) | Key: `a2331d8509ee2c7de939b5c069361c34` |
| 30026379 | Banner | 320×50 | Mobile sticky bottom (all pages) | Key: `5e7329d96f1d717892e003332344c472` |
| 30026380 | Banner | 728×90 | Dashboard, Search, Leads, Practice | Key: `458eee7a6c7237f86103c2a966dddba4` |

### Ad Placement Rules

1. **NEVER put ads in the left panel's main content area.** Ads go in the RIGHT PANEL only.
2. **Right panel shows ads on EVERY step** — dashboard, search, leads, brief, build, publish, practice, settings, edit.
3. **Social Bar** fires globally on every page load (script in `index.html`).
4. **Sticky Banner (320×50)** shows as a fixed bottom bar on mobile viewports only.
5. **Smartlink** appears as a styled button, not a raw link.
6. **Each ad unit must re-execute its script** when rendered (use `dangerouslySetInnerHTML` or a dedicated `AdBanner` component that re-runs scripts on mount).
7. **Target: 10+ ad impressions per user session** (from landing to practice call end).

### Ad Impression Count Per Session

| Step | Ads Shown | Impressions |
|------|-----------|-------------|
| Landing Page | Social Bar | 1 |
| Dashboard | Social Bar + 300×250 + 728×90 + Smartlink | 4 |
| Search | Social Bar + 300×250 + 728×90 | 3 |
| Leads | Social Bar + 300×250 + 728×90 | 3 |
| Brief | Social Bar + 300×250 + 160×300 | 3 |
| Build | Social Bar + 300×250 + 160×300 | 3 |
| Publish | Social Bar + Native + 300×250 | 3 |
| Practice | Social Bar + 728×90 + Smartlink | 3 |
| **Total** | | **~23 impressions** |

---

## 9. Firebase Configuration

### Project: `free-credits-5`

```js
const firebaseConfig = {
  apiKey: "AIzaSyBNmMJe6k9HTWlAVAtCobAJ2muRs1r_cmI",
  authDomain: "free-credits-5.firebaseapp.com",
  projectId: "free-credits-5",
  storageBucket: "free-credits-5.firebasestorage.app",
  messagingSenderId: "1070205657877",
  appId: "1:1070205657877:web:b50ff75957846cd3fa7f1c",
  databaseURL: "https://free-credits-5-default-rtdb.firebaseio.com",
};
```

### RTDB Data Structure

```
allEasy/
  users/
    {uid}/
      profile/
        name: string
        email: string
        plan: "free"
        apiKey?: string (user's Gemini key)
        createdAt: number
      usage/
        leadsSearched: number
        leadsResetAt: "YYYY-MM"
        sitesCreated: number
        sitesResetAt: "YYYY-MM"
        callMinutesToday: number
        callsResetAt: "YYYY-MM-DD"
      sites/
        {siteId}/
          name: string
          slug: string
          phone: string
          category: string
          location: string
          url: string
          html: string (full HTML code)
          createdAt: number
          editsUsed: number
          editHistory: array
  publicSites/
    {siteId}/
      name: string
      html: string
      ownerUid: string
      createdAt: number
```

### RTDB Rules

```json
{
  "rules": {
    "allEasy": {
      "publicSites": {
        ".read": true,
        ".write": "auth != null"
      },
      "users": {
        "$uid": {
          ".read": "$uid === auth.uid",
          ".write": "$uid === auth.uid"
        }
      }
    }
  }
}
```

### Realtime Sync

Use Firebase `onValue` listeners (not one-time `get`) for:
- User profile → updates name across UI instantly
- Usage counters → updates stat cards in realtime
- Sites list → updates "Your Sites" grid in realtime

---

## 10. AI Features (Gemini API)

### Lead Search
- Uses Gemini with `googleMaps` tool for grounding
- Returns structured JSON array of businesses
- Each lead: name, phone, address, category, rating, reviews, mapsUrl, website

### Design Brief Generation
- System prompt requires: brand identity, color palette, typography, hero section, 5+ sections, CTAs, images, animations, footer, mobile responsive, accessibility
- Returns detailed text brief (NOT code)

### Site Generation
- Streaming response (reads chunks as they arrive)
- System prompt requires: 8-10 sections minimum, 300+ lines HTML, dark luxury theme, glassmorphism, scroll animations, floating WhatsApp, Unsplash images
- Output: complete `<!DOCTYPE html>` to `</html>` — no markdown, no backticks
- Fallback: local HTML template if API fails

### Site Editing
- Chat-based: user describes change → AI returns complete updated HTML
- Full code context sent with each edit request
- Unlimited edits per site

### Voice Calls (Gemini Live)
- Direct WebSocket connection to `wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent`
- Model: `gemini-3-flash-live`
- Audio: 16kHz PCM16 input, 24kHz PCM16 output
- Voice: "Puck"
- 5-minute max per call
- **Requires user's own API key If system isn't working** (system key gets 429 rate-limited)
- System instruction makes AI roleplay as the business owner (skeptical, busy, needs convincing)

---

## 11. Plan & Limits

**Single plan: Free. Everything unlimited.**

| Feature | Limit |
|---------|-------|
| Leads per month | Unlimited |
| Sites per month | Unlimited |
| Live sites | Unlimited |
| Edits per site | Unlimited |
| Call minutes per day | Unlimited |
| Max leads per search | 5 |
| Call duration per call | 5 minutes |

---

## 12. Key UX Behaviors

1. **Loading states** — Show spinner/skeleton for every async operation
2. **Error handling** — Toast messages for errors, never crash. Friendly messages like "AI is busy, try again."
3. **Optimistic updates** — Update UI immediately on user actions, sync to Firebase in background
4. **Name changes** — Update local state instantly, then sync to RTDB
5. **URL routing** — Use `window.history.pushState` for step navigation. `/app`, `/app/search`, `/app/settings`
6. **Mobile menu** — Hamburger menu on mobile, backdrop overlay, slide-in sidebar
7. **Voice call redirect** — If user tries to call without API key, redirect to Settings with toast message
8. **Sticky banner** — Fixed 320×50 ad at bottom of screen on mobile, hidden on desktop

---

## 13. Build & Deploy

- **Build:** `npm run build` → Vite outputs to `dist/`
- **Deploy:** Cloudflare Pages — auto-deploys from GitHub main branch
- **Domain:** `https://all-easy-ai.pages.dev` (custom `.com` domain later)
- **GitHub repo:** `https://github.com/owaan-creations/AllEasyAI` (private)

### Cloudflare Pages Environment Variables (plaintext)

```
VITE_FIREBASE_API_KEY=AIzaSyBNmMJe6k9HTWlAVAtCobAJ2muRs1r_cmI
VITE_FIREBASE_AUTH_DOMAIN=free-credits-5.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=free-credits-5
VITE_FIREBASE_STORAGE_BUCKET=free-credits-5.firebasestorage.app
VITE_FIREBASE_MESSAGING_SENDER_ID=1070205657877
VITE_FIREBASE_APP_ID=1:1070205657877:web:b50ff75957846cd3fa7f1c
VITE_FIREBASE_DATABASE_URL=https://free-credits-5-default-rtdb.firebaseio.com
VITE_GEMINI_API_KEY=your-system-key-here
```

**Also hardcode these as fallbacks in the source code** so Cloudflare Pages build always works even if env vars aren't picked up.

---

## 14. Known Issues to Avoid

1. **429 rate limits on Gemini** — The system API key gets rate-limited on the live model. The Hardcoded free API KEY should be used for every model, if errors comes, tell the user to go to settings and put their FREE API KEY for best results, and give them the ai studio api keys link.
2. **Firebase permission_denied** — RTDB rules must allow public read on `publicSites/` and authenticated read/write on `users/$uid/`.
3. **Ad scripts not executing** — When rendering ads via `dangerouslySetInnerHTML`, scripts don't re-execute on re-render. Use a dedicated `AdBanner` component with `useEffect` that re-injects scripts.
4. **Firebase auth popup blocked** — Use `signInWithRedirect` as fallback when popup is blocked.
5. **Model fallback persistence** — When the AI falls back to a cheaper model, do NOT save that model to localStorage. Always try the best model first on next request.

---

## 15. Revenue Projections


## 16. What the AI Builder Should Focus On

1. **Clean, professional UI** — No excessive gradients, no unnecessary decorative elements. Every pixel serves a purpose.
2. **Responsive** — Works perfectly on mobile (375px) through desktop (1440px+).
3. **Ad integration that works** — Ads must actually render and be visible. Right panel is the ad zone. Left panel is the work zone. Never mix them.
4. **Scrolling must work everywhere** — Both panels must scroll independently when content overflows.
5. **Realtime data** — Firebase changes must reflect instantly across the app without page refresh.
6. **Error resilience** — Every API call can fail. Handle it gracefully with user-friendly messages.
7. **Performance** — This is a single-page app. No unnecessary re-renders. Code-split where possible.
8. **The landing page and app must feel connected** — Same design language, same color palette, smooth transition from landing to app.
