import React, { useEffect, useState, useRef } from 'react';
import { MONETAG_CONFIG } from '../lib/monetag';
import { X } from 'lucide-react';

interface VignetteBannerProps {
  zoneKey: keyof typeof MONETAG_CONFIG.vignette;
  className?: string;
  variant?: 'native' | 'interstitial';
  stepKey?: string;
}

const zoneLabels: Record<string, string> = {
  landing:    'Landing Page',
  leads:      'Leads / Dashboard / Pick',
  build:      'Build / Practice',
  host:       'Host / Settings / Editor',
  rightpanel: 'Right Panel',
};

export default function MonetagVignetteBanner({ zoneKey, className = '', variant = 'native', stepKey }: VignetteBannerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(variant !== 'interstitial');
  const uid = `monetag-vignette-${zoneKey}-${stepKey || ''}`;
  const label = zoneLabels[zoneKey] || zoneKey;

  useEffect(() => {
    if (variant === 'interstitial') {
      setVisible(false);
      const timer = setTimeout(() => setVisible(true), 3000);
      const hide = setTimeout(() => setVisible(false), 10000);
      return () => { clearTimeout(timer); clearTimeout(hide); };
    }
  }, [zoneKey, stepKey, variant]);

  useEffect(() => {
    if (!visible) return;
    const zoneId = MONETAG_CONFIG.vignette[zoneKey];
    if (!zoneId) return;
  }, [zoneKey, stepKey, visible]);

  if (variant === 'interstitial' && visible) {
    return (
      <div className="fixed inset-0 z-[60] flex items-start justify-center pt-16 px-4 pointer-events-none">
        <div className="w-full max-w-sm pointer-events-auto animate-slide-down">
          <div className="bg-white border-2 border-dashed border-amber-400/60 rounded-2xl shadow-2xl p-5 relative">
            <button
              onClick={() => setVisible(false)}
              className="absolute top-2 right-2 p-1 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 transition-all"
            >
              <X className="h-3.5 w-3.5" />
            </button>
            <div className="flex flex-col items-center justify-center text-center py-3">
              <span className="text-[10px] font-black text-amber-600 uppercase tracking-widest">
                📢 SPONSORED
              </span>
              <span className="text-[9px] text-amber-500 font-mono mt-1 leading-tight">
                Vignette Interstitial — {label}
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  }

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
