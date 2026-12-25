import React, { useState } from 'react';
import {
  ArrowRight,
  Bot,
  Check,
  Edit3,
  Globe,
  GraduationCap,
  Palette,
  Play,
  Plus,
  Trophy,
  Users,
} from 'lucide-react';
import { getRankForRating, RANK_LADDER } from '../engine/auth';
import { BoardSkinId, getBoardSkin } from '../engine/boardThemes';
import { BOT_ROSTER, BotId, getBotById } from '../engine/bots';
import { PIECE_DEFS, PIECE_ORDER, PieceType } from '../engine/eos';
import { KRISTEL_TIERS, KristelLevel } from '../engine/kristel';
import { OnlineRoom } from '../engine/onlineRooms';
import { TournamentEvent } from '../engine/tournaments';
import { isOnlineConfigured } from '../lib/supabase';
import { BotAvatar } from './BotAvatar';
import { PieceStyle } from './PieceArt';
import { MiniPieceToken } from './RulesPanel';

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
  const [inspectedPiece, setInspectedPiece] = useState<PieceType>('SU');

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
  const pieceDef = PIECE_DEFS[inspectedPiece];
  const currentRank = getRankForRating(playerRating);
  const rankIdx = RANK_LADDER.findIndex((r) => r.title === currentRank.title);
  const nextRank = rankIdx > 0 ? RANK_LADDER[rankIdx - 1] : null;
  const rankProgress = nextRank
    ? Math.min(
        100,
        Math.max(
          8,
          Math.round(
            ((playerRating - currentRank.minRating) /
              Math.max(1, nextRank.minRating - currentRank.minRating)) *
              100
          )
        )
      )
    : 100;

  const waitingRooms = onlineRooms.filter((r) => r.status === 'waiting');
  const openTournaments = tournaments.filter((t) => t.status !== 'completed');
  const skin = getBoardSkin(boardSkin);

  return (
    <div
      style={{
        maxWidth: '1160px',
        margin: '0 auto',
        padding: '22px 16px 44px',
        display: 'flex',
        flexDirection: 'column',
        gap: '18px',
      }}
    >
      {/* ROW 1: CALM HERO + LIVE ARENA */}
      <div className="eos-home-grid">
        {/* Primary Play Stage */}
        <section
          className="eos-glass"
          style={{
            borderRadius: '24px',
            padding: '28px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: '24px',
            position: 'relative',
            overflow: 'hidden',
          }}
        >
          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              right: '-32px',
              top: '-32px',
              width: '230px',
              height: '230px',
              borderRadius: '999px',
              background:
                'radial-gradient(circle, rgba(37,99,235,0.22) 0%, rgba(56,189,248,0.09) 50%, transparent 72%)',
              pointerEvents: 'none',
            }}
          />

          {/* Top Status Row */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '10px',
              flexWrap: 'wrap',
              position: 'relative',
            }}
          >
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  padding: '4px 10px',
                  borderRadius: '999px',
                  background: 'var(--gold-soft)',
                  border: '1px solid var(--border-strong)',
                  fontSize: '0.73rem',
                  fontWeight: 700,
                  color: 'var(--emerald-bright)',
                }}
              >
                <Globe size={12} /> {isOnlineConfigured ? 'Global Online' : 'Live Lobby'}
              </span>

              {isGuest && editingName ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    commitName();
                  }}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}
                >
                  <input
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    maxLength={20}
                    autoFocus
                    style={{
                      background: 'var(--bg-elev)',
                      color: 'var(--text)',
                      border: '1px solid var(--gold)',
                      borderRadius: '8px',
                      padding: '3px 8px',
                      fontSize: '0.82rem',
                      width: '126px',
                      outline: 'none',
                    }}
                  />
                  <button
                    type="submit"
                    aria-label="Save guest name"
                    style={{
                      background: 'var(--accent)',
                      color: '#fff',
                      border: 'none',
                      borderRadius: '7px',
                      width: '24px',
                      height: '24px',
                      display: 'grid',
                      placeItems: 'center',
                    }}
                  >
                    <Check size={12} />
                  </button>
                </form>
              ) : (
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                  <span style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--text-muted)' }}>
                    {playerName}
                  </span>
                  {isGuest && (
                    <button
                      onClick={() => {
                        setDraftName(playerName);
                        setEditingName(true);
                      }}
                      aria-label="Rename guest"
                      style={{
                        background: 'transparent',
                        border: 'none',
                        color: 'var(--text-muted)',
                        padding: '2px',
                        display: 'grid',
                        placeItems: 'center',
                      }}
                    >
                      <Edit3 size={12} />
                    </button>
                  )}
                </div>
              )}
            </div>

            {isGuest && (
              <button
                onClick={onOpenAuth}
                className="eos-pill-btn"
                style={{ padding: '5px 12px', fontSize: '0.76rem', color: 'var(--gold)' }}
              >
                Sign In
              </button>
            )}
          </div>

          {/* Headline */}
          <div style={{ position: 'relative' }}>
            <h1
              style={{
                margin: '0 0 8px',
                fontSize: 'clamp(2.1rem, 3.6vw, 2.9rem)',
                fontWeight: 800,
                lineHeight: 1.05,
              }}
            >
              Play EOS Philippine Chess.
            </h1>
            <p
              style={{
                margin: 0,
                color: 'var(--text-muted)',
                fontSize: '0.96rem',
                lineHeight: 1.5,
                maxWidth: '420px',
              }}
            >
              111 circles, ranged diagonal strikes, and tactical jumping. Challenge real players or sharpen your skills offline.
            </p>
          </div>

          {/* Clear 3-Choice Action Hierarchy */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', position: 'relative' }}>
            <button
              onClick={() => onOpenOnlineLobby('rooms')}
              className="eos-cta-primary"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '10px',
                borderRadius: '14px',
                padding: '15px 22px',
                fontWeight: 800,
                fontSize: '1.02rem',
              }}
            >
              <Globe size={18} /> Play Online (1v1 &amp; Brackets)
            </button>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '9px' }}>
              <button
                onClick={onPlayVsBot}
                className="eos-pill-btn"
                style={{ padding: '11px 12px', fontSize: '0.86rem', justifyContent: 'center' }}
              >
                <BotAvatar botId={activeBot.id} size={20} />
                <span>Play vs {activeBot.name}</span>
              </button>
              <button
                onClick={onPlayPassAndPlay}
                className="eos-pill-btn"
                style={{ padding: '11px 12px', fontSize: '0.86rem', justifyContent: 'center' }}
              >
                <Users size={15} color="var(--accent-bright)" />
                <span>2-Player Local</span>
              </button>
            </div>
          </div>
        </section>

        {/* Live Tables & Quick Challenge Card */}
        <section
          className="eos-glass"
          style={{
            borderRadius: '24px',
            padding: '24px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: '16px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <h2 style={{ margin: 0, fontSize: '1.04rem', fontWeight: 800 }}>Live Lobby</h2>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                Jump into an open match or start one in 1 tap
              </div>
            </div>
            <button
              onClick={() => onOpenOnlineLobby('rooms')}
              className="eos-pill-btn"
              style={{ padding: '6px 11px', fontSize: '0.76rem', color: 'var(--emerald-bright)' }}
            >
              See All ({waitingRooms.length + openTournaments.length})
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', flex: 1, justifyContent: 'center' }}>
            {waitingRooms.slice(0, 2).map((room) => {
              const isMine = room.hostId === playerId;
              return (
                <div
                  key={room.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '10px',
                    padding: '11px 14px',
                    borderRadius: '14px',
                    border: '1px solid var(--border-strong)',
                    background: 'var(--bg-elev)',
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 800, fontSize: '0.9rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {room.hostName} ({room.hostRating})
                    </div>
                    <div className="mono" style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                      1v1 · {room.minutes} | {room.increment}
                    </div>
                  </div>
                  <button
                    onClick={() => (isMine ? onOpenOnlineLobby('rooms') : onJoinOnlineRoom(room))}
                    className={isMine ? 'eos-pill-btn' : 'eos-cta-primary'}
                    style={{
                      borderRadius: '10px',
                      padding: '7px 14px',
                      fontWeight: 800,
                      fontSize: '0.78rem',
                      flexShrink: 0,
                    }}
                  >
                    {isMine ? 'Waiting' : 'Join'}
                  </button>
                </div>
              );
            })}

            {openTournaments.slice(0, waitingRooms.length > 0 ? 1 : 2).map((ev) => (
              <div
                key={ev.id}
                onClick={() => onOpenOnlineLobby('tournaments')}
                className="eos-bento-interactive"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '10px',
                  padding: '11px 14px',
                  borderRadius: '14px',
                  border: '1px solid var(--border)',
                  background: 'var(--bg-elev)',
                  cursor: 'pointer',
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 800, fontSize: '0.9rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {ev.title}
                  </div>
                  <div className="mono" style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                    {ev.format} · {ev.timeLabel} · {ev.participants.length} players
                  </div>
                </div>
                <span className="mono" style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--emerald-bright)' }}>
                  {ev.status === 'active' ? `Rd ${ev.currentRound}` : 'Open'}
                </span>
              </div>
            ))}

            {waitingRooms.length === 0 && openTournaments.length === 0 && (
              <div
                style={{
                  padding: '16px',
                  borderRadius: '14px',
                  border: '1px dashed var(--border-strong)',
                  background: 'var(--bg-elev)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                }}
              >
                <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                  No waiting 1v1 tables right now. Host one with a single tap:
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '7px' }}>
                  {[
                    { label: '3 | 2 Blitz', min: 3, inc: 2 },
                    { label: '5 | 3 Rapid', min: 5, inc: 3 },
                    { label: '10 min', min: 10, inc: 0 },
                  ].map((c) => (
                    <button
                      key={c.label}
                      onClick={() => onQuickHostOnline(c.min, c.inc)}
                      className="eos-pill-btn mono"
                      style={{ padding: '9px 6px', fontSize: '0.76rem', color: 'var(--emerald-bright)' }}
                    >
                      <Plus size={12} /> {c.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
            <button
              onClick={() => onQuickHostOnline(5, 3)}
              className="eos-pill-btn"
              style={{ padding: '10px', fontSize: '0.82rem', color: 'var(--emerald-bright)' }}
            >
              <Plus size={14} /> Host 1v1 (5|3)
            </button>
            <button
              onClick={() => onOpenOnlineLobby('tournaments')}
              className="eos-pill-btn"
              style={{ padding: '10px', fontSize: '0.82rem' }}
            >
              <Trophy size={14} color="var(--gold)" /> Tournaments
            </button>
          </div>
        </section>
      </div>

      {/* ROW 2: 3 CALM DISCOVERY CARDS */}
      <div className="eos-home-tri">
        {/* Card 1: AI Partner Selector */}
        <section
          className="eos-glass"
          style={{
            borderRadius: '20px',
            padding: '20px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: '12px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', fontWeight: 800, fontSize: '0.96rem' }}>
              <Bot size={16} color="var(--accent-bright)" /> AI Partner
            </span>
            <span className="mono" style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
              {activeBot.name} · {activeBot.rating}
            </span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px' }}>
            {BOT_ROSTER.map((bot) => {
              const selected = bot.id === selectedBotId;
              return (
                <button
                  key={bot.id}
                  onClick={() => onSelectBotId(bot.id)}
                  title={`${bot.name} (${bot.rating})`}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: '4px',
                    padding: '8px 4px',
                    borderRadius: '11px',
                    border: selected ? '1.5px solid var(--emerald-bright)' : '1px solid var(--border)',
                    background: selected ? 'var(--gold-soft)' : 'var(--bg-elev)',
                    color: 'var(--text)',
                  }}
                >
                  <BotAvatar botId={bot.id} size={26} />
                  <span style={{ fontSize: '0.72rem', fontWeight: selected ? 800 : 600 }}>
                    {bot.name}
                  </span>
                </button>
              );
            })}
          </div>

          {selectedBotId === 'kristel' && (
            <div style={{ display: 'flex', gap: '4px' }}>
              {KRISTEL_TIERS.map((t) => (
                <button
                  key={t.level}
                  onClick={() => onSelectKristelLevel(t.level)}
                  style={{
                    flex: 1,
                    padding: '4px 2px',
                    borderRadius: '7px',
                    border: kristelLevel === t.level ? '1px solid var(--emerald-bright)' : '1px solid var(--border)',
                    background: kristelLevel === t.level ? 'var(--gold-soft)' : 'var(--bg-elev)',
                    color: 'var(--text)',
                    fontSize: '0.67rem',
                    fontWeight: kristelLevel === t.level ? 800 : 500,
                  }}
                >
                  {t.label}
                </button>
              ))}
            </div>
          )}

          <button
            onClick={onPlayVsBot}
            className="eos-pill-btn"
            style={{ width: '100%', padding: '9px 12px', fontSize: '0.82rem' }}
          >
            <Play size={13} /> Start Match vs {activeBot.name}
          </button>
        </section>

        {/* Card 2: Learn, Pieces & Skins */}
        <section
          className="eos-glass"
          style={{
            borderRadius: '20px',
            padding: '20px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: '12px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', fontWeight: 800, fontSize: '0.96rem' }}>
              <GraduationCap size={16} color="var(--gold)" /> {pieceDef.name}
            </span>
            <div style={{ display: 'flex', gap: '4px' }}>
              <button
                onClick={onOpenBoardSkins}
                className="eos-pill-btn"
                title={`Board Theme: ${skin.name}`}
                style={{ padding: '4px 9px', fontSize: '0.7rem', color: 'var(--emerald-bright)' }}
              >
                <Palette size={11} /> {skin.name.split(' ')[0]}
              </button>
              <button
                onClick={() => onChangePieceStyle(pieceStyle === 'figurine' ? 'disc' : 'figurine')}
                className="eos-pill-btn"
                style={{ padding: '4px 9px', fontSize: '0.7rem' }}
              >
                {pieceStyle === 'figurine' ? 'Sculpted' : 'Disc'}
              </button>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', gap: '4px', overflowX: 'auto' }}>
            {PIECE_ORDER.map((code) => {
              const active = code === inspectedPiece;
              return (
                <button
                  key={code}
                  onClick={() => setInspectedPiece(code)}
                  title={PIECE_DEFS[code].name}
                  style={{
                    padding: '4px',
                    borderRadius: '10px',
                    border: active ? '1.5px solid var(--emerald-bright)' : '1.5px solid transparent',
                    background: active ? 'var(--bg-elev)' : 'transparent',
                    display: 'grid',
                    placeItems: 'center',
                  }}
                >
                  <MiniPieceToken type={code} pieceStyle={pieceStyle} boardSkin={boardSkin} size={29} />
                </button>
              );
            })}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
            <span className="mono" style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
              {pieceDef.points} pts · Step {pieceDef.stepLabel} · Rng {pieceDef.captureRange}
            </span>
            <button
              onClick={onOpenLearn}
              className="eos-pill-btn"
              style={{ padding: '7px 11px', fontSize: '0.76rem', color: 'var(--accent-bright)' }}
            >
              Academy <ArrowRight size={13} />
            </button>
          </div>
        </section>

        {/* Card 3: Rank & Leaderboard */}
        <section
          onClick={onOpenProfile}
          className="eos-glass eos-bento-interactive"
          style={{
            borderRadius: '20px',
            padding: '20px',
            cursor: 'pointer',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: '12px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontWeight: 800, fontSize: '0.96rem' }}>
              {isGuest ? 'Guest Profile' : currentRank.title}
            </span>
            <span className="mono" style={{ fontSize: '0.86rem', fontWeight: 800, color: 'var(--emerald-bright)' }}>
              {isGuest ? 'Unrated' : `${playerRating} Elo`}
            </span>
          </div>

          <div>
            <div style={{ height: '7px', borderRadius: '999px', background: 'var(--bg-elev)', overflow: 'hidden', marginBottom: '7px' }}>
              <div
                style={{
                  width: `${isGuest ? 20 : rankProgress}%`,
                  height: '100%',
                  background: 'linear-gradient(90deg, var(--accent), var(--emerald-bright))',
                  borderRadius: '999px',
                }}
              />
            </div>
            <div className="mono" style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
              {isGuest
                ? 'Sign in for global Elo & cloud history'
                : nextRank
                  ? `Next: ${nextRank.title} (${nextRank.minRating}+)`
                  : 'Highest EOS Rank'}
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span className="mono" style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
              {stats.gamesPlayed} online · {stats.wins}W {stats.draws}D {stats.losses}L
            </span>
            <span
              onClick={(e) => {
                e.stopPropagation();
                onOpenOnlineLobby('leaderboard');
              }}
              style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--gold)', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
            >
              Rankings <ArrowRight size={12} />
            </span>
          </div>
        </section>
      </div>
    </div>
  );
};
