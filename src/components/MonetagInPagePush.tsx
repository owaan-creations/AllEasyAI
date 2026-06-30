import React, { useEffect, useRef } from 'react';
import { MONETAG_CONFIG } from '../lib/monetag';

interface InPagePushProps {
  zoneKey: keyof typeof MONETAG_CONFIG.ipp;
  className?: string;
  refreshInterval?: number;
  stepKey?: string;
}

const zoneLabels: Record<string, string> = {
  sidebar:     'Sidebar',
  workflow:    'Right Panel Top',
  workflow2:   'Right Panel Mid',
  workflow3:   'Right Panel Bottom',
  landing:     'Landing Page',
};

export default function MonetagInPagePush({ zoneKey, className = '', refreshInterval, stepKey }: InPagePushProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const uid = `monetag-ipp-${zoneKey}-${stepKey || ''}`;
  const label = zoneLabels[zoneKey] || zoneKey;
  const interval = refreshInterval || MONETAG_CONFIG.refresh.ipp;

  useEffect(() => {
    const zoneId = MONETAG_CONFIG.ipp[zoneKey];
    if (!zoneId) return;

    const container = containerRef.current;
    if (!container) return;

    container.innerHTML = '';

    const iv = setInterval(() => {
      if (container) {
        container.innerHTML = '';
      }
    }, interval);

    return () => clearInterval(iv);
  }, [zoneKey, stepKey, interval]);

  return (
    <div
      id={uid}
      ref={containerRef}
      className={`flex justify-center items-center ${className}`}
    >
      <div
        className="w-full border-2 border-dashed border-sky-400/60 bg-sky-50/80 rounded-lg flex flex-col items-center justify-center text-center select-none"
        style={{ minHeight: '60px' }}
      >
        <span className="text-[9px] font-black text-sky-600 uppercase tracking-widest leading-tight">
          📢 MONETAG AD
        </span>
        <span className="text-[8px] text-sky-500 font-mono mt-0.5 leading-tight">
          In-Page Push — {label}
        </span>
      </div>
    </div>
  );
}
