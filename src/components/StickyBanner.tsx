import React, { useEffect, useRef, useState } from "react";

const BANNER_320x50_CODE = `<script>atOptions={'key':'5e7329d96f1d717892e003332344c472','format':'iframe','height':50,'width':320,'params':{}}</script><script src="https://appointedbewitchbrakes.com/5e7329d96f1d717892e003332344c472/invoke.js"></script>`;

export default function StickyBanner() {
  const ref = useRef<HTMLDivElement>(null);
  const [isMobile, setIsMobile] = useState(false);
  const loadedRef = useRef(false);

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 768);
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  useEffect(() => {
    if (!ref.current || !isMobile || loadedRef.current) return;
    loadedRef.current = true;
    ref.current.innerHTML = "";
    const wrapper = document.createElement("div");
    wrapper.innerHTML = BANNER_320x50_CODE;
    ref.current.appendChild(wrapper);
    const scripts = ref.current.querySelectorAll("script");
    scripts.forEach((old) => {
      const s = document.createElement("script");
      if (old.src) s.src = old.src;
      if (old.textContent) s.textContent = old.textContent;
      if (old.async) s.async = true;
      old.replaceWith(s);
    });
  }, [isMobile]);

  if (!isMobile) return null;

  return (
    <div className="sticky-banner-bottom">
      <div className="sticky-banner-label">Advertisement</div>
      <div ref={ref} />
    </div>
  );
}
