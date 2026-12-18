import React from 'react';

interface BrandLogoProps {
  className?: string;
}

/**
 * Bespoke E∞M luxury Ruby-Red monogram logo:
 * Symmetrical crisp white geometric E & M fused around a seamless woven crimson-red infinity (∞) ribbon.
 */
export const BrandLogoEIM: React.FC<BrandLogoProps> = ({ className = 'w-8 h-8' }) => (
  <svg
    viewBox="0 0 120 120"
    className={className}
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-label="E∞M"
  >
    <defs>
      <linearGradient id="eim-bg-red" x1="0" y1="0" x2="120" y2="120" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#1A060A" />
        <stop offset="52%" stopColor="#3B0A14" />
        <stop offset="100%" stopColor="#1F070C" />
      </linearGradient>
      <radialGradient id="eim-glow-red" cx="50%" cy="50%" r="48%">
        <stop offset="0%" stopColor="#EF4444" stopOpacity="0.38" />
        <stop offset="100%" stopColor="#DC2626" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="eim-inf-red" x1="36" y1="45" x2="84" y2="75" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#FF3B3B" />
        <stop offset="50%" stopColor="#EF4444" />
        <stop offset="100%" stopColor="#FB7185" />
      </linearGradient>
    </defs>

    {/* Rounded luxury dark-ruby squircle badge */}
    <rect x="2" y="2" width="116" height="116" rx="26" fill="url(#eim-bg-red)" />
    <rect x="2" y="2" width="116" height="116" rx="26" fill="url(#eim-glow-red)" />
    <rect
      x="6"
      y="6"
      width="108"
      height="108"
      rx="22"
      stroke="#EF4444"
      strokeOpacity="0.42"
      strokeWidth="1.6"
    />

    {/* Subtle ruby top & bottom diamond accents */}
    <path d="M60 24 L63.2 28.5 L60 33 L56.8 28.5 Z" fill="#EF4444" />
    <path d="M60 87 L63.2 91.5 L60 96 L56.8 91.5 Z" fill="#F43F5E" />

    {/* Center Seamless Woven Ruby-Red Infinity Ribbon (∞) */}
    <path
      d="M 60 60 C 54 47, 40 47, 40 60 C 40 73, 54 73, 60 60 C 66 47, 80 47, 80 60 C 80 73, 66 73, 60 60 Z"
      stroke="url(#eim-inf-red)"
      strokeWidth="6.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* Seamless butt-capped under-shadow right at the crossing */}
    <path
      d="M 56.6 55.6 L 63.4 64.4"
      stroke="#23070D"
      strokeWidth="9.8"
      strokeLinecap="butt"
    />
    <path
      d="M 54.6 53.0 C 57.6 57.0, 62.4 63.0, 65.4 67.0"
      stroke="url(#eim-inf-red)"
      strokeWidth="6.2"
      strokeLinecap="round"
    />

    {/* Left Geometric E — crisp pearl white */}
    <path
      d="M 31 43 H 16 V 77 H 31 M 16 60 H 29.5"
      stroke="#FFFFFF"
      strokeWidth="6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />

    {/* Right Geometric M — crisp pearl white */}
    <path
      d="M 88 77 V 43 L 96.5 63 L 105 43 V 77"
      stroke="#FFFFFF"
      strokeWidth="6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);
