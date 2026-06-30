import React, { useEffect, useRef } from 'react';

interface Props {
  className?: string;
}

export default function HilltopBanner({ className = '' }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const added = useRef(false);

  useEffect(() => {
    if (added.current || !ref.current) return;
    added.current = true;

    const s = document.createElement('script');
    s.settings = {};
    s.src = "//quarrelsomebitter.com/b.XHVosvdcG/l/0wY/Wjcc/Gekm/9/uDZsUNlDk/PwTXc_xFOADmIr3ONXDgUCt/NQzuE-4HMEjScd0MObQA";
    s.async = true;
    s.referrerPolicy = 'no-referrer-when-downgrade' as any;
    ref.current.appendChild(s);
  }, []);

  return <div ref={ref} className={className} />;
}
