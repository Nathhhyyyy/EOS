import React, { useState } from 'react';
import {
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
          6,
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

  return (
    <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '20px 16px 40px' }}>
      <div className="eos-bento-hub">
        {/* BENTO 1: HERO — PLAY REAL PEOPLE ONLINE */}
        <section
          className="eos-glass eos-bento-hero"
          style={{
            borderRadius: '22px',
            padding: '28px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: '22px',
            position: 'relative',
            overflow: 'hidden',
          }}
        >
          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              right: '-24px',
              top: '-24px',
              width: '210px',
              height: '210px',
              borderRadius: '999px',
              background:
                'radial-gradient(circle, rgba(37,99,235,0.24) 0%, rgba(56,189,248,0.12) 48%, transparent 72%)',
              pointerEvents: 'none',
            }}
          />

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap', position: 'relative' }}>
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
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <span style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-muted)' }}>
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
                style={{ padding: '5px 11px', fontSize: '0.76rem', color: 'var(--emerald-bright)' }}
              >
                Sign In
              </button>
            )}
          </div>

          <div style={{ position: 'relative' }}>
            <h1 style={{ margin: '0 0 10px', fontSize: 'clamp(2.1rem, 3.8vw, 3rem)', fontWeight: 700, lineHeight: 1.04 }}>
              Play EOS.
            </h1>
            <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.96rem', lineHeight: 1.5, maxWidth: '410px' }}>
              111 circles. Ranged diagonal captures. Challenge real players live or enter online tournaments.
            </p>
          </div>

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
              <Globe size={18} /> Play Online
            </button>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
              <button
                onClick={() => onOpenOnlineLobby('tournaments')}
                className="eos-pill-btn"
                style={{ padding: '11px 8px', fontSize: '0.84rem' }}
              >
                <Trophy size={15} color="var(--emerald-bright)" /> Tourneys
              </button>
              <button
                onClick={onPlayPassAndPlay}
                className="eos-pill-btn"
                style={{ padding: '11px 8px', fontSize: '0.84rem' }}
              >
                <Users size={15} /> Local 2P
              </button>
              <button
                onClick={onOpenLearn}
                className="eos-pill-btn"
                style={{ padding: '11px 8px', fontSize: '0.84rem' }}
              >
                <GraduationCap size={15} /> Learn
              </button>
            </div>
          </div>
        </section>

        {/* BENTO 2: LIVE 1v1 TABLES & TOURNAMENTS */}
        <section
          className="eos-glass eos-bento-opponents"
          style={{
            borderRadius: '22px',
            padding: '22px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: '14px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontWeight: 800, fontSize: '1rem' }}>Live 1v1 &amp; Arenas</span>
            <button
              onClick={() => onOpenOnlineLobby('rooms')}
              className="mono"
              style={{
                background: 'transparent',
                border: 'none',
                fontSize: '0.75rem',
                color: 'var(--emerald-bright)',
                fontWeight: 700,
                padding: 0,
              }}
            >
              {waitingRooms.length + openTournaments.length} active →
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', flex: 1 }}>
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
                    padding: '10px 12px',
                    borderRadius: '13px',
                    border: '1px solid var(--border-strong)',
                    background: 'var(--bg-elev)',
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 700, fontSize: '0.88rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {room.hostName} ({room.hostRating})
                    </div>
                    <div className="mono" style={{ fontSize: '0.71rem', color: 'var(--text-muted)' }}>
                      1v1 · {room.minutes} | {room.increment} · Open Table
                    </div>
                  </div>
                  <button
                    onClick={() => (isMine ? onOpenOnlineLobby('rooms') : onJoinOnlineRoom(room))}
                    style={{
                      background: isMine ? 'var(--gold-soft)' : 'var(--accent)',
                      color: isMine ? 'var(--gold)' : '#fff',
                      border: isMine ? '1px solid var(--border-strong)' : 'none',
                      borderRadius: '9px',
                      padding: '6px 12px',
                      fontWeight: 800,
                      fontSize: '0.76rem',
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
                  padding: '10px 12px',
                  borderRadius: '13px',
                  border: '1px solid var(--border)',
                  background: 'var(--bg-elev)',
                  cursor: 'pointer',
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 700, fontSize: '0.88rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {ev.title}
                  </div>
                  <div className="mono" style={{ fontSize: '0.71rem', color: 'var(--text-muted)' }}>
                    {ev.format} · {ev.timeLabel} · {ev.participants.length} players
                  </div>
                </div>
                <span className="mono" style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--emerald-bright)' }}>
                  {ev.status === 'active' ? `Rd ${ev.currentRound}` : 'Open'}
                </span>
              </div>
            ))}

            {waitingRooms.length === 0 && openTournaments.length === 0 && (
              <div
                style={{
                  padding: '14px',
                  borderRadius: '13px',
                  border: '1px dashed var(--border-strong)',
                  background: 'var(--bg-elev)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                }}
              >
                <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                  No open 1v1 tables yet. Start one with a single tap:
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px' }}>
                  {[
                    { label: '3 | 2', min: 3, inc: 2 },
                    { label: '5 | 3', min: 5, inc: 3 },
                    { label: '10 min', min: 10, inc: 0 },
                  ].map((c) => (
                    <button
                      key={c.label}
                      onClick={() => onQuickHostOnline(c.min, c.inc)}
                      className="eos-pill-btn mono"
                      style={{ padding: '8px 6px', fontSize: '0.76rem' }}
                    >
                      <Plus size={12} /> {c.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              onClick={() => onQuickHostOnline(5, 3)}
              className="eos-pill-btn"
              style={{ flex: 1, padding: '9px 10px', fontSize: '0.8rem', color: 'var(--emerald-bright)' }}
            >
              <Plus size={14} /> Host 1v1 Table
            </button>
            <button
              onClick={() => onOpenOnlineLobby('tournaments')}
              className="eos-pill-btn"
              style={{ flex: 1, padding: '9px 10px', fontSize: '0.8rem' }}
            >
              <Trophy size={14} /> Host Tourney
            </button>
          </div>
        </section>

        {/* BENTO 3: SECONDARY PRACTICE VS AI BOTS */}
        <section
          className="eos-glass eos-bento-quickplay"
          style={{
            borderRadius: '20px',
            padding: '18px 20px',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '7px', fontWeight: 800, fontSize: '0.94rem' }}>
              <Bot size={15} color="var(--text-muted)" /> Practice AI
            </div>
            <span className="mono" style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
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
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '7px',
                    textAlign: 'left',
                    padding: '7px 8px',
                    borderRadius: '10px',
                    border: selected ? '1px solid var(--emerald-bright)' : '1px solid var(--border)',
                    background: selected ? 'var(--gold-soft)' : 'var(--bg-elev)',
                    color: 'var(--text)',
                  }}
                >
                  <BotAvatar botId={bot.id} size={24} />
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 700, fontSize: '0.77rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {bot.name}
                    </div>
                    <div className="mono" style={{ fontSize: '0.65rem', color: 'var(--text-muted)' }}>
                      {bot.rating}
                    </div>
                  </div>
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
                    padding: '4px',
                    borderRadius: '7px',
                    border: kristelLevel === t.level ? '1px solid var(--emerald-bright)' : '1px solid var(--border)',
                    background: kristelLevel === t.level ? 'var(--gold-soft)' : 'var(--bg-elev)',
                    color: 'var(--text)',
                    fontSize: '0.68rem',
                    fontWeight: kristelLevel === t.level ? 700 : 500,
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
            <Play size={13} /> Practice vs {activeBot.name}
          </button>
        </section>

        {/* BENTO 4: UNIT FORMS INSPECTOR */}
        <section
          className="eos-glass eos-bento-pieces"
          style={{
            borderRadius: '20px',
            padding: '18px 20px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: '12px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
            <span style={{ fontSize: '0.94rem', fontWeight: 800 }}>
              {pieceDef.name}
            </span>
            <div style={{ display: 'flex', gap: '4px' }}>
              <button
                onClick={onOpenBoardSkins}
                className="eos-pill-btn"
                title={`Board theme: ${getBoardSkin(boardSkin).name}`}
                style={{ padding: '4px 9px', fontSize: '0.7rem', color: 'var(--emerald-bright)' }}
              >
                <Palette size={11} /> {getBoardSkin(boardSkin).name.split(' ')[0]}
              </button>
              <button
                onClick={() => onChangePieceStyle(pieceStyle === 'figurine' ? 'disc' : 'figurine')}
                className="eos-pill-btn"
                style={{ padding: '4px 10px', fontSize: '0.7rem' }}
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
                  <MiniPieceToken type={code} pieceStyle={pieceStyle} boardSkin={boardSkin} size={30} />
                </button>
              );
            })}
          </div>

          <div className="mono" style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
            {pieceDef.points} pts · Step {pieceDef.stepLabel} · Range {pieceDef.captureRange}
          </div>
        </section>

        {/* BENTO 5: RANK & RECORD CARD */}
        <section
          onClick={onOpenProfile}
          className="eos-glass eos-bento-rank eos-bento-interactive"
          style={{
            borderRadius: '20px',
            padding: '18px 20px',
            cursor: 'pointer',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: '12px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontWeight: 800, fontSize: '0.94rem' }}>
              {isGuest ? 'Guest' : currentRank.title}
            </span>
            <span className="mono" style={{ fontSize: '0.82rem', fontWeight: 800, color: 'var(--emerald-bright)' }}>
              {isGuest ? 'Unrated' : `${playerRating}`}
            </span>
          </div>

          <div>
            <div style={{ height: '6px', borderRadius: '999px', background: 'var(--bg-elev)', overflow: 'hidden', marginBottom: '6px' }}>
              <div
                style={{
                  width: `${isGuest ? 20 : rankProgress}%`,
                  height: '100%',
                  background: 'linear-gradient(90deg, var(--accent), var(--emerald-bright))',
                  borderRadius: '999px',
                }}
              />
            </div>
            <div className="mono" style={{ fontSize: '0.71rem', color: 'var(--text-muted)' }}>
              {isGuest
                ? 'Sign in for live online'
                : nextRank
                  ? `Next: ${nextRank.title} (${nextRank.minRating}+)`
                  : 'Top EOS Rank'}
            </div>
          </div>

          <div className="mono" style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
            {stats.gamesPlayed} games · {stats.wins}W {stats.draws}D {stats.losses}L
          </div>
        </section>
      </div>
    </div>
  );
};
