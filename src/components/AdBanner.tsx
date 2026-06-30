import React, { useEffect, useRef, useState } from 'react';

interface AdBannerProps {
  unitType: 'smartlink' | 'socialbar' | 'native' | 'medium' | 'skyscraper' | 'mobile' | 'leaderboard';
  className?: string;
}

let adCounter = 0;

export default function AdBanner({ unitType, className = '' }: AdBannerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const idRef = useRef<string>(`ad-${unitType}-${++adCounter}`);

  const smartlinkUrl = "https://appointedbewitchbrakes.com/e73dihd2fd?key=c40bffa9fde1048a7b11ba58f337eaa3";

  useEffect(() => {
    if (unitType === 'socialbar') {
      const scriptId = 'adsterra-social-bar';
      if (!document.getElementById(scriptId)) {
        const script = document.createElement('script');
        script.id = scriptId;
        script.src = 'https://appointedbewitchbrakes.com/84/1a/d6/841ad669fdf20330a9f22c6ac2903412.js';
        script.async = true;
        document.head.appendChild(script);
      }
      return;
    }

    if (unitType === 'smartlink') return;

    const container = containerRef.current;
    if (!container) return;
    container.innerHTML = '';

    const uid = idRef.current;

    if (unitType === 'native') {
      const nativeScript = document.createElement('script');
      nativeScript.src = `https://appointedbewitchbrakes.com/d58e8a16d75012d5baec95555a7d31c8/invoke.js`;
      nativeScript.async = true;
      nativeScript.setAttribute('data-cfasync', 'false');
      container.appendChild(nativeScript);
      const targetDiv = document.createElement('div');
      targetDiv.id = `container-d58e8a16d75012d5baec95555a7d31c8`;
      container.appendChild(targetDiv);
      return;
    }

    const configs: Record<string, { key: string; height: number; width: number }> = {
      medium:     { key: 'fa13d4ab7e97e3032993ee22781fe39b', height: 250, width: 300 },
      skyscraper: { key: 'a2331d8509ee2c7de939b5c069361c34', height: 300, width: 160 },
      leaderboard:{ key: '458eee7a6c7237f86103c2a966dddba4', height: 90,  width: 728 },
      mobile:     { key: '5e7329d96f1d717892e003332344c472', height: 50,  width: 320 },
    };

    const cfg = configs[unitType];
    if (!cfg) return;

    const opts = document.createElement('script');
    opts.type = 'text/javascript';
    opts.innerHTML = `atOptions = { 'key' : '${cfg.key}', 'format' : 'iframe', 'height' : ${cfg.height}, 'width' : ${cfg.width}, 'params' : {} };`;
    container.appendChild(opts);

    const script = document.createElement('script');
    script.type = 'text/javascript';
    script.src = `https://appointedbewitchbrakes.com/${cfg.key}/invoke.js`;
    container.appendChild(script);

  }, [unitType]);

  if (unitType === 'socialbar') return null;

  if (unitType === 'smartlink') {
    return (
      <a
        href={smartlinkUrl}
        target="_blank"
        rel="noopener noreferrer"
        className={`block w-full rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 transition-colors text-center py-2 px-3 ${className}`}
      >
        <span className="text-[10px] text-slate-400 font-medium">Sponsored</span>
      </a>
    );
  }

  const dims: Record<string, { w: string; h: string }> = {
    medium:     { w: '300px', h: '250px' },
    skyscraper: { w: '160px', h: '300px' },
    leaderboard:{ w: '100%',  h: '90px' },
    mobile:     { w: '320px', h: '50px' },
    native:     { w: '100%',  h: 'auto' },
  };
  const d = dims[unitType] || { w: 'auto', h: 'auto' };

  return (
    <div
      ref={containerRef}
      className={`flex justify-center items-center overflow-hidden ${className}`}
      style={{ width: d.w, minHeight: d.h }}
    />
  );
}
