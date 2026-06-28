import { useEffect, useRef, useState } from "react";

const BANNER_ADS = [
  { zoneId: "11212939", label: "In-Page Push" },
  { zoneId: "11212940", label: "Vignette" },
  { zoneId: "254341", label: "Sponsored" },
];

export default function StickyBanner() {
  const ref = useRef<HTMLDivElement>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!ref.current || loaded) return;
    setLoaded(true);

    const zone = BANNER_ADS[Math.floor(Math.random() * BANNER_ADS.length)];
    const s = document.createElement("script");
    s.src = "https://quge5.com/88/tag.min.js";
    s.dataset.zone = zone.zoneId;
    s.async = true;
    s.dataset.cfasync = "false";
    ref.current.appendChild(s);
  }, [loaded]);

  return (
    <div className="sticky-banner" ref={ref}>
      <span className="sticky-banner-label">Sponsored</span>
    </div>
  );
}
