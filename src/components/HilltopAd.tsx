import React, { useEffect, useRef } from 'react';

interface Props {
  src: string;
  className?: string;
  stepKey?: string;
}

export default function HilltopAd({ src, className = '', stepKey }: Props) {
  const ref = useRef<HTMLDivElement>(null);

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
  }, [src, stepKey]);

  return <div ref={ref} className={className} />;
}
