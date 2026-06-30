import React, { useEffect, useRef } from 'react';
import { MONETAG_CONFIG } from '../lib/monetag';

interface VignetteBannerProps {
  zoneKey: keyof typeof MONETAG_CONFIG.vignette;
  className?: string;
  stepKey?: string;
}

export default function MonetagVignetteBanner({ zoneKey, className = '', stepKey }: VignetteBannerProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const zoneId = MONETAG_CONFIG.vignette[zoneKey];
    if (!zoneId || !ref.current) return;

    function inject() {
      if (!ref.current) return;
      const old = ref.current.querySelector('script');
      if (old) old.remove();
      const s = document.createElement('script');
      s.textContent = `(function(s){s.dataset.zone='${zoneId}',s.src='https://n6wxm.com/vignette.min.js'})(document.body.appendChild(document.createElement('script')))`;
      ref.current.appendChild(s);
    }

    inject();
  }, [zoneKey, stepKey]);

  return <div ref={ref} className={className} />;
}
