import React, { useEffect, useRef } from 'react';
import { MONETAG_CONFIG, renderVignette } from '../lib/monetag';

interface VignetteBannerProps {
  zoneKey: keyof typeof MONETAG_CONFIG.vignette;
  className?: string;
}

const zoneLabels: Record<string, string> = {
  landing: 'Landing Page',
  leads:   'Leads / Dashboard / Pick',
  build:   'Build / Practice',
  host:    'Host / Settings / Editor',
};

export default function MonetagVignetteBanner({ zoneKey, className = '' }: VignetteBannerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const uid = `monetag-vignette-${zoneKey}`;
  const label = zoneLabels[zoneKey] || zoneKey;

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
      className={`flex justify-center items-center ${className}`}
    >
      <div
        className="w-full border-2 border-dashed border-amber-400/60 bg-amber-50/80 rounded-xl flex flex-col items-center justify-center text-center select-none"
        style={{ minHeight: '90px' }}
      >
        <span className="text-[10px] font-black text-amber-600 uppercase tracking-widest leading-tight">
          📢 MONETAG AD
        </span>
        <span className="text-[9px] text-amber-500 font-mono mt-0.5 leading-tight">
          Vignette Banner — {label}
        </span>
      </div>
    </div>
  );
}
