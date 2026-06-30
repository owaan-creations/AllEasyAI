import React, { useEffect, useRef } from 'react';
import { MONETAG_CONFIG, renderVignette } from '../lib/monetag';

interface VignetteBannerProps {
  zoneKey: keyof typeof MONETAG_CONFIG.vignette;
  className?: string;
}

// ── Monetag Vignette Banner placeholder ──
// Native banner with header, description, CTA + close button.
// Rendering is handled by the Monetag SDK injected into the container.
export default function MonetagVignetteBanner({ zoneKey, className = '' }: VignetteBannerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const uid = `monetag-vignette-${zoneKey}`;

  useEffect(() => {
    const zoneId = MONETAG_CONFIG.vignette[zoneKey];
    if (!zoneId) return;

    const container = containerRef.current;
    if (!container) return;

    // TODO: When zone IDs are configured, uncomment:
    // renderVignette(zoneId, uid);
    // The Monetag SDK will inject the ad into this container.
  }, [zoneKey]);

  return (
    <div
      id={uid}
      ref={containerRef}
      className={`flex justify-center items-center overflow-hidden ${className}`}
      style={{ minHeight: '90px' }}
    />
  );
}
