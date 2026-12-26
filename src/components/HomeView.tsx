import React, { useMemo, useState } from 'react';
import {
  ChevronRight,
  Crown,
  Edit3,
  Globe,
  GraduationCap,
  Palette,
  Plus,
  Sparkles,
  Trophy,
  Users,
  Check,
} from 'lucide-react';
import { getRankForRating } from '../engine/auth';
import { BoardSkinId, getBoardSkin } from '../engine/boardThemes';
import { BOT_ROSTER, BotId, getBotById } from '../engine/bots';
import { createInitialPieces } from '../engine/eos';
import { KRISTEL_TIERS, KristelLevel } from '../engine/kristel';
import { OnlineRoom } from '../engine/onlineRooms';
import { TournamentEvent } from '../engine/tournaments';
import { isOnlineConfigured } from '../lib/supabase';
import { BotAvatar } from './BotAvatar';
import { EosBoard } from './EosBoard';
import { PieceStyle } from './PieceArt';

export interface GuestStats {
  gamesPlayed: number;
  wins: number;
  draws: number;
  losses: number;
}

interface HomeViewProps {
  playerId: string;
  playerName: string;
  isGuest: boolean;
  playerRating: number;
  onChangeGuestName: (name: string) => void;
  stats: GuestStats;
  selectedBotId: BotId;
  onSelectBotId: (botId: BotId) => void;
  kristelLevel: KristelLevel;
  onSelectKristelLevel: (level: KristelLevel) => void;
  pieceStyle: PieceStyle;
  boardSkin: BoardSkinId;
  onChangePieceStyle: (style: PieceStyle) => void;
  onOpenBoardSkins: () => void;
  onlineRooms: OnlineRoom[];
  tournaments: TournamentEvent[];
  onOpenOnlineLobby: (tab?: 'rooms' | 'tournaments' | 'leaderboard') => void;
  onQuickHostOnline: (minutes: number, increment: number) => void;
  onJoinOnlineRoom: (room: OnlineRoom) => void;
  onPlayVsBot: () => void;
  onPlayPassAndPlay: () => void;
  onOpenLearn: () => void;
  onOpenProfile: () => void;
  onOpenAuth: () => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  playerId,
  playerName,
  isGuest,
  playerRating,
  onChangeGuestName,
  stats,
  selectedBotId,
  onSelectBotId,
  kristelLevel,
  onSelectKristelLevel,
  pieceStyle,
  boardSkin,
  onChangePieceStyle,
  onOpenBoardSkins,
  onlineRooms,
  tournaments,
  onOpenOnlineLobby,
  onQuickHostOnline,
  onJoinOnlineRoom,
  onPlayVsBot,
  onPlayPassAndPlay,
  onOpenLearn,
  onOpenProfile,
  onOpenAuth,
}) => {
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState(playerName);

  const commitName = () => {
    const trimmed = draftName.trim();
    if (trimmed.length >= 2) {
      onChangeGuestName(trimmed.slice(0, 20));
    } else {
      setDraftName(playerName);
    }
    setEditingName(false);
  };

  const activeBot = getBotById(selectedBotId);
  const currentRank = getRankForRating(playerRating);
  const skin = getBoardSkin(boardSkin);
  const waitingRooms = onlineRooms.filter((r) => r.status === 'waiting');
  const liveRooms = onlineRooms.filter((r) => r.status === 'playing');
  const openTournaments = tournaments.filter((t) => t.status !== 'completed');

  const previewPieces = useMemo(() => createInitialPieces(), []);
  const emptySet = useMemo(() => new Set<number>(), []);
  const emptyStrSet = useMemo(() => new Set<string>(), []);

  return (
    <div
      className="eos-fade-up"
      style={{
        maxWidth: '1120px',
        margin: '0 auto',
        padding: '22px 16px 46px',
        display: 'flex',
        flexDirection: 'column',
        gap: '18px',
      }}
    >
      {/* MAIN STAGE: LIVE SHOWCASE BOARD (LEFT) + SPATIOUS MODE LAUNCHER (RIGHT) */}
      <div className="eos-home-grid">
        {/* Left: Alive Tactile Board Showcase */}
        <section
          className="eos-glass"
          style={{
            borderRadius: '22px',
            padding: '20px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: '14px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span className="eos-live-dot" />
              <span style={{ fontSize: '0.86rem', fontWeight: 700, color: 'var(--text)' }}>
                {isOnlineConfigured ? 'Global Servers Online' : 'Arena Ready'}
              </span>
              {(waitingRooms.length > 0 || liveRooms.length > 0) && (
                <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                  · {waitingRooms.length} open · {liveRooms.length} playing
                </span>
              )}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <button
                onClick={onOpenBoardSkins}
                className="eos-pill-btn"
                style={{ padding: '7px 12px', fontSize: '0.8rem', minHeight: '36px' }}
              >
                <Palette size={14} color="var(--accent-bright)" />
                <span>{skin.name}</span>
              </button>
              <button
                onClick={() => onChangePieceStyle(pieceStyle === 'figurine' ? 'disc' : 'figurine')}
                className="eos-pill-btn"
                style={{ padding: '7px 12px', fontSize: '0.8rem', minHeight: '36px' }}
              >
                {pieceStyle === 'figurine' ? 'Sculpted' : 'Disc'}
              </button>
            </div>
          </div>

          <div
            onClick={() => onOpenOnlineLobby('rooms')}
            role="button"
            tabIndex={0}
            aria-label="Open Online Arena"
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onOpenOnlineLobby('rooms');
              }
            }}
            style={{
              position: 'relative',
              borderRadius: '16px',
              overflow: 'hidden',
              cursor: 'pointer',
              border: '1px solid var(--border-strong)',
              boxShadow: 'var(--shadow)',
            }}
          >
            <EosBoard
              pieces={previewPieces}
              selectedPieceId={null}
              lastMove={null}
              attackKeys={emptySet}
              advanceKeys={emptySet}
              capturableTargetIds={emptyStrSet}
              pieceStyle={pieceStyle}
              boardSkin={boardSkin}
              showLabels={false}
              enablePinchZoom={false}
              interactive={false}
            />
            <div
              style={{
                position: 'absolute',
                left: '14px',
                bottom: '14px',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                padding: '9px 15px',
                borderRadius: '12px',
                background: 'rgba(7, 13, 25, 0.86)',
                backdropFilter: 'blur(8px)',
                border: '1px solid rgba(148, 197, 255, 0.28)',
                color: '#f8fafc',
                fontSize: '0.86rem',
                fontWeight: 700,
              }}
            >
              <span>111 Circles · Ranged Diagonal Captures</span>
              <ChevronRight size={16} color="#38bdf8" />
            </div>
          </div>
        </section>

        {/* Right: Clean, High-Contrast Mode Launcher */}
        <section
          className="eos-glass"
          style={{
            borderRadius: '22px',
            padding: '24px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: '18px',
          }}
        >
          {/* Identity Bar */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap' }}>
            <div>
              <h1 style={{ margin: 0, fontSize: 'clamp(1.65rem, 2.8vw, 2.2rem)', fontWeight: 800, lineHeight: 1.08 }}>
                Play EOS Chess
              </h1>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '5px', fontSize: '0.9rem', color: 'var(--text-muted)' }}>
                {isGuest && editingName ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      commitName();
                    }}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                  >
                    <input
                      value={draftName}
                      onChange={(e) => setDraftName(e.target.value)}
                      maxLength={20}
                      autoFocus
                      style={{
                        background: 'var(--bg-elev)',
                        color: 'var(--text)',
                        border: '1px solid var(--accent)',
                        borderRadius: '8px',
                        padding: '5px 10px',
                        fontSize: '0.88rem',
                        width: '145px',
                        outline: 'none',
                      }}
                    />
                    <button
                      type="submit"
                      aria-label="Save name"
                      className="eos-cta-primary"
                      style={{ borderRadius: '8px', width: '32px', height: '32px', display: 'grid', placeItems: 'center' }}
                    >
                      <Check size={14} />
                    </button>
                  </form>
                ) : (
                  <>
                    <span>Welcome, <strong style={{ color: 'var(--text)' }}>{playerName}</strong></span>
                    {isGuest ? (
                      <button
                        onClick={() => {
                          setDraftName(playerName);
                          setEditingName(true);
                        }}
                        aria-label="Edit guest name"
                        style={{ background: 'transparent', border: 'none', color: 'var(--text-muted)', padding: '4px', display: 'grid', placeItems: 'center' }}
                      >
                        <Edit3 size={14} />
                      </button>
                    ) : (
                      <span className="mono" style={{ color: 'var(--emerald-bright)', fontWeight: 700 }}>
                        · {playerRating} ({currentRank.title})
                      </span>
                    )}
                  </>
                )}
              </div>
            </div>

            {isGuest && (
              <button
                onClick={onOpenAuth}
                className="eos-pill-btn"
                style={{ padding: '9px 14px', minHeight: '40px', fontSize: '0.85rem', color: 'var(--gold)' }}
              >
                Sign In
              </button>
            )}
          </div>

          {/* 4 Big Tactile Mode Cards */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <button
              onClick={() => onOpenOnlineLobby('rooms')}
              className="eos-mode-card is-primary"
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                <div
                  style={{
                    width: '44px',
                    height: '44px',
                    borderRadius: '12px',
                    background: 'rgba(255,255,255,0.16)',
                    display: 'grid',
                    placeItems: 'center',
                    flexShrink: 0,
                  }}
                >
                  <Globe size={22} color="#ffffff" />
                </div>
                <div>
                  <div style={{ fontSize: '1.06rem', fontWeight: 800 }}>Play Online</div>
                  <div style={{ fontSize: '0.84rem', opacity: 0.9 }}>
                    {waitingRooms.length > 0
                      ? `${waitingRooms.length} open table${waitingRooms.length === 1 ? '' : 's'} waiting now`
                      : 'Challenge real players in rated 1v1 matches'}
                  </div>
                </div>
              </div>
              <ChevronRight size={20} />
            </button>

            <button
              onClick={onPlayVsBot}
              className="eos-mode-card"
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                <BotAvatar botId={activeBot.id} size={44} />
                <div>
                  <div style={{ fontSize: '1rem', fontWeight: 800 }}>Play vs {activeBot.name}</div>
                  <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                    Sparring AI · {activeBot.rating} Elo · Works offline
                  </div>
                </div>
              </div>
              <ChevronRight size={19} color="var(--text-muted)" />
            </button>

            <button
              onClick={() => onOpenOnlineLobby('tournaments')}
              className="eos-mode-card"
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                <div
                  style={{
                    width: '44px',
                    height: '44px',
                    borderRadius: '12px',
                    background: 'var(--gold-soft)',
                    display: 'grid',
                    placeItems: 'center',
                    flexShrink: 0,
                  }}
                >
                  <Trophy size={21} color="var(--gold)" />
                </div>
                <div>
                  <div style={{ fontSize: '1rem', fontWeight: 800 }}>Tournaments</div>
                  <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                    {openTournaments.length > 0
                      ? `${openTournaments.length} active Swiss & Knockout bracket${openTournaments.length === 1 ? '' : 's'}`
                      : 'Host Swiss or Knockout brackets with friends'}
                  </div>
                </div>
              </div>
              <ChevronRight size={19} color="var(--text-muted)" />
            </button>

            <button
              onClick={onOpenLearn}
              className="eos-mode-card"
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                <div
                  style={{
                    width: '44px',
                    height: '44px',
                    borderRadius: '12px',
                    background: 'var(--emerald-soft)',
                    display: 'grid',
                    placeItems: 'center',
                    flexShrink: 0,
                  }}
                >
                  <GraduationCap size={21} color="var(--emerald-bright)" />
                </div>
                <div>
                  <div style={{ fontSize: '1rem', fontWeight: 800 }}>Academy &amp; Puzzles</div>
                  <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                    Guided steps, daily tactical puzzles &amp; sandbox
                  </div>
                </div>
              </div>
              <ChevronRight size={19} color="var(--text-muted)" />
            </button>
          </div>
        </section>
      </div>

      {/* ROW 2: CLEAN TWO-PANEL STRIP (LIVE TABLES + AI / PASS-AND-PLAY PICKER) */}
      <div className="eos-home-grid">
        {/* Open 1v1 Quick Join / Quick Host */}
        <section
          className="eos-glass"
          style={{
            borderRadius: '20px',
            padding: '20px 22px',
            display: 'flex',
            flexDirection: 'column',
            gap: '14px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
            <h2 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800 }}>Open 1v1 Tables</h2>
            <button
              onClick={() => onOpenOnlineLobby('leaderboard')}
              className="eos-pill-btn"
              style={{ padding: '7px 12px', fontSize: '0.8rem', minHeight: '36px' }}
            >
              <Crown size={14} color="var(--gold)" /> Leaderboard
            </button>
          </div>

          {waitingRooms.length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {waitingRooms.slice(0, 3).map((room) => {
                const isMine = room.hostId === playerId;
                return (
                  <div
                    key={room.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '12px',
                      padding: '11px 14px',
                      borderRadius: '14px',
                      border: '1px solid var(--border-strong)',
                      background: 'var(--bg-elev)',
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 800, fontSize: '0.94rem' }}>
                        {room.hostName} <span style={{ color: 'var(--text-muted)', fontWeight: 600 }}>({room.hostRating})</span>
                      </div>
                      <div className="mono" style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                        {room.minutes} | {room.increment} · Open Seat
                      </div>
                    </div>
                    <button
                      onClick={() => (isMine ? onOpenOnlineLobby('rooms') : onJoinOnlineRoom(room))}
                      className={isMine ? 'eos-pill-btn' : 'eos-cta-primary'}
                      style={{ minHeight: '40px', padding: '8px 18px', borderRadius: '10px', fontWeight: 800, fontSize: '0.86rem' }}
                    >
                      {isMine ? 'Waiting' : 'Join'}
                    </button>
                  </div>
                );
              })}
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
              {[
                { label: '3 | 2 Blitz', min: 3, inc: 2 },
                { label: '5 | 3 Rapid', min: 5, inc: 3 },
                { label: '10 min', min: 10, inc: 0 },
              ].map((c) => (
                <button
                  key={c.label}
                  onClick={() => onQuickHostOnline(c.min, c.inc)}
                  className="eos-pill-btn"
                  style={{ minHeight: '46px', padding: '10px 8px', fontSize: '0.84rem', color: 'var(--emerald-bright)' }}
                >
                  <Plus size={14} /> {c.label}
                </button>
              ))}
            </div>
          )}
        </section>

        {/* AI Partner Selector & Local 2P / Profile Shortcut */}
        <section
          className="eos-glass"
          style={{
            borderRadius: '20px',
            padding: '20px 22px',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
            <h2 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800 }}>Choose AI Opponent</h2>
            <div style={{ display: 'flex', gap: '6px' }}>
              <button
                onClick={onPlayPassAndPlay}
                className="eos-pill-btn"
                style={{ padding: '7px 12px', minHeight: '36px', fontSize: '0.8rem' }}
              >
                <Users size={14} /> 2P Local
              </button>
              <button
                onClick={onOpenProfile}
                className="eos-pill-btn"
                style={{ padding: '7px 12px', minHeight: '36px', fontSize: '0.8rem' }}
              >
                <Sparkles size={14} color="var(--gold)" /> {stats.wins}W · {stats.losses}L
              </button>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
            {BOT_ROSTER.map((bot) => {
              const selected = bot.id === selectedBotId;
              return (
                <button
                  key={bot.id}
                  onClick={() => onSelectBotId(bot.id)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '9px',
                    minHeight: '48px',
                    padding: '8px 10px',
                    borderRadius: '12px',
                    textAlign: 'left',
                    border: selected ? '1.5px solid var(--emerald-bright)' : '1px solid var(--border)',
                    background: selected ? 'var(--gold-soft)' : 'var(--bg-elev)',
                    color: 'var(--text)',
                  }}
                >
                  <BotAvatar botId={bot.id} size={28} />
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: '0.84rem', fontWeight: selected ? 800 : 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {bot.name}
                    </div>
                    <div className="mono" style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>
                      {bot.rating}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {selectedBotId === 'kristel' && (
            <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap' }}>
              {KRISTEL_TIERS.map((t) => (
                <button
                  key={t.level}
                  onClick={() => onSelectKristelLevel(t.level)}
                  style={{
                    flex: 1,
                    minHeight: '34px',
                    padding: '5px 8px',
                    borderRadius: '9px',
                    border: kristelLevel === t.level ? '1.5px solid var(--emerald-bright)' : '1px solid var(--border)',
                    background: kristelLevel === t.level ? 'var(--gold-soft)' : 'var(--bg-elev)',
                    color: 'var(--text)',
                    fontSize: '0.78rem',
                    fontWeight: kristelLevel === t.level ? 800 : 600,
                  }}
                >
                  {t.label}
                </button>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
