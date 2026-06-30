// ──────────────────────────────────────────────
// Monetag Ads Placeholder Service
// ──────────────────────────────────────────────
// TO CONFIGURE:
// 1. Get zone IDs from Monetag dashboard for each format
// 2. Replace the placeholder zone IDs below
// 3. Uncomment the initMultiTag() script block in index.html
// 4. Place sw.js (service worker) in public/ folder
// ──────────────────────────────────────────────

export const MONETAG_CONFIG = {
  // ── MultiTag (all-in-one) ──
  // Master script that auto-selects best ad format per visitor.
  // Disable PopUnder in Monetag dashboard settings.
  multiTagScript: '', // e.g. 'https://your-sub.monetag.com/script.js'

  // ── In-Page Push (IPP) zones ──
  // Native-style notifications shown in-page.
  // One zone per placement location.
  ipp: {
    sidebar:       '', // e.g. 'ZONE_ID_1'
    workflow:      '', // e.g. 'ZONE_ID_2' — right panel top
    workflow2:     '', // e.g. 'ZONE_ID_2b' — right panel below advisor
    workflow3:     '', // e.g. 'ZONE_ID_2c' — right panel bottom
    landing:       '', // e.g. 'ZONE_ID_3'
  },

  // ── Vignette Banner zones ──
  // Native banners with header, description, CTA + close button.
  vignette: {
    landing:       '', // e.g. 'ZONE_ID_4'
    leads:         '', // e.g. 'ZONE_ID_5'
    build:         '', // e.g. 'ZONE_ID_6'
    host:          '', // e.g. 'ZONE_ID_7'
    rightpanel:    '', // e.g. 'ZONE_ID_8' — right panel sticky
  },

  // ── Direct Link (SmartLink) zones ──
  // High-CPM redirects on major CTA buttons.
  // Opens in same tab (no popunder).
  smartLink: {
    getStarted:  '', // Landing "Launch Free Sourcing Engine"
    findLeads:   '', // "Sourcing Lead Prospects" button
    compile:     '', // "Compile Live Website Code" button
    goLive:      '', // "Deploy Live" / "Go Live" button
  },

  // ── Refresh intervals (ms) ──
  refresh: {
    ipp: 30000,        // In-Page Push: 30s
    vignette: 45000,   // Vignette: 45s
  },
};

// ── Session impression tracking ──
export interface MonetagSession {
  impressions: number;
  stepImpressions: Record<string, number>;
  smartLinkClicks: number;
  startTime: number;
  lastImpressionTime: number;
}

let session: MonetagSession | null = null;

export function startSession(): MonetagSession {
  session = {
    impressions: 0,
    stepImpressions: {},
    smartLinkClicks: 0,
    startTime: Date.now(),
    lastImpressionTime: Date.now(),
  };
  return session;
}

export function getSession(): MonetagSession | null {
  return session;
}

export function trackImpression(step: string): number {
  if (!session) return 0;
  session.impressions++;
  session.lastImpressionTime = Date.now();
  session.stepImpressions[step] = (session.stepImpressions[step] || 0) + 1;
  return session.impressions;
}

export function trackSmartLinkClick(): number {
  if (!session) return 0;
  session.smartLinkClicks++;
  return session.smartLinkClicks;
}

// ── Placeholder: will be replaced with actual Monetag init ──
export function initMonetag(): void {
  // TODO: Insert MultiTag initialization code from Monetag dashboard
  // Example:
  //   const s = document.createElement('script');
  //   s.src = MONETAG_CONFIG.multiTagScript;
  //   s.async = true;
  //   document.head.appendChild(s);
}

// ── Placeholder: will render the actual IPP / Vignette / SmartLink ──
export function renderInPagePush(zoneId: string, containerId: string): void {
  // TODO: Replace with actual Monetag In-Page Push code
  // Example:
  //   (function(m,o,n,e,t,a,i,d){...})(...)
  //   Pass zoneId as the Monetag zone key
}

export function renderVignette(zoneId: string, containerId: string): void {
  // TODO: Replace with actual Monetag Vignette Banner code
}

export function navigateSmartLink(zoneId: string): void {
  // TODO: Replace with actual Monetag SmartLink redirect
  // Example:
  //   window.location.href = 'https://your-smartlink-url.com?zone=' + zoneId;
}
