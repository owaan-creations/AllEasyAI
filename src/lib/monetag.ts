// ──────────────────────────────────────────────
// Ad Network Placeholder Service
// ──────────────────────────────────────────────
// Replace with your chosen ad network's config.
// ──────────────────────────────────────────────

export const MONETAG_CONFIG = {
  // ── In-Page Push (IPP) zones ──
  ipp: {
    sidebar:       '11222047',
    workflow:      '11222047',
    workflow2:     '11222047',
    workflow3:     '11222047',
    landing:       '11222047',
  },
  // ── Vignette Banner zones ──
  vignette: {
    landing:       '11222049',
    leads:         '11222049',
    build:         '11222049',
    host:          '11222049',
    rightpanel:    '11222049',
  },
  // ── Direct Link (SmartLink) zones ──
  smartLink: {
    getStarted:  '11222050',
    findLeads:   '11222050',
    compile:     '11222050',
    goLive:      '11222050',
  },
  // Refresh intervals (ms) — faster for more impressions
  refresh: {
    ipp: 15000,
    vignette: 20000,
  },
};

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

export function initMonetag(): void {}

export function renderInPagePush(_zoneId: string, _containerId: string): void {}

export function renderVignette(_zoneId: string, _containerId: string): void {}

export function navigateSmartLink(zoneId: string): void {
  window.open(`https://omg10.com/4/${zoneId}`, '_blank');
}
