import React from 'react';
import { LogIn, LogOut, Smartphone, Trophy } from 'lucide-react';
import { getRankForRating, RANK_LADDER } from '../engine/auth';
import { BotId, getBotById } from '../engine/bots';
import { UserAvatarBadge } from './BotAvatar';
import { GuestStats } from './HomeView';

export interface MatchRecord {
  id: string;
  dateIso: string;
  opponent: string;
  mode: 'kristel' | 'local' | 'online';
  outcome: 'win' | 'loss' | 'draw';
  reason: string;
  movesCount: number;
  playerSide: 'red' | 'blue';
}

interface StatsViewProps {
  playerName: string;
  playerRating: number;
  isGuest: boolean;
  avatarId: number;
  stats: GuestStats;
  matchHistory: MatchRecord[];
  selectedBotId: BotId;
  onPlayOnline: () => void;
  onPlayVsBot: () => void;
  onOpenAuth: () => void;
  onLogout: () => void;
  onResetStats: () => void;
}

export const StatsView: React.FC<StatsViewProps> = ({
  playerName,
  playerRating,
  isGuest,
  avatarId,
  stats,
  matchHistory,
  selectedBotId,
  onPlayOnline,
  onPlayVsBot,
  onOpenAuth,
  onLogout,
  onResetStats,
}) => {
  const winRate =
    stats.gamesPlayed > 0 ? Math.round((stats.wins / stats.gamesPlayed) * 100) : 0;
  const activeBot = getBotById(selectedBotId);
  const rank = getRankForRating(playerRating);

  return (
    <div style={{ maxWidth: '1040px', margin: '0 auto', padding: '20px 16px 40px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <section
        className="eos-glass"
        style={{
          borderRadius: '18px',
          padding: '22px',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '16px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <UserAvatarBadge name={playerName} avatarId={avatarId} isGuest={isGuest} size={52} />
          <div>
            <h1 style={{ margin: 0, fontSize: '1.35rem', fontWeight: 900 }}>{playerName}</h1>
            <div className="mono" style={{ fontSize: '0.78rem', color: 'var(--gold)', marginTop: '3px', fontWeight: 700 }}>
              {isGuest ? 'Guest · Unrated' : `${rank.title} · ${playerRating} Elo`}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button
            onClick={onPlayOnline}
            className="eos-cta-primary"
            style={{
              borderRadius: '10px',
              padding: '10px 18px',
              fontWeight: 700,
              fontSize: '0.86rem',
            }}
          >
            Play Online
          </button>

          <button
            onClick={onPlayVsBot}
            className="eos-pill-btn"
            style={{ padding: '10px 14px', fontSize: '0.84rem' }}
          >
            Practice vs {activeBot.name}
          </button>

          {isGuest ? (
            <button onClick={onOpenAuth} className="eos-pill-btn" style={{ padding: '10px 14px', fontSize: '0.84rem', color: 'var(--gold)' }}>
              <LogIn size={15} /> Log In / Sign Up
            </button>
          ) : (
            <button onClick={onLogout} className="eos-pill-btn" style={{ padding: '10px 14px', fontSize: '0.84rem' }}>
              <LogOut size={15} /> Log Out
            </button>
          )}

          {isGuest && stats.gamesPlayed > 0 && (
            <button onClick={onResetStats} className="eos-pill-btn" style={{ padding: '10px 14px', fontSize: '0.82rem' }}>
              Reset
            </button>
          )}
        </div>
      </section>

      <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '12px' }}>
        {[
          { label: 'Played', value: stats.gamesPlayed },
          { label: 'Wins', value: stats.wins },
          { label: 'Win Rate', value: `${winRate}%` },
          { label: 'Draws / Losses', value: `${stats.draws} / ${stats.losses}` },
        ].map((card) => (
          <div key={card.label} className="eos-glass" style={{ borderRadius: '14px', padding: '16px' }}>
            <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>{card.label}</div>
            <div className="mono" style={{ fontSize: '1.45rem', fontWeight: 900, marginTop: '4px' }}>{card.value}</div>
          </div>
        ))}
      </section>

      <div className="eos-home-grid">
        <section className="eos-glass" style={{ borderRadius: '16px', padding: '18px' }}>
          <h2 style={{ margin: '0 0 12px', fontSize: '0.98rem', fontWeight: 800 }}>Match History</h2>
          {matchHistory.length === 0 ? (
            <p style={{ margin: '14px 0', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
              No completed games yet.
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {matchHistory.map((m) => (
                <div
                  key={m.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '9px 12px',
                    borderRadius: '10px',
                    background: 'var(--bg-elev)',
                    fontSize: '0.82rem',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 700 }}>vs {m.opponent}</div>
                    <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                      {m.reason} · {m.movesCount} plies
                    </div>
                  </div>
                  <span
                    className="mono"
                    style={{
                      fontSize: '0.72rem',
                      fontWeight: 800,
                      padding: '3px 8px',
                      borderRadius: '6px',
                      textTransform: 'uppercase',
                      color:
                        m.outcome === 'win'
                          ? 'var(--emerald-bright)'
                          : m.outcome === 'draw'
                            ? 'var(--gold)'
                            : '#fca5a5',
                    }}
                  >
                    {m.outcome}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <section className="eos-glass" style={{ borderRadius: '16px', padding: '18px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '7px', marginBottom: '10px' }}>
              <Trophy size={16} color="var(--gold)" />
              <h2 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 800 }}>Rank Ladder</h2>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
              {RANK_LADDER.map((r) => {
                const isCurrent = !isGuest && rank.title === r.title;
                return (
                  <div
                    key={r.title}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      padding: '7px 10px',
                      borderRadius: '8px',
                      background: isCurrent ? 'var(--gold-soft)' : 'var(--bg-elev)',
                      border: isCurrent ? '1px solid var(--gold)' : '1px solid transparent',
                      fontSize: '0.78rem',
                    }}
                  >
                    <span style={{ fontWeight: isCurrent ? 800 : 600 }}>{r.title}</span>
                    <span className="mono" style={{ color: 'var(--text-muted)', fontSize: '0.72rem' }}>
                      {r.minRating === 0 ? '< 700' : `${r.minRating}+`}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="eos-glass" style={{ borderRadius: '16px', padding: '18px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
              <Smartphone size={16} color="var(--accent)" />
              <h2 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 800 }}>Android APK Ready</h2>
            </div>
            <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-muted)', lineHeight: 1.45 }}>
              Wrap <code className="mono">dist/</code> with Capacitor when ready to generate an Android APK.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
};
