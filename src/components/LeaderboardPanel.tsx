import React, { useEffect, useState } from 'react';
import { Crown, RefreshCw } from 'lucide-react';
import {
  fetchLeaderboardAsync,
  getRankForRating,
  LeaderboardEntry,
} from '../engine/auth';
import { UserAvatarBadge } from './BotAvatar';

interface LeaderboardPanelProps {
  currentUserId?: string;
  onInspectPlayer?: (usernameOrId: string) => void;
}

export const LeaderboardPanel: React.FC<LeaderboardPanelProps> = ({
  currentUserId,
  onInspectPlayer,
}) => {
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    fetchLeaderboardAsync(30)
      .then(setEntries)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <div className="eos-glass" style={{ borderRadius: '16px', padding: '18px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Crown size={17} color="var(--gold)" />
          <h2 style={{ margin: 0, fontSize: '1.02rem', fontWeight: 800 }}>Global Top Players</h2>
        </div>
        <button
          onClick={load}
          className="eos-pill-btn"
          style={{ padding: '5px 10px', fontSize: '0.74rem' }}
        >
          <RefreshCw size={12} /> Refresh
        </button>
      </div>

      {loading ? (
        <div style={{ padding: '18px 0', color: 'var(--text-muted)', fontSize: '0.84rem' }}>
          Loading rankings…
        </div>
      ) : entries.length === 0 ? (
        <div style={{ padding: '14px 0', color: 'var(--text-muted)', fontSize: '0.84rem' }}>
          No registered cloud accounts yet. Sign up to claim #1!
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          {entries.map((entry, idx) => {
            const rank = getRankForRating(entry.rating);
            const winPct =
              entry.gamesPlayed > 0
                ? Math.round((entry.wins / entry.gamesPlayed) * 100)
                : 0;
            const isMe = currentUserId === entry.id;
            return (
              <button
                key={entry.id}
                onClick={() => onInspectPlayer?.(entry.username)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '10px',
                  padding: '9px 11px',
                  borderRadius: '11px',
                  border: isMe ? '1.5px solid var(--emerald-bright)' : '1px solid var(--border)',
                  background: isMe ? 'var(--emerald-soft)' : 'var(--bg-elev)',
                  color: 'var(--text)',
                  textAlign: 'left',
                  width: '100%',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                  <span
                    className="mono"
                    style={{
                      width: '24px',
                      fontWeight: 900,
                      color: idx === 0 ? '#fbbf24' : idx < 3 ? 'var(--emerald-bright)' : 'var(--text-muted)',
                    }}
                  >
                    #{idx + 1}
                  </span>
                  <UserAvatarBadge
                    name={entry.username}
                    userId={entry.id}
                    avatarId={entry.avatarId}
                    avatarUrl={entry.avatarUrl}
                    isGuest={false}
                    size={30}
                  />
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 700, fontSize: '0.88rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {entry.username}
                    </div>
                    <div className="mono" style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                      {rank.title} · {entry.country} · {winPct}% WR
                    </div>
                  </div>
                </div>
                <span className="mono" style={{ fontWeight: 900, fontSize: '0.92rem', color: 'var(--gold)', flexShrink: 0 }}>
                  {entry.rating}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
