import React, { useEffect, useRef, useState } from "react";

const BANNER_320x50_CODE = `<iframe src="https://www.effectivecpmnetwork.com/d52ntwinu?key=db505f4387f195703e7c3985ca3b36a8" width="320" height="50" frameborder="0" scrolling="no" style="border:0;"></iframe>`;

export default function StickyBanner() {
  const ref = useRef<HTMLDivElement>(null);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 768);
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  useEffect(() => {
    if (!ref.current || !isMobile) return;
    ref.current.innerHTML = "";
    const wrapper = document.createElement("div");
    wrapper.innerHTML = BANNER_320x50_CODE;
    ref.current.appendChild(wrapper);
  }, [isMobile]);

  if (!isMobile) return null;

  return (
    <div className="sticky-banner-bottom">
      <div className="sticky-banner-label">Advertisement</div>
      <div ref={ref} />
    </div>
  );
}
