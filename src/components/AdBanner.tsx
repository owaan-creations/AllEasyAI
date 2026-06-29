import React, { useEffect, useRef, useState } from 'react';

interface AdBannerProps {
  unitType: 'smartlink' | 'socialbar' | 'native' | 'medium' | 'skyscraper' | 'mobile' | 'leaderboard';
  className?: string;
}

export default function AdBanner({ unitType, className = '' }: AdBannerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [adLoaded, setAdLoaded] = useState(false);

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

    const container = containerRef.current;
    if (!container) return;
    container.innerHTML = '';

    const script = document.createElement('script');
    script.type = 'text/javascript';

    if (unitType === 'medium') {
      const opts = document.createElement('script');
      opts.type = 'text/javascript';
      opts.innerHTML = `atOptions = { 'key' : 'fa13d4ab7e97e3032993ee22781fe39b', 'format' : 'iframe', 'height' : 250, 'width' : 300, 'params' : {} };`;
      container.appendChild(opts);
      script.src = 'https://appointedbewitchbrakes.com/fa13d4ab7e97e3032993ee22781fe39b/invoke.js';
    } else if (unitType === 'skyscraper') {
      const opts = document.createElement('script');
      opts.type = 'text/javascript';
      opts.innerHTML = `atOptions = { 'key' : 'a2331d8509ee2c7de939b5c069361c34', 'format' : 'iframe', 'height' : 300, 'width' : 160, 'params' : {} };`;
      container.appendChild(opts);
      script.src = 'https://appointedbewitchbrakes.com/a2331d8509ee2c7de939b5c069361c34/invoke.js';
    } else if (unitType === 'leaderboard') {
      const opts = document.createElement('script');
      opts.type = 'text/javascript';
      opts.innerHTML = `atOptions = { 'key' : '458eee7a6c7237f86103c2a966dddba4', 'format' : 'iframe', 'height' : 90, 'width' : 728, 'params' : {} };`;
      container.appendChild(opts);
      script.src = 'https://appointedbewitchbrakes.com/458eee7a6c7237f86103c2a966dddba4/invoke.js';
    } else if (unitType === 'mobile') {
      const opts = document.createElement('script');
      opts.type = 'text/javascript';
      opts.innerHTML = `atOptions = { 'key' : '5e7329d96f1d717892e003332344c472', 'format' : 'iframe', 'height' : 50, 'width' : 320, 'params' : {} };`;
      container.appendChild(opts);
      script.src = 'https://appointedbewitchbrakes.com/5e7329d96f1d717892e003332344c472/invoke.js';
    } else if (unitType === 'native') {
      const nativeScript = document.createElement('script');
      nativeScript.src = 'https://appointedbewitchbrakes.com/d58e8a16d75012d5baec95555a7d31c8/invoke.js';
      nativeScript.async = true;
      nativeScript.setAttribute('data-cfasync', 'false');
      container.appendChild(nativeScript);
      const targetDiv = document.createElement('div');
      targetDiv.id = 'container-d58e8a16d75012d5baec95555a7d31c8';
      container.appendChild(targetDiv);
      setAdLoaded(true);
      return;
    } else {
      return;
    }

    container.appendChild(script);

    const check = setTimeout(() => {
      const hasIframe = container.getElementsByTagName('iframe').length > 0;
      if (hasIframe) setAdLoaded(true);
    }, 3000);

    return () => clearTimeout(check);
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
    medium: { w: '300px', h: '250px' },
    skyscraper: { w: '160px', h: '300px' },
    leaderboard: { w: '100%', h: '90px' },
    mobile: { w: '320px', h: '50px' },
    native: { w: '100%', h: 'auto' },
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
