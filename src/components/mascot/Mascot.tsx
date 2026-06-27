interface MascotProps {
  size?: number;
  className?: string;
  mood?: "happy" | "wave" | "think" | "idle";
}

export default function Mascot({ size = 80, className = "", mood = "happy" }: MascotProps) {

  return (
    <div className={`relative inline-flex items-center justify-center ${className}`} style={{ width: size, height: size }}>
      <svg viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg" width={size} height={size}>
        {/* Body */}
        <ellipse cx="60" cy="68" rx="35" ry="38" fill="#f0eef5" stroke="#d4d0e8" strokeWidth="1.5" />

        {/* Head */}
        <circle cx="60" cy="42" r="26" fill="#f8f7fc" stroke="#d4d0e8" strokeWidth="1.5" />

        {/* Eyes */}
        <circle cx="50" cy="40" r="4" fill="#1a1a2e" />
        <circle cx="70" cy="40" r="4" fill="#1a1a2e" />
        <circle cx="51.5" cy="38.5" r="1.5" fill="white" />
        <circle cx="71.5" cy="38.5" r="1.5" fill="white" />

        {/* Mouth */}
        <path d="M52 50 Q60 56 68 50" stroke="#1a1a2e" strokeWidth="1.5" fill="none" strokeLinecap="round" />

        {/* Antenna */}
        <line x1="60" y1="16" x2="60" y2="8" stroke="#d4d0e8" strokeWidth="1.5" strokeLinecap="round" />
        <circle cx="60" cy="6" r="3" fill="#6c5ce7" />

        {/* Arms */}
        <ellipse cx="28" cy="65" rx="8" ry="5" fill="#f0eef5" stroke="#d4d0e8" strokeWidth="1.5" transform="rotate(-15 28 65)" />
        <ellipse cx="92" cy="65" rx="8" ry="5" fill="#f0eef5" stroke="#d4d0e8" strokeWidth="1.5" transform="rotate(15 92 65)" />

        {/* Feet */}
        <ellipse cx="45" cy="102" rx="10" ry="5" fill="#f0eef5" stroke="#d4d0e8" strokeWidth="1.5" />
        <ellipse cx="75" cy="102" rx="10" ry="5" fill="#f0eef5" stroke="#d4d0e8" strokeWidth="1.5" />

        {/* Chest detail */}
        <circle cx="60" cy="70" r="5" fill="#6c5ce7" opacity="0.15" />
        <circle cx="60" cy="70" r="2" fill="#6c5ce7" opacity="0.4" />
      </svg>
    </div>
  );
}
