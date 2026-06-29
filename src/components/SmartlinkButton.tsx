import React from "react";

const SMARTLINK_URL = "https://www.effectivecpmnetwork.com/d52ntwinu?key=6bed8f253ecaf9340d6aa615b850e584";

interface SmartlinkButtonProps {
  children: React.ReactNode;
  onClick?: () => void;
  className?: string;
  disabled?: boolean;
  style?: React.CSSProperties;
}

export default function SmartlinkButton({ children, onClick, className = "", disabled = false, style }: SmartlinkButtonProps) {
  function handleClick() {
    window.open(SMARTLINK_URL, "_blank", "noopener,noreferrer,width=800,height=600");
    onClick?.();
  }

  return (
    <button className={className} onClick={handleClick} disabled={disabled} style={style}>
      {children}
    </button>
  );
}
