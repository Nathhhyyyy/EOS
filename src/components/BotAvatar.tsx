import React from 'react';
import { BotId, getBotById } from '../engine/bots';

const USER_AVATAR_THEMES = [
  { bg: 'linear-gradient(135deg, #c8323b, #e8b62c)', label: 'Supremo Crimson' },
  { bg: 'linear-gradient(135deg, #2c4fa8, #38bdf8)', label: 'Manila Bay' },
  { bg: 'linear-gradient(135deg, #13814a, #81b64c)', label: 'Emerald Felt' },
  { bg: 'linear-gradient(135deg, #7c3aed, #ec4899)', label: 'Aurora Tactician' },
  { bg: 'linear-gradient(135deg, #d97706, #b45309)', label: 'Kamagong Gold' },
  { bg: 'linear-gradient(135deg, #0f766e, #2dd4bf)', label: 'Cordillera Jade' },
];

export const USER_AVATAR_COUNT = USER_AVATAR_THEMES.length;

export const UserAvatarBadge: React.FC<{
  name: string;
  avatarId?: number;
  isGuest?: boolean;
  size?: number;
}> = ({ name, avatarId = 0, isGuest = true, size = 34 }) => {
  const theme = USER_AVATAR_THEMES[avatarId % USER_AVATAR_THEMES.length];
  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: Math.round(size * 0.28),
        background: isGuest
          ? 'linear-gradient(135deg, #4b5563, #1f2937)'
          : theme.bg,
        border: '1.5px solid rgba(255,255,255,0.28)',
        color: '#ffffff',
        display: 'grid',
        placeItems: 'center',
        fontWeight: 900,
        fontSize: Math.round(size * 0.42),
        flexShrink: 0,
      }}
    >
      {name.slice(0, 1).toUpperCase()}
    </div>
  );
};

export const BotAvatar: React.FC<{ botId: BotId; size?: number }> = ({
  botId,
  size = 40,
}) => {
  const bot = getBotById(botId);

  const palettes: Record<BotId, { c1: string; c2: string; hair: string; accessory: string }> = {
    tala: { c1: '#059669', c2: '#34d399', hair: '#1f2937', accessory: '#fde047' },
    marco: { c1: '#ea580c', c2: '#fb923c', hair: '#18181b', accessory: '#fef3c7' },
    kristel: { c1: '#2c4fa8', c2: '#13814a', hair: '#1e1b4b', accessory: '#e8b62c' },
    sinta: { c1: '#7e22ce', c2: '#c084fc', hair: '#2e1065', accessory: '#f5d0fe' },
    rafael: { c1: '#be123c', c2: '#f43f5e', hair: '#111827', accessory: '#fecdd3' },
    datu: { c1: '#92400e', c2: '#ebb938', hair: '#1c1917', accessory: '#fef08a' },
  };

  const pal = palettes[botId];
  const gradId = `bot-grad-${botId}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      aria-label={`${bot.name} AI avatar`}
      style={{ flexShrink: 0 }}
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={pal.c1} />
          <stop offset="100%" stopColor={pal.c2} />
        </linearGradient>
      </defs>
      <circle cx="24" cy="24" r="22" fill={`url(#${gradId})`} stroke={pal.accessory} strokeWidth="2" />
      {/* Shoulders */}
      <path d="M 11 40 C 11 30, 37 30, 37 40" fill="#fdf6e9" />
      {/* Head */}
      <circle cx="24" cy="19" r="7.2" fill="#fdf6e9" />
      {/* Distinct Silhouette Accent */}
      {botId === 'datu' && (
        <path d="M 16 13 L 19 8 L 24 11 L 29 8 L 32 13 Z" fill="#ebb938" stroke="#78350f" strokeWidth="1" />
      )}
      {botId === 'rafael' && (
        <path d="M 17 17 L 31 17 L 29 12 L 19 12 Z" fill={pal.hair} />
      )}
      {botId === 'kristel' && (
        <path d="M 16.5 18 C 16.5 11, 31.5 11, 31.5 18 C 29 14, 19 14, 16.5 18 Z" fill={pal.hair} />
      )}
      {botId === 'sinta' && (
        <circle cx="24" cy="11.5" r="3" fill={pal.hair} />
      )}
      {botId === 'marco' && (
        <path d="M 17 15 L 24 10 L 31 15" fill="none" stroke={pal.accessory} strokeWidth="2.4" strokeLinecap="round" />
      )}
      {botId === 'tala' && (
        <circle cx="30" cy="13" r="2.4" fill={pal.accessory} />
      )}
      {/* AI Chip */}
      <rect x="29" y="4" width="15" height="11" rx="5.5" fill="#14161a" stroke={pal.accessory} strokeWidth="1.2" />
      <text
        x="36.5"
        y="12"
        textAnchor="middle"
        fill={pal.accessory}
        fontSize="6.6"
        fontWeight="900"
        fontFamily="JetBrains Mono, monospace"
      >
        AI
      </text>
    </svg>
  );
};
