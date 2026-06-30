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
  // ── In-Page Push (IPP) zones ──
  ipp: {
    sidebar:       '11221504',
    workflow:      '11221504',
    workflow2:     '11221504',
    workflow3:     '11221504',
    landing:       '11221504',
  },

  // ── Vignette Banner zones ──
  vignette: {
    landing:       '',
    leads:         '',
    build:         '',
    host:          '',
    rightpanel:    '',
  },

  // ── Direct Link (SmartLink) zones ──
  smartLink: {
    getStarted:  '',
    findLeads:   '',
    compile:     '',
    goLive:      '',
  },

  // ── Refresh intervals (ms) ──
  refresh: {
    ipp: 30000,
    vignette: 45000,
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
