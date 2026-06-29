import React, { useEffect, useRef } from 'react';

interface IframeSandboxProps {
  html: string;
  className?: string;
  title?: string;
}

export default function IframeSandbox({ html, className = '', title = 'Site Preview' }: IframeSandboxProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    const iframe = iframeRef.current;
    if (!iframe) return;

    // Direct write to the sandboxed iframe to guarantee absolute compatibility with relative paths and custom dynamic CDN modules
    const doc = iframe.contentDocument || iframe.contentWindow?.document;
    if (!doc) return;

    doc.open();
    doc.write(html);
    doc.close();
  }, [html]);

  return (
    <iframe
      ref={iframeRef}
      title={title}
      className={`w-full h-full bg-white border-0 ${className}`}
      sandbox="allow-scripts allow-popups allow-forms allow-same-origin"
    />
  );
}
