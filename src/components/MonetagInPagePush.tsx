import React, { useEffect, useRef } from 'react';
import { MONETAG_CONFIG, renderInPagePush } from '../lib/monetag';

interface InPagePushProps {
  zoneKey: keyof typeof MONETAG_CONFIG.ipp;
  className?: string;
}

const zoneLabels: Record<string, string> = {
  sidebar:  'Sidebar',
  workflow: 'Right Panel',
  landing:  'Landing Page',
};

export default function MonetagInPagePush({ zoneKey, className = '' }: InPagePushProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const uid = `monetag-ipp-${zoneKey}`;
  const label = zoneLabels[zoneKey] || zoneKey;

  useEffect(() => {
    const zoneId = MONETAG_CONFIG.ipp[zoneKey];
    if (!zoneId) return;

    const container = containerRef.current;
    if (!container) return;

    // TODO: When zone IDs are configured, uncomment:
    // renderInPagePush(zoneId, uid);
    // The Monetag SDK will inject the ad into this container.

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
    >
      <div
        className="w-full border-2 border-dashed border-sky-400/60 bg-sky-50/80 rounded-lg flex flex-col items-center justify-center text-center select-none"
        style={{ minHeight: '60px' }}
      >
        <span className="text-[9px] font-black text-sky-600 uppercase tracking-widest leading-tight">
          📢 MONETAG AD
        </span>
        <span className="text-[8px] text-sky-500 font-mono mt-0.5 leading-tight">
          In-Page Push — {label} <span className="text-sky-400">(refreshes 30s)</span>
        </span>
      </div>
    </div>
  );
}
