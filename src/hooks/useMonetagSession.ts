import { useEffect, useRef, useState, useCallback } from 'react';
import { startSession, getSession, trackImpression, trackSmartLinkClick, MONETAG_CONFIG } from '../lib/monetag';
import type { AppStep } from '../types';

// ── Session metrics exposed to UI (for debug / analytics panel) ──
export interface SessionMetrics {
  impressions: number;
  stepImpressions: Record<string, number>;
  smartLinkClicks: number;
  sessionDuration: number;
}

export function useMonetagSession() {
  const [metrics, setMetrics] = useState<SessionMetrics>({
    impressions: 0,
    stepImpressions: {},
    smartLinkClicks: 0,
    sessionDuration: 0,
  });

  const sessionRef = useRef(startSession());
  const currentStepRef = useRef<AppStep>('dashboard');

  // ── Track a new impression for the current step ──
  const logImpression = useCallback((step?: AppStep) => {
    const s = getSession();
    if (!s) return;
    const stepKey = step || currentStepRef.current;
    trackImpression(stepKey);
    setMetrics({
      impressions: s.impressions,
      stepImpressions: { ...s.stepImpressions },
      smartLinkClicks: s.smartLinkClicks,
      sessionDuration: Date.now() - s.startTime,
    });
  }, []);

  // ── Track a SmartLink high-CPM click ──
  const logSmartLinkClick = useCallback(() => {
    trackSmartLinkClick();
    const s = getSession();
    if (!s) return;
    setMetrics({
      impressions: s.impressions,
      stepImpressions: { ...s.stepImpressions },
      smartLinkClicks: s.smartLinkClicks,
      sessionDuration: Date.now() - s.startTime,
    });
  }, []);

  // ── Update current step ──
  const setStep = useCallback((step: AppStep) => {
    currentStepRef.current = step;
  }, []);

  // ── Auto-refresh In-Page Push on interval per step ──
  const refreshIpp = useCallback(() => {
    logImpression();
  }, [logImpression]);

  // ── Auto-refresh Vignette on longer interval ──
  const refreshVignette = useCallback(() => {
    logImpression();
  }, [logImpression]);

  return {
    metrics,
    logImpression,
    logSmartLinkClick,
    setStep,
    refreshIpp,
    refreshVignette,
  };
}
