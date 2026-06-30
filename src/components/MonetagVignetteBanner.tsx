import React, { useEffect, useRef } from 'react';
import { MONETAG_CONFIG } from '../lib/monetag';

interface VignetteBannerProps {
  zoneKey: keyof typeof MONETAG_CONFIG.vignette;
  className?: string;
  stepKey?: string;
}

const zoneLabels: Record<string, string> = {
  landing:    'Landing Page',
  leads:      'Leads / Dashboard / Pick',
  build:      'Build / Practice',
  host:       'Host / Settings / Editor',
  rightpanel: 'Right Panel',
};

export default function MonetagVignetteBanner({ zoneKey, className = '', stepKey }: VignetteBannerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const uid = `monetag-vignette-${zoneKey}-${stepKey || ''}`;
  const label = zoneLabels[zoneKey] || zoneKey;

  useEffect(() => {
    const zoneId = MONETAG_CONFIG.vignette[zoneKey];
    if (!zoneId) return;
  }, [zoneKey, stepKey]);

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
