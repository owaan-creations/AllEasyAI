import React, { useEffect, useRef, useState } from 'react';

interface Props {
  src: string;
  className?: string;
  stepKey?: string;
  refreshInterval?: number; // ms, default 30s
}

export default function HilltopAd({ src, className = '', stepKey, refreshInterval = 30000 }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [key, setKey] = useState(0);

  // Refresh on step change
  useEffect(() => {
    setKey(k => k + 1);
  }, [stepKey]);

  // Auto-refresh at interval
  useEffect(() => {
    const id = setInterval(() => setKey(k => k + 1), refreshInterval);
    return () => clearInterval(id);
  }, [refreshInterval]);

  // Inject script
  useEffect(() => {
    if (!ref.current) return;
    const s = document.createElement('script');
    (s as any).settings = {};
    s.src = src;
    s.async = true;
    s.referrerPolicy = 'no-referrer-when-downgrade' as any;
    ref.current.appendChild(s);
    return () => {
      if (s.parentNode) s.parentNode.removeChild(s);
    };
  }, [src, key]);

  return <div ref={ref} className={className} />;
}
