import React, { useEffect, useRef } from 'react';

interface Props {
  src: string;
  className?: string;
}

export default function HilltopAd({ src, className = '' }: Props) {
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

  return <div ref={ref} className={className} />;
}
