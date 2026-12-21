import React, { useState } from 'react';
import {
  Check,
  Clock,
  Edit3,
  GraduationCap,
  Play,
  Sparkles,
  Trophy,
  Users,
  Zap,
} from 'lucide-react';
import { getRankForRating, RANK_LADDER } from '../engine/auth';
import { BOT_ROSTER, BotId, getBotById } from '../engine/bots';
import { PIECE_DEFS, PIECE_ORDER, PieceType } from '../engine/eos';
import { KRISTEL_TIERS, KristelLevel } from '../engine/kristel';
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
  onChangePieceStyle: (style: PieceStyle) => void;
  onPlayVsBot: (quickPreset?: { presetId: string; untimed?: boolean }) => void;
  onPlayPassAndPlay: () => void;
  onOpenTournaments: () => void;
  onOpenLearn: () => void;
  onOpenProfile: () => void;
  onOpenAuth: () => void;
}

const QUICK_LAUNCH_MODES = [
  { id: 'bullet', label: '1 min', sub: 'Bullet', untimed: false },
  { id: 'blitz', label: '3 | 2', sub: 'Blitz', untimed: false },
  { id: 'rapid', label: '10 min', sub: 'Rapid', untimed: false },
  { id: 'standard', label: '15 | 10', sub: 'Standard', untimed: false },
  { id: 'classical', label: '30 min', sub: 'Classical', untimed: false },
  { id: 'rapid-casual', label: 'No Clock', sub: 'Casual', untimed: true },
];

export const HomeView: React.FC<HomeViewProps> = ({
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
  onChangePieceStyle,
  onPlayVsBot,
  onPlayPassAndPlay,
  onOpenTournaments,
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

  return (
    <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '20px 16px 40px' }}>
      <div className="eos-bento-hub">
        {/* BENTO 1: HERO COMMAND STAGE */}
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
          {/* Ambient Board Vignette Accent */}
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
                'radial-gradient(circle, rgba(37,99,235,0.22) 0%, rgba(19,129,74,0.12) 48%, transparent 72%)',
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
                <Sparkles size={12} /> EOS Hub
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
            <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.96rem', lineHeight: 1.5, maxWidth: '400px' }}>
              111 circles. Ranged diagonal captures. Challenge bots or compete live online.
            </p>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', position: 'relative' }}>
            <button
              onClick={() => onPlayVsBot()}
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
              <Play size={18} fill="currentColor" /> Play vs {activeBot.name}
            </button>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
              <button
                onClick={onOpenTournaments}
                className="eos-pill-btn"
                style={{ padding: '11px 8px', fontSize: '0.84rem' }}
              >
                <Trophy size={15} color="var(--emerald-bright)" /> Tourney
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

        {/* BENTO 2: AI OPPONENTS ROSTER */}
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
            <span style={{ fontWeight: 800, fontSize: '1rem' }}>AI Opponents</span>
            <span className="mono" style={{ fontSize: '0.75rem', color: 'var(--emerald-bright)', fontWeight: 700 }}>
              {activeBot.name} · {activeBot.rating}
            </span>
          </div>

          <div className="eos-bot-grid">
            {BOT_ROSTER.map((bot) => {
              const selected = bot.id === selectedBotId;
              return (
                <button
                  key={bot.id}
                  onClick={() => onSelectBotId(bot.id)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    textAlign: 'left',
                    padding: '10px 11px',
                    borderRadius: '13px',
                    border: selected ? '1.5px solid var(--emerald-bright)' : '1px solid var(--border)',
                    background: selected ? 'var(--gold-soft)' : 'var(--bg-elev)',
                    color: 'var(--text)',
                  }}
                >
                  <BotAvatar botId={bot.id} size={35} />
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 700, fontSize: '0.88rem' }}>{bot.name}</div>
                    <div className="mono" style={{ fontSize: '0.71rem', color: 'var(--text-muted)' }}>
                      {bot.rating} · {bot.rankLabel}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {selectedBotId === 'kristel' ? (
            <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap' }}>
              {KRISTEL_TIERS.map((t) => (
                <button
                  key={t.level}
                  onClick={() => onSelectKristelLevel(t.level)}
                  style={{
                    flex: 1,
                    padding: '6px 6px',
                    borderRadius: '9px',
                    border: kristelLevel === t.level ? '1px solid var(--emerald-bright)' : '1px solid var(--border)',
                    background: kristelLevel === t.level ? 'var(--gold-soft)' : 'var(--bg-elev)',
                    color: 'var(--text)',
                    fontSize: '0.72rem',
                    fontWeight: kristelLevel === t.level ? 700 : 500,
                  }}
                >
                  {t.label}
                </button>
              ))}
            </div>
          ) : (
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', padding: '4px 2px' }}>
              {activeBot.tagline}
            </div>
          )}
        </section>

        {/* BENTO 3: 1-TAP QUICK LAUNCH CLOCKS */}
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
              <Zap size={15} color="var(--emerald-bright)" /> Quick Launch
            </div>
            <span className="mono" style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
              1-tap start
            </span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
            {QUICK_LAUNCH_MODES.map((m) => (
              <button
                key={m.id}
                onClick={() =>
                  onPlayVsBot({
                    presetId: m.untimed ? 'rapid' : m.id,
                    untimed: m.untimed,
                  })
                }
                className="eos-bento-interactive"
                style={{
                  padding: '10px 8px',
                  borderRadius: '12px',
                  border: '1px solid var(--border)',
                  background: 'var(--bg-elev)',
                  color: 'var(--text)',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '2px',
                }}
              >
                <span className="mono" style={{ fontWeight: 800, fontSize: '0.84rem' }}>
                  {m.label}
                </span>
                <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                  <Clock size={10} /> {m.sub}
                </span>
              </button>
            ))}
          </div>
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
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.94rem', fontWeight: 800 }}>
              {pieceDef.name}
            </span>
            <button
              onClick={() => onChangePieceStyle(pieceStyle === 'figurine' ? 'disc' : 'figurine')}
              className="eos-pill-btn"
              style={{ padding: '4px 10px', fontSize: '0.72rem' }}
            >
              {pieceStyle === 'figurine' ? 'Sculpted' : 'Disc'}
            </button>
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
                  <MiniPieceToken type={code} pieceStyle={pieceStyle} size={30} />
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
                ? 'Sign in for Elo & tourneys'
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
