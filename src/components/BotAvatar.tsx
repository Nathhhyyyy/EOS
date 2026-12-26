import React, { useEffect, useState } from 'react';
import {
  getCachedRemoteAvatarUrl,
  getCustomAvatarUrl,
  subscribeRemoteAvatar,
} from '../engine/auth';
import { BotId, getBotById } from '../engine/bots';

const CUTE_CHARACTERS = [
  {
    name: 'Tala Cat',
    bg1: '#8b5cf6',
    bg2: '#6d28d9',
    fur: '#fed7aa',
    inner: '#fb923c',
    cheeks: '#f472b6',
    kind: 'cat' as const,
  },
  {
    name: 'Sky Bunny',
    bg1: '#0ea5e9',
    bg2: '#0369a1',
    fur: '#f8fafc',
    inner: '#f9a8d4',
    cheeks: '#fb7185',
    kind: 'bunny' as const,
  },
  {
    name: 'Mochi Pup',
    bg1: '#3b82f6',
    bg2: '#1d4ed8',
    fur: '#fde68a',
    inner: '#f59e0b',
    cheeks: '#fda4af',
    kind: 'pup' as const,
  },
  {
    name: 'Panda Tactician',
    bg1: '#10b981',
    bg2: '#047857',
    fur: '#ffffff',
    inner: '#1e293b',
    cheeks: '#fda4af',
    kind: 'panda' as const,
  },
  {
    name: 'Ember Fox',
    bg1: '#f97316',
    bg2: '#c2410c',
    fur: '#fdba74',
    inner: '#fffbeb',
    cheeks: '#fb7185',
    kind: 'fox' as const,
  },
  {
    name: 'Bituin Owl',
    bg1: '#06b6d4',
    bg2: '#1e40af',
    fur: '#bae6fd',
    inner: '#38bdf8',
    cheeks: '#f472b6',
    kind: 'owl' as const,
  },
];

export const USER_AVATAR_COUNT = CUTE_CHARACTERS.length;

export const UserAvatarBadge: React.FC<{
  name: string;
  userId?: string;
  avatarId?: number;
  avatarUrl?: string | null;
  isGuest?: boolean;
  size?: number;
}> = ({ name, userId, avatarId = 0, avatarUrl, isGuest = false, size = 34 }) => {
  const [, setTick] = useState(0);

  useEffect(() => {
    if (!userId || avatarUrl !== undefined) return;
    return subscribeRemoteAvatar(userId, () => setTick((n) => n + 1));
  }, [userId, avatarUrl]);

  const cachedRemote = userId ? getCachedRemoteAvatarUrl(userId) : undefined;
  const customSrc =
    avatarUrl !== undefined
      ? avatarUrl
      : cachedRemote !== undefined
        ? cachedRemote
        : getCustomAvatarUrl(userId);

  if (customSrc) {
    return (
      <img
        src={customSrc}
        alt={name}
        width={size}
        height={size}
        style={{
          width: size,
          height: size,
          borderRadius: '999px',
          objectFit: 'cover',
          border: '1.8px solid rgba(148, 197, 255, 0.55)',
          boxShadow: '0 2px 8px rgba(0,0,0,0.28)',
          flexShrink: 0,
          display: 'block',
        }}
      />
    );
  }

  const idx = isGuest ? 0 : Math.abs(avatarId) % CUTE_CHARACTERS.length;
  const char = CUTE_CHARACTERS[idx];
  const gradId = `cute-av-${idx}-${size}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      aria-label={`${name} avatar (${char.name})`}
      style={{
        flexShrink: 0,
        borderRadius: '999px',
        boxShadow: '0 2px 8px rgba(0,0,0,0.26)',
        display: 'block',
      }}
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={char.bg1} />
          <stop offset="100%" stopColor={char.bg2} />
        </linearGradient>
      </defs>

      <circle cx="24" cy="24" r="23" fill={`url(#${gradId})`} stroke="rgba(255,255,255,0.42)" strokeWidth="2" />

      {/* Ears / Silhouette Top */}
      {char.kind === 'pup' && (
        <>
          <ellipse cx="13" cy="24" rx="4.5" ry="8.5" transform="rotate(14 13 24)" fill={char.inner} />
          <ellipse cx="35" cy="24" rx="4.5" ry="8.5" transform="rotate(-14 35 24)" fill={char.inner} />
        </>
      )}
      {char.kind === 'bunny' && (
        <>
          <ellipse cx="17.5" cy="12" rx="4" ry="9" transform="rotate(-10 17.5 12)" fill={char.fur} />
          <ellipse cx="17.5" cy="12" rx="2" ry="5.5" transform="rotate(-10 17.5 12)" fill={char.inner} />
          <ellipse cx="30.5" cy="12" rx="4" ry="9" transform="rotate(10 30.5 12)" fill={char.fur} />
          <ellipse cx="30.5" cy="12" rx="2" ry="5.5" transform="rotate(10 30.5 12)" fill={char.inner} />
        </>
      )}
      {(char.kind === 'cat' || char.kind === 'fox') && (
        <>
          <polygon points="11,22 14,9 22,16" fill={char.fur} />
          <polygon points="37,22 34,9 26,16" fill={char.fur} />
          <polygon points="13.5,19 15,12 20,16.5" fill={char.inner} />
          <polygon points="34.5,19 33,12 28,16.5" fill={char.inner} />
        </>
      )}
      {char.kind === 'panda' && (
        <>
          <circle cx="13.5" cy="14.5" r="5" fill={char.inner} />
          <circle cx="34.5" cy="14.5" r="5" fill={char.inner} />
        </>
      )}
      {char.kind === 'owl' && (
        <>
          <polygon points="12,17 15,10 21,15" fill={char.inner} />
          <polygon points="36,17 33,10 27,15" fill={char.inner} />
        </>
      )}

      {/* Shoulders */}
      <path d="M 10 43 C 11 33, 37 33, 38 43" fill="rgba(255,255,255,0.2)" />

      {/* Cute Face Base */}
      <ellipse cx="24" cy="26.5" rx="13" ry="11.5" fill={char.fur} />

      {/* Panda Eye Patches */}
      {char.kind === 'panda' && (
        <>
          <ellipse cx="18.5" cy="25.5" rx="3.8" ry="4.4" transform="rotate(-14 18.5 25.5)" fill={char.inner} />
          <ellipse cx="29.5" cy="25.5" rx="3.8" ry="4.4" transform="rotate(14 29.5 25.5)" fill={char.inner} />
        </>
      )}

      {/* Fox White Snout Mask */}
      {char.kind === 'fox' && (
        <path d="M 12 28 Q 24 22 36 28 Q 34 38 24 38 Q 14 38 12 28 Z" fill={char.inner} />
      )}

      {/* Owl Brow & Eyes */}
      {char.kind === 'owl' && (
        <>
          <circle cx="18.5" cy="25.5" r="5" fill="#ffffff" />
          <circle cx="29.5" cy="25.5" r="5" fill="#ffffff" />
          <polygon points="22,28.5 26,28.5 24,32" fill="#f59e0b" />
        </>
      )}

      {/* Sparkling Cute Eyes */}
      <circle cx="18.5" cy="25.5" r={char.kind === 'owl' ? 2.6 : 2.5} fill={char.kind === 'panda' ? '#ffffff' : '#0f172a'} />
      <circle cx="29.5" cy="25.5" r={char.kind === 'owl' ? 2.6 : 2.5} fill={char.kind === 'panda' ? '#ffffff' : '#0f172a'} />
      <circle cx="19.3" cy="24.6" r="0.95" fill={char.kind === 'panda' ? '#0f172a' : '#ffffff'} />
      <circle cx="30.3" cy="24.6" r="0.95" fill={char.kind === 'panda' ? '#0f172a' : '#ffffff'} />

      {/* Rosy Cheeks */}
      <ellipse cx="14.2" cy="29.8" rx="2.5" ry="1.4" fill={char.cheeks} opacity="0.72" />
      <ellipse cx="33.8" cy="29.8" rx="2.5" ry="1.4" fill={char.cheeks} opacity="0.72" />

      {/* Cute Nose + Smile */}
      {char.kind !== 'owl' && (
        <>
          <ellipse cx="24" cy="28.7" rx="2" ry="1.35" fill="#1e293b" />
          <path
            d="M 21.5 31.2 Q 24 33.4 26.5 31.2"
            fill="none"
            stroke="#1e293b"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </>
      )}
    </svg>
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
      <path d="M 11 40 C 11 30, 37 30, 37 40" fill="#fdf6e9" />
      <circle cx="24" cy="19" r="7.2" fill="#fdf6e9" />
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
