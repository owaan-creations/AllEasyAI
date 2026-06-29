import React, { useEffect, useRef, useState } from 'react';

interface AdBannerProps {
  unitType: 'smartlink' | 'socialbar' | 'native' | 'medium' | 'skyscraper' | 'mobile' | 'leaderboard';
  className?: string;
}

export default function AdBanner({ unitType, className = '' }: AdBannerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [adBlocked, setAdBlocked] = useState(false);

  // High-yielding Smartlink URL
  const smartlinkUrl = "https://appointedbewitchbrakes.com/e73dihd2fd?key=c40bffa9fde1048a7b11ba58f337eaa3";

  useEffect(() => {
    if (unitType === 'socialbar') {
      // Inject global social bar once if not present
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

    // Clear previous children
    container.innerHTML = '';

    const scriptDiv = document.createElement('div');
    const script = document.createElement('script');
    script.type = 'text/javascript';

    let hasScript = true;

    if (unitType === 'medium') {
      // 300x250 Medium Rectangle
      const optionsScript = document.createElement('script');
      optionsScript.type = 'text/javascript';
      optionsScript.innerHTML = `
        atOptions = {
          'key' : 'fa13d4ab7e97e3032993ee22781fe39b',
          'format' : 'iframe',
          'height' : 250,
          'width' : 300,
          'params' : {}
        };
      `;
      container.appendChild(optionsScript);
      script.src = 'https://appointedbewitchbrakes.com/fa13d4ab7e97e3032993ee22781fe39b/invoke.js';
    } else if (unitType === 'skyscraper') {
      // 160x300 Wide Skyscraper
      const optionsScript = document.createElement('script');
      optionsScript.type = 'text/javascript';
      optionsScript.innerHTML = `
        atOptions = {
          'key' : 'a2331d8509ee2c7de939b5c069361c34',
          'format' : 'iframe',
          'height' : 300,
          'width' : 160,
          'params' : {}
        };
      `;
      container.appendChild(optionsScript);
      script.src = 'https://appointedbewitchbrakes.com/a2331d8509ee2c7de939b5c069361c34/invoke.js';
    } else if (unitType === 'leaderboard') {
      // 728x90 Desktop Leaderboard
      const optionsScript = document.createElement('script');
      optionsScript.type = 'text/javascript';
      optionsScript.innerHTML = `
        atOptions = {
          'key' : '458eee7a6c7237f86103c2a966dddba4',
          'format' : 'iframe',
          'height' : 90,
          'width' : 728,
          'params' : {}
        };
      `;
      container.appendChild(optionsScript);
      script.src = 'https://appointedbewitchbrakes.com/458eee7a6c7237f86103c2a966dddba4/invoke.js';
    } else if (unitType === 'mobile') {
      // 320x50 Sticky Mobile Bottom
      const optionsScript = document.createElement('script');
      optionsScript.type = 'text/javascript';
      optionsScript.innerHTML = `
        atOptions = {
          'key' : '5e7329d96f1d717892e003332344c472',
          'format' : 'iframe',
          'height' : 50,
          'width' : 320,
          'params' : {}
        };
      `;
      container.appendChild(optionsScript);
      script.src = 'https://appointedbewitchbrakes.com/5e7329d96f1d717892e003332344c472/invoke.js';
    } else if (unitType === 'native') {
      // Native Recommendation Grid
      script.src = 'https://appointedbewitchbrakes.com/d58e8a16d75012d5baec95555a7d31c8/invoke.js';
      script.async = true;
      script.setAttribute('data-cfasync', 'false');
      
      const targetDiv = document.createElement('div');
      targetDiv.id = 'container-d58e8a16d75012d5baec95555a7d31c8';
      container.appendChild(targetDiv);
    } else {
      hasScript = false;
    }

    if (hasScript) {
      script.onerror = () => {
        setAdBlocked(true);
      };
      // Try to append script
      try {
        container.appendChild(script);
      } catch (err) {
        setAdBlocked(true);
      }
    }

    // Set a timeout to detect if ad script actually created an iframe, otherwise fall back
    const checkTimeout = setTimeout(() => {
      const hasIframe = container.getElementsByTagName('iframe').length > 0;
      const hasContainerFilled = container.innerHTML.length > 100;
      const hasScriptTags = container.getElementsByTagName('script').length > 1;
      if (!hasIframe && !hasContainerFilled && !hasScriptTags && hasScript) {
        setAdBlocked(true);
      }
    }, 4000);

    return () => {
      clearTimeout(checkTimeout);
    };
  }, [unitType]);

  // Smartlink unit always renders directly
  if (unitType === 'smartlink') {
    return (
      <a
        href={smartlinkUrl}
        target="_blank"
        rel="noopener noreferrer referrer"
        className={`group relative block w-full p-5 rounded-xl border border-indigo-200 bg-gradient-to-r from-indigo-500 to-purple-600 text-white font-medium hover:opacity-95 transition-all text-center ${className}`}
      >
        <span className="block font-bold text-base">⚡ Unlock Premium Sourcing & Free Host Credentials</span>
        <span className="block text-xs text-indigo-100 mt-1">Free instant activation for AllEasy.ai users. Click here to open sponsors offer.</span>
      </a>
    );
  }

  // When ad script fails to load, show smartlink fallback in the same dimensions
  if (adBlocked) {
    if (unitType === 'medium') {
      return (
        <a href={smartlinkUrl} target="_blank" rel="noopener noreferrer" className={`group relative block w-[300px] h-[250px] p-5 rounded-xl border border-slate-200 bg-gradient-to-br from-indigo-50 to-white shadow-xs overflow-hidden flex flex-col justify-between text-left hover:border-indigo-300 transition-all ${className}`}>
          <div className="absolute top-0 right-0 bg-indigo-500 text-[10px] text-white font-semibold uppercase tracking-wider px-2 py-0.5 rounded-bl-lg">Sponsor Offer</div>
          <div className="pt-2">
            <h4 className="font-bold text-slate-900 text-sm leading-tight group-hover:text-indigo-600 transition-colors">Claim Unlimited High-Speed Server Hosting</h4>
            <p className="text-xs text-slate-600 mt-2 leading-relaxed">Activate zero-configuration, lightning-fast hosting for all your local business websites. Absolutely free this month!</p>
          </div>
          <div className="flex items-center justify-between mt-auto">
            <span className="text-[11px] text-indigo-500 font-mono font-semibold">🎁 Activate Free Code →</span>
            <div className="h-8 w-8 rounded-full bg-indigo-50 flex items-center justify-center group-hover:bg-indigo-500 group-hover:text-white transition-all text-indigo-600">⚡</div>
          </div>
        </a>
      );
    }
    if (unitType === 'skyscraper') {
      return (
        <a href={smartlinkUrl} target="_blank" rel="noopener noreferrer" className={`group relative block w-[160px] h-[300px] p-4 rounded-xl border border-slate-200 bg-gradient-to-b from-slate-50 to-white shadow-xs overflow-hidden flex flex-col justify-between text-left hover:border-indigo-300 transition-all ${className}`}>
          <div className="absolute top-0 left-0 right-0 text-center bg-indigo-100 text-indigo-700 text-[9px] font-bold py-0.5">PARTNER ADS</div>
          <div className="pt-4 flex-1 flex flex-col justify-center">
            <h4 className="font-bold text-slate-900 text-xs text-center leading-snug group-hover:text-indigo-600 transition-colors">Boost Traffic by 450% Live</h4>
            <p className="text-[10px] text-slate-500 mt-3 text-center leading-normal">Get premium SEO templates and local maps boosting scripts to secure client trust instantly.</p>
          </div>
          <div className="w-full bg-indigo-600 text-white text-center text-[10px] font-bold py-2 rounded-lg group-hover:bg-indigo-700 transition-all">Get Sourcing Tools</div>
        </a>
      );
    }
    if (unitType === 'leaderboard') {
      return (
        <a href={smartlinkUrl} target="_blank" rel="noopener noreferrer" className={`group relative block w-full max-w-[728px] h-[90px] p-4 rounded-xl border border-emerald-100 bg-gradient-to-r from-emerald-50 via-white to-emerald-50 hover:border-emerald-300 transition-all ${className}`}>
          <div className="absolute top-1 right-2 bg-emerald-600 text-[8px] text-white font-bold uppercase tracking-widest px-1.5 py-0.2 rounded">Hot Promo</div>
          <div className="flex items-center justify-between h-full">
            <div className="text-left max-w-[75%]">
              <h4 className="font-bold text-emerald-900 text-sm leading-tight group-hover:text-emerald-700 transition-colors">Receive $500 Free Google Ads Credit</h4>
              <p className="text-xs text-slate-600 mt-0.5 hidden sm:block">Drive immediate leads and hot phone calls directly to your new client's live landing page. Zero setup required.</p>
            </div>
            <div className="bg-emerald-600 text-white px-4 py-2 rounded-lg text-xs font-bold shrink-0 hover:bg-emerald-700 transition-all">Claim Credits</div>
          </div>
        </a>
      );
    }
    if (unitType === 'mobile') {
      return (
        <a href={smartlinkUrl} target="_blank" rel="noopener noreferrer" className={`fixed bottom-0 left-0 right-0 z-50 h-[50px] w-full bg-indigo-600 text-white flex items-center justify-between px-4 hover:bg-indigo-700 transition-all shadow-lg ${className}`}>
          <div className="flex items-center gap-2">
            <span className="animate-ping h-2.5 w-2.5 rounded-full bg-emerald-400 absolute inline-flex"></span>
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 relative inline-flex"></span>
            <span className="text-xs font-bold leading-none">FREE Domain Coupon Available! Click to claim now.</span>
          </div>
          <div className="bg-white text-indigo-700 px-3 py-1 rounded-md text-xs font-bold">Get Now</div>
        </a>
      );
    }
    // Native fallback
    return (
      <a href={smartlinkUrl} target="_blank" rel="noopener noreferrer" className={`group relative block w-full max-w-[300px] h-[250px] p-5 rounded-xl border border-slate-200 bg-gradient-to-br from-indigo-50 to-white shadow-xs overflow-hidden flex flex-col justify-between text-left hover:border-indigo-300 transition-all ${className}`}>
        <div className="absolute top-0 right-0 bg-emerald-500 text-[10px] text-white font-semibold uppercase tracking-wider px-2 py-0.5 rounded-bl-lg">Sponsored</div>
        <div className="pt-2">
          <h4 className="font-bold text-slate-900 text-sm leading-tight group-hover:text-indigo-600 transition-colors">Grow Your Business Online — Free Tools Inside</h4>
          <p className="text-xs text-slate-600 mt-2 leading-relaxed">Build a stunning website for your local business. Free hosting, free domain, zero setup.</p>
        </div>
        <div className="mt-auto text-[11px] text-indigo-500 font-semibold">Learn More →</div>
      </a>
    );
  }

  return (
    <div 
      ref={containerRef} 
      className={`flex justify-center items-center overflow-hidden transition-all ${className}`}
      style={{
        width: unitType === 'medium' ? '300px' : unitType === 'skyscraper' ? '160px' : unitType === 'leaderboard' ? '728px' : unitType === 'mobile' ? '320px' : 'auto',
        height: unitType === 'medium' ? '250px' : unitType === 'skyscraper' ? '300px' : unitType === 'leaderboard' ? '90px' : unitType === 'mobile' ? '50px' : 'auto',
      }}
    />
  );
}
