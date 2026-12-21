import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Gamepad2,
  Globe,
  Home,
  LogIn,
  Palette,
  Search,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import { BOT_ROSTER, BotId } from '../engine/bots';
import { PieceStyle } from './PieceArt';

interface CommandItem {
  id: string;
  group: string;
  label: string;
  hint?: string;
  icon: React.ReactNode;
  run: () => void;
}

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  onNavigate: (page: 'home' | 'play' | 'tournaments' | 'learn' | 'stats') => void;
  onPlayBot: (botId: BotId) => void;
  onOpenTheme: () => void;
  onOpenAuth: () => void;
  pieceStyle: PieceStyle;
  onTogglePieceStyle: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  open,
  onClose,
  onNavigate,
  onPlayBot,
  onOpenTheme,
  onOpenAuth,
  pieceStyle,
  onTogglePieceStyle,
}) => {
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (open) setQuery('');
  }, [open]);

  const commands = useMemo<CommandItem[]>(() => {
    const nav: CommandItem[] = [
      {
        id: 'nav-home',
        group: 'Navigate',
        label: 'Home Hub',
        hint: 'Bento overview',
        icon: <Home size={15} />,
        run: () => onNavigate('home'),
      },
      {
        id: 'nav-play',
        group: 'Navigate',
        label: 'Play Arena',
        hint: 'Active board',
        icon: <Gamepad2 size={15} />,
        run: () => onNavigate('play'),
      },
      {
        id: 'nav-tourney',
        group: 'Navigate',
        label: 'Online Arena & Tournaments',
        hint: 'Live 1v1 & brackets',
        icon: <Globe size={15} />,
        run: () => onNavigate('tournaments'),
      },
      {
        id: 'nav-learn',
        group: 'Navigate',
        label: 'Academy Lessons',
        hint: 'All 7 pieces',
        icon: <BookOpen size={15} />,
        run: () => onNavigate('learn'),
      },
      {
        id: 'nav-stats',
        group: 'Navigate',
        label: 'Player Profile & Ranks',
        hint: 'Elo & history',
        icon: <User size={15} />,
        run: () => onNavigate('stats'),
      },
    ];

    const bots: CommandItem[] = BOT_ROSTER.map((b) => ({
      id: `bot-${b.id}`,
      group: 'Challenge AI',
      label: `Play vs ${b.name}`,
      hint: `${b.rating} · ${b.rankLabel}`,
      icon: <Sparkles size={15} color={b.accentColor} />,
      run: () => onPlayBot(b.id),
    }));

    const prefs: CommandItem[] = [
      {
        id: 'pref-pieces',
        group: 'Preferences',
        label: `Switch Pieces to ${pieceStyle === 'figurine' ? 'Classic Discs' : 'Sculpted Forms'}`,
        hint: 'Board style',
        icon: <Gamepad2 size={15} />,
        run: onTogglePieceStyle,
      },
      {
        id: 'pref-theme',
        group: 'Preferences',
        label: 'Change Blue Theme',
        hint: 'Midnight / Glacier / Weave',
        icon: <Palette size={15} />,
        run: onOpenTheme,
      },
      {
        id: 'pref-auth',
        group: 'Account',
        label: 'Log In / Sign Up',
        hint: 'Online rating & tourneys',
        icon: <LogIn size={15} />,
        run: onOpenAuth,
      },
    ];

    return [...nav, ...bots, ...prefs];
  }, [onNavigate, onPlayBot, onOpenTheme, onOpenAuth, pieceStyle, onTogglePieceStyle]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return commands;
    return commands.filter(
      (c) =>
        c.label.toLowerCase().includes(q) ||
        c.group.toLowerCase().includes(q) ||
        (c.hint?.toLowerCase().includes(q) ?? false)
    );
  }, [commands, query]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Quick command hub"
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 70,
        background: 'rgba(2, 6, 18, 0.72)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'center',
        padding: '10vh 16px 16px',
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="eos-glass"
        style={{
          width: '100%',
          maxWidth: '500px',
          borderRadius: '18px',
          overflow: 'hidden',
          boxShadow: 'var(--shadow)',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            padding: '12px 14px',
            borderBottom: '1px solid var(--border)',
          }}
        >
          <Search size={16} color="var(--text-muted)" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') onClose();
              if (e.key === 'Enter' && filtered[0]) {
                filtered[0].run();
                onClose();
              }
            }}
            placeholder="Jump to bot, tournament, lesson, or setting…"
            style={{
              flex: 1,
              background: 'transparent',
              border: 'none',
              color: 'var(--text)',
              fontSize: '0.92rem',
              outline: 'none',
            }}
          />
          <button
            onClick={onClose}
            aria-label="Close quick jump"
            style={{
              background: 'var(--bg-elev)',
              border: '1px solid var(--border)',
              borderRadius: '7px',
              width: '26px',
              height: '26px',
              display: 'grid',
              placeItems: 'center',
              color: 'var(--text-muted)',
            }}
          >
            <X size={14} />
          </button>
        </div>

        <div style={{ maxHeight: '340px', overflowY: 'auto', padding: '8px' }}>
          {filtered.length === 0 ? (
            <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.84rem' }}>
              No matching actions.
            </div>
          ) : (
            filtered.map((item) => (
              <button
                key={item.id}
                onClick={() => {
                  item.run();
                  onClose();
                }}
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '10px',
                  padding: '9px 11px',
                  borderRadius: '10px',
                  border: 'none',
                  background: 'transparent',
                  color: 'var(--text)',
                  textAlign: 'left',
                  fontSize: '0.86rem',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = 'var(--bg-card-hover)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = 'transparent';
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <span style={{ color: 'var(--gold)', display: 'grid', placeItems: 'center' }}>
                    {item.icon}
                  </span>
                  <span style={{ fontWeight: 600 }}>{item.label}</span>
                </div>
                <span className="mono" style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                  {item.hint ?? item.group}
                </span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
