import React, { useEffect, useRef } from 'react';
import { MONETAG_CONFIG, renderInPagePush } from '../lib/monetag';

interface InPagePushProps {
  zoneKey: keyof typeof MONETAG_CONFIG.ipp;
  className?: string;
}

// ── Monetag In-Page Push notification placeholder ──
// Native-style notification shown in-page.
// Refreshes automatically at the interval set in MONETAG_CONFIG.
export default function MonetagInPagePush({ zoneKey, className = '' }: InPagePushProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const uid = `monetag-ipp-${zoneKey}`;

  useEffect(() => {
    const zoneId = MONETAG_CONFIG.ipp[zoneKey];
    if (!zoneId) return;

    const container = containerRef.current;
    if (!container) return;

    // TODO: When zone IDs are configured, uncomment:
    // renderInPagePush(zoneId, uid);
    // The Monetag SDK will inject the ad into this container.

    // Auto-refresh on the configured interval
    const interval = setInterval(() => {
      // re-renderInPagePush(zoneId, uid);
    }, MONETAG_CONFIG.refresh.ipp);

    return () => clearInterval(interval);
  }, [zoneKey]);

  return (
    <div
      id={uid}
      ref={containerRef}
      className={`flex justify-center items-center ${className}`}
      style={{ minHeight: '40px' }}
    />
  );
}
