import React, { useEffect, useRef } from "react";

interface AdBannerProps {
  code: string;
  label?: string;
  className?: string;
  style?: React.CSSProperties;
}

export default function AdBanner({ code, label = "Advertisement", className = "", style }: AdBannerProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current || !code) return;
    containerRef.current.innerHTML = "";
    const wrapper = document.createElement("div");
    wrapper.innerHTML = code;
    containerRef.current.appendChild(wrapper);
    const scripts = containerRef.current.querySelectorAll("script");
    scripts.forEach((old) => {
      const s = document.createElement("script");
      if (old.src) s.src = old.src;
      if (old.textContent) s.textContent = old.textContent;
      if (old.async) s.async = true;
      if (old.dataset) Object.entries(old.dataset).forEach(([k, v]) => (s.dataset[k] = v));
      old.replaceWith(s);
    });
  }, [code]);

  if (!code) return null;

  return (
    <div className={`ad-banner-wrapper ${className}`} style={style}>
      <div className="ad-banner-label">{label}</div>
      <div ref={containerRef} className="ad-banner-container" />
    </div>
  );
}
