import { useEffect, useRef, useState, useCallback } from "react";

interface RewardedAdProps {
  zoneId: string;
  onComplete: () => void;
  onCancel?: () => void;
  duration?: number;
  label?: string;
}

export default function RewardedAd({ zoneId, onComplete, onCancel, duration = 10, label = "Watch Ad to Continue" }: RewardedAdProps) {
  const adRef = useRef<HTMLDivElement>(null);
  const [seconds, setSeconds] = useState(duration);
  const [ready, setReady] = useState(false);
  const loaded = useRef(false);

  useEffect(() => {
    if (!adRef.current || loaded.current) return;
    loaded.current = true;
    const s = document.createElement("script");
    s.src = "https://quge5.com/88/tag.min.js";
    s.dataset.zone = zoneId;
    s.async = true;
    s.dataset.cfasync = "false";
    adRef.current.appendChild(s);
  }, [zoneId]);

  useEffect(() => {
    if (ready) return;
    const t = setInterval(() => {
      setSeconds((prev) => {
        if (prev <= 1) { clearInterval(t); setReady(true); return 0; }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [ready]);

  const handleContinue = useCallback(() => {
    loaded.current = false;
    onComplete();
  }, [onComplete]);

  return (
    <div className="rw-overlay">
      <div className="rw-card">
        <div className="rw-header">
          <span className="rw-label">{label}</span>
          <span className="rw-timer">{ready ? "Ready" : `${seconds}s`}</span>
        </div>
        <div ref={adRef} className="rw-ad-container" />
        <div className="rw-footer">
          {!ready ? (
            <span className="rw-waiting">Please wait... {seconds} seconds remaining</span>
          ) : (
            <button className="rw-continue" onClick={handleContinue}>
              Continue →
            </button>
          )}
          {onCancel && (
            <button className="rw-cancel" onClick={() => { loaded.current = false; onCancel(); }}>
              Go Back
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
