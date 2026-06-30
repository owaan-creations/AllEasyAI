import React, { useEffect, useRef } from 'react';

interface Props {
  src: string;
  className?: string;
  halfSize?: boolean;
}

export default function HilltopAd({ src, className = '', halfSize }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const added = useRef(false);

  useEffect(() => {
    if (added.current || !ref.current) return;
    added.current = true;

    const s = document.createElement('script');
    (s as any).settings = {};
    s.src = src;
    s.async = true;
    s.referrerPolicy = 'no-referrer-when-downgrade' as any;
    ref.current.appendChild(s);
  }, []);

  return (
    <div className={className} style={halfSize ? { transform: 'scale(0.5)', transformOrigin: 'top left', width: '50%', height: 'auto' } : undefined}>
      <div ref={ref} />
    </div>
  );
}
