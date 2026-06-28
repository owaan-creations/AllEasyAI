import { useEffect, useRef } from "react";

export default function TextAd({ zoneId }: { zoneId: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const loaded = useRef(false);

  useEffect(() => {
    if (!ref.current || loaded.current) return;
    loaded.current = true;
    const s = document.createElement("script");
    s.src = "https://quge5.com/88/tag.min.js";
    s.dataset.zone = zoneId;
    s.async = true;
    s.dataset.cfasync = "false";
    ref.current.appendChild(s);
  }, [zoneId]);

  return (
    <div className="text-ad">
      <span className="text-ad-label">Advertisement</span>
      <div ref={ref} className="text-ad-content" />
    </div>
  );
}
