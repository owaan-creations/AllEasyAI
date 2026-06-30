import React from 'react';
import { MONETAG_CONFIG, navigateSmartLink } from '../lib/monetag';

interface SmartLinkButtonProps {
  zoneKey: keyof typeof MONETAG_CONFIG.smartLink;
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
  disabled?: boolean;
}

// ── High-CPM SmartLink button wrapper ──
// Wraps major CTA buttons. On click, fires the SmartLink redirect
// (same tab) then calls the original onClick handler.
// Remove the redirect line when you configure actual zone IDs.
export default function MonetagSmartLinkButton({
  zoneKey,
  children,
  className = '',
  onClick,
  disabled = false,
}: SmartLinkButtonProps) {
  const handleClick = () => {
    const zoneId = MONETAG_CONFIG.smartLink[zoneKey];
    if (zoneId) {
      // TODO: Uncomment when zone IDs are configured
      // navigateSmartLink(zoneId);
    }
    onClick?.();
  };

  return (
    <button
      onClick={handleClick}
      disabled={disabled}
      className={className}
    >
      {children}
    </button>
  );
}
