import React, { useEffect, useRef } from 'react';
import { MONETAG_CONFIG } from '../lib/monetag';

interface InPagePushProps {
  zoneKey: keyof typeof MONETAG_CONFIG.ipp;
  className?: string;
  refreshInterval?: number;
  stepKey?: string;
}

export default function MonetagInPagePush({ zoneKey, className = '', refreshInterval, stepKey }: InPagePushProps) {
  const ref = useRef<HTMLDivElement>(null);
  const interval = refreshInterval || MONETAG_CONFIG.refresh.ipp;

  useEffect(() => {
    const zoneId = MONETAG_CONFIG.ipp[zoneKey];
    if (!zoneId || !ref.current) return;

    function inject() {
      if (!ref.current) return;
      const old = ref.current.querySelector('script');
      if (old) old.remove();
      const s = document.createElement('script');
      s.textContent = `(function(s){s.dataset.zone='${zoneId}',s.src='https://nap5k.com/tag.min.js'})(document.body.appendChild(document.createElement('script')))`;
      ref.current.appendChild(s);
    }

    inject();
    const iv = setInterval(inject, interval);
    return () => clearInterval(iv);
  }, [zoneKey, stepKey, interval]);

  return <div ref={ref} className={className} />;
}
