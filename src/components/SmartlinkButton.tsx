import React from "react";

const SMARTLINK_URL = "https://appointedbewitchbrakes.com/e73dihd2fd?key=c40bffa9fde1048a7b11ba58f337eaa3";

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
