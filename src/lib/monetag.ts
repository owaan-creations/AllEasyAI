// ──────────────────────────────────────────────
// Ad Network Placeholder Service
// ──────────────────────────────────────────────
// Replace with your chosen ad network's config.
// ──────────────────────────────────────────────

export const MONETAG_CONFIG = {
  // ── HilltopAds Zones ──
  // Popunder ke ilawa saare formats
  hilltop: {
    bannerDesktop:  '7182745',  // MultiTag: Banner 300x250
    inpagePush:     '',         // MultiTag: In-page Push
    bannerMobile:   '',         // Banner 300x100
    videoSlider:    '',         // Video Slider
    videoVast:      '',         // Video VAST 3.0
  },

  // Refresh intervals (ms)
  refresh: {
    ipp: 30000,
    vignette: 45000,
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

export function navigateSmartLink(_zoneId: string): void {}
