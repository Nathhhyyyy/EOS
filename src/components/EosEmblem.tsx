import React from 'react';

export const EosEmblem: React.FC<{ size?: number }> = ({ size = 40 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 64 64"
    aria-label="EOS Philippine Chess emblem"
    style={{ flexShrink: 0 }}
  >
    <circle cx="32" cy="32" r="30" fill="#18274a" stroke="#e8b62c" strokeWidth="2.5" />
    <path d="M 32 2 A 30 30 0 0 1 62 32 L 32 32 Z" fill="#c8323b" />
    <path d="M 32 2 A 30 30 0 0 0 2 32 L 32 32 Z" fill="#2c4fa8" />
    <circle cx="32" cy="32" r="20" fill="#ffffff" stroke="#18274a" strokeWidth="2" />
    <circle cx="32" cy="32" r="14" fill="#0f6a3b" />
    <text
      x="32"
      y="36"
      textAnchor="middle"
      fill="#f8fafc"
      fontSize="11.5"
      fontWeight="900"
      fontFamily="Inter, sans-serif"
      letterSpacing="0.5"
    >
      EOS
    </text>
  </svg>
);

export const KristelAvatar: React.FC<{ size?: number }> = ({ size = 38 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 48 48"
    aria-label="Kristel AI avatar"
    style={{ flexShrink: 0 }}
  >
    <defs>
      <linearGradient id="kristelGrad" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#2c4fa8" />
        <stop offset="100%" stopColor="#13814a" />
      </linearGradient>
    </defs>
    <circle cx="24" cy="24" r="22" fill="url(#kristelGrad)" stroke="#e8b62c" strokeWidth="2" />
    <circle cx="24" cy="18" r="7" fill="#fdf6e9" />
    <path d="M 12 38 C 12 30, 36 30, 36 38" fill="#fdf6e9" />
    <circle cx="37" cy="11" r="6" fill="#0e131b" stroke="#e8b62c" strokeWidth="1.5" />
    <text
      x="37"
      y="14"
      textAnchor="middle"
      fill="#e8b62c"
      fontSize="7"
      fontWeight="800"
      fontFamily="JetBrains Mono, monospace"
    >
      AI
    </text>
  </svg>
);
