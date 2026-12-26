import React, { useEffect, useState } from 'react';
import { Globe, Trophy, X } from 'lucide-react';
import {
  CloudMatchSummary,
  fetchPublicPlayerProfileAsync,
  getRankForRating,
  LeaderboardEntry,
} from '../engine/auth';
import { UserAvatarBadge } from './BotAvatar';

interface PlayerProfileModalProps {
  playerKey: string | null;
  onClose: () => void;
}

export const PlayerProfileModal: React.FC<PlayerProfileModalProps> = ({
  playerKey,
  onClose,
}) => {
  const [loading, setLoading] = useState(false);
  const [profile, setProfile] = useState<LeaderboardEntry | null>(null);
  const [matches, setMatches] = useState<CloudMatchSummary[]>([]);

  useEffect(() => {
    if (!playerKey) return;
    setLoading(true);
    fetchPublicPlayerProfileAsync(playerKey)
      .then((res) => {
        setProfile(res.profile);
        setMatches(res.recentMatches);
      })
      .finally(() => setLoading(false));
  }, [playerKey]);

  if (!playerKey) return null;

  const rank = profile ? getRankForRating(profile.rating) : null;
  const winRate =
    profile && profile.gamesPlayed > 0
      ? Math.round((profile.wins / profile.gamesPlayed) * 100)
      : 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Player profile"
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 65,
        background: 'rgba(2, 6, 18, 0.7)',
        backdropFilter: 'blur(8px)',
        display: 'grid',
        placeItems: 'center',
        padding: '16px',
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="eos-glass"
        style={{
          borderRadius: '20px',
          padding: '22px',
          maxWidth: '410px',
          width: '100%',
          boxShadow: 'var(--shadow)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
          <span style={{ fontWeight: 800, fontSize: '0.96rem' }}>Player Card</span>
          <button
            onClick={onClose}
            aria-label="Close player profile"
            style={{
              background: 'var(--bg-elev)',
              border: '1px solid var(--border)',
              borderRadius: '8px',
              width: '30px',
              height: '30px',
              display: 'grid',
              placeItems: 'center',
              color: 'var(--text-muted)',
            }}
          >
            <X size={15} />
          </button>
        </div>

        {loading ? (
          <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.86rem' }}>
            Loading player stats…
          </div>
        ) : !profile ? (
          <div style={{ padding: '20px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.86rem' }}>
            <strong>{playerKey}</strong> is playing as a Guest or hasn&apos;t synced a cloud profile yet.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <UserAvatarBadge
                name={profile.username}
                userId={profile.id}
                avatarId={profile.avatarId}
                avatarUrl={profile.avatarUrl}
                isGuest={false}
                size={48}
              />
              <div>
                <div style={{ fontWeight: 900, fontSize: '1.1rem' }}>{profile.username}</div>
                <div className="mono" style={{ fontSize: '0.75rem', color: 'var(--emerald-bright)', fontWeight: 700 }}>
                  {rank?.title} · {profile.rating} Elo
                </div>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '0.74rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                  <Globe size={11} /> {profile.country || 'Philippines'}
                </div>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
              {[
                { label: 'Games', value: profile.gamesPlayed },
                { label: 'Win Rate', value: `${winRate}%` },
                { label: 'W / D / L', value: `${profile.wins}/${profile.draws}/${profile.losses}` },
              ].map((s) => (
                <div
                  key={s.label}
                  style={{
                    padding: '9px 10px',
                    borderRadius: '10px',
                    background: 'var(--bg-elev)',
                    textAlign: 'center',
                  }}
                >
                  <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>{s.label}</div>
                  <div className="mono" style={{ fontWeight: 800, fontSize: '0.9rem', marginTop: '2px' }}>
                    {s.value}
                  </div>
                </div>
              ))}
            </div>

            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.76rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '6px' }}>
                <Trophy size={13} color="var(--gold)" /> Recent Online Games
              </div>
              {matches.length === 0 ? (
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>No ranked cloud matches yet.</div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', maxHeight: '180px', overflowY: 'auto' }}>
                  {matches.map((m) => (
                    <div
                      key={m.id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        padding: '6px 9px',
                        borderRadius: '8px',
                        background: 'var(--bg-elev)',
                        fontSize: '0.76rem',
                      }}
                    >
                      <span>vs {m.opponent} ({m.movesCount}p)</span>
                      <span
                        className="mono"
                        style={{
                          fontWeight: 800,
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
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
