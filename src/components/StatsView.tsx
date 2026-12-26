import React, { useRef, useState } from 'react';
import {
  Bot,
  Camera,
  Edit3,
  KeyRound,
  LogIn,
  LogOut,
  Play,
  Save,
  Smartphone,
  Trash2,
  Trophy,
  Upload,
} from 'lucide-react';
import {
  compressAvatarFileAsync,
  getRankForRating,
  RANK_LADDER,
  saveCustomAvatarAsync,
  updatePasswordAsync,
  updateProfileAsync,
  UserAccount,
} from '../engine/auth';
import { BotId, getBotById } from '../engine/bots';
import { GameSnapshot } from '../engine/eos';
import { isOnlineConfigured } from '../lib/supabase';
import { COUNTRIES } from './AuthModal';
import { USER_AVATAR_COUNT, UserAvatarBadge } from './BotAvatar';
import { GuestStats } from './HomeView';
import { LeaderboardPanel } from './LeaderboardPanel';

export interface MatchRecord {
  id: string;
  dateIso: string;
  opponent: string;
  mode: 'kristel' | 'local' | 'online';
  outcome: 'win' | 'loss' | 'draw';
  reason: string;
  movesCount: number;
  playerSide: 'red' | 'blue';
  pgnMoves?: string[];
  reviewSnapshots?: GameSnapshot[];
}

interface StatsViewProps {
  account: UserAccount | null;
  playerId: string;
  playerName: string;
  playerRating: number;
  isGuest: boolean;
  avatarId: number;
  avatarUrl?: string | null;
  onChangeCustomAvatar: (url: string | null) => void;
  stats: GuestStats;
  aiStats: GuestStats;
  matchHistory: MatchRecord[];
  selectedBotId: BotId;
  onAccountUpdated: (account: UserAccount) => void;
  onInspectPlayer: (usernameOrId: string) => void;
  onReviewMatch: (record: MatchRecord) => void;
  onPlayOnline: () => void;
  onPlayVsBot: () => void;
  onOpenAuth: () => void;
  onLogout: () => void;
  onResetStats: () => void;
  isStandalone?: boolean;
  onOpenInstall?: () => void;
}

export const StatsView: React.FC<StatsViewProps> = ({
  account,
  playerId,
  playerName,
  playerRating,
  isGuest,
  avatarId,
  avatarUrl = null,
  onChangeCustomAvatar,
  stats,
  aiStats,
  matchHistory,
  selectedBotId,
  onAccountUpdated,
  onInspectPlayer,
  onReviewMatch,
  onPlayOnline,
  onPlayVsBot,
  onOpenAuth,
  onLogout,
  onResetStats,
  isStandalone = false,
  onOpenInstall,
}) => {
  const [editing, setEditing] = useState(false);
  const [firstName, setFirstName] = useState(account?.firstName ?? '');
  const [lastName, setLastName] = useState(account?.lastName ?? '');
  const [country, setCountry] = useState(account?.country ?? 'Philippines');
  const [editAvatar, setEditAvatar] = useState(account?.avatarId ?? avatarId);
  const [newPassword, setNewPassword] = useState('');
  const [profileMsg, setProfileMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleUploadAvatarFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setProfileMsg(null);
    try {
      const compressed = await compressAvatarFileAsync(file);
      const res = await saveCustomAvatarAsync(playerId, compressed, Boolean(account));
      if (!res.ok) {
        setProfileMsg(`Saved locally, cloud note: ${res.error}`);
      } else {
        setProfileMsg('Profile photo updated!');
      }
      onChangeCustomAvatar(compressed);
    } catch (err) {
      setProfileMsg(err instanceof Error ? err.message : 'Could not upload image.');
    }
  };

  const handleClearCustomAvatar = async () => {
    await saveCustomAvatarAsync(playerId, null, Boolean(account)).catch(() => {});
    onChangeCustomAvatar(null);
    setProfileMsg('Switched back to cute mascot icon!');
  };

  const winRate =
    stats.gamesPlayed > 0 ? Math.round((stats.wins / stats.gamesPlayed) * 100) : 0;
  const aiWinRate =
    aiStats.gamesPlayed > 0 ? Math.round((aiStats.wins / aiStats.gamesPlayed) * 100) : 0;
  const activeBot = getBotById(selectedBotId);
  const rank = getRankForRating(playerRating);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!account) return;
    setSaving(true);
    setProfileMsg(null);
    const res = await updateProfileAsync(account, {
      firstName,
      lastName,
      country,
      avatarId: editAvatar,
    });
    if (!res.ok) {
      setSaving(false);
      setProfileMsg(res.error);
      return;
    }
    if (newPassword.trim()) {
      const pwRes = await updatePasswordAsync(newPassword.trim());
      if (!pwRes.ok) {
        setSaving(false);
        onAccountUpdated(res.account);
        setProfileMsg(`Profile saved, but password error: ${pwRes.error}`);
        return;
      }
    }
    setSaving(false);
    setNewPassword('');
    onAccountUpdated(res.account);
    setProfileMsg('Profile updated!');
    setEditing(false);
  };

  return (
    <div style={{ maxWidth: '1080px', margin: '0 auto', padding: '20px 16px 40px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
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
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleUploadAvatarFile}
            style={{ display: 'none' }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title="Upload custom profile photo"
            style={{
              position: 'relative',
              background: 'transparent',
              border: 'none',
              padding: 0,
              borderRadius: '999px',
            }}
          >
            <UserAvatarBadge
              name={playerName}
              userId={playerId}
              avatarId={avatarId}
              avatarUrl={avatarUrl}
              isGuest={isGuest}
              size={58}
            />
            <span
              style={{
                position: 'absolute',
                right: '-2px',
                bottom: '-2px',
                width: '22px',
                height: '22px',
                borderRadius: '999px',
                background: 'var(--accent)',
                color: '#fff',
                border: '2px solid var(--bg-card)',
                display: 'grid',
                placeItems: 'center',
              }}
            >
              <Camera size={11} />
            </span>
          </button>
          <div>
            <h1 style={{ margin: 0, fontSize: '1.35rem', fontWeight: 900 }}>{playerName}</h1>
            <div className="mono" style={{ fontSize: '0.78rem', color: 'var(--gold)', marginTop: '3px', fontWeight: 700 }}>
              {isGuest ? 'Guest · Unrated' : `${rank.title} · ${playerRating} Online Elo`}
            </div>
            {account?.country && (
              <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                {account.firstName} {account.lastName} · {account.country}
              </div>
            )}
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

          {account && (
            <button
              onClick={() => {
                setFirstName(account.firstName);
                setLastName(account.lastName);
                setCountry(account.country);
                setEditAvatar(account.avatarId);
                setEditing((v) => !v);
              }}
              className="eos-pill-btn"
              style={{ padding: '10px 13px', fontSize: '0.84rem' }}
            >
              <Edit3 size={14} /> Edit Profile
            </button>
          )}

          {isGuest && (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="eos-pill-btn"
              style={{ padding: '10px 14px', fontSize: '0.84rem' }}
            >
              <Upload size={14} /> Upload Photo
            </button>
          )}
          {isGuest && avatarUrl && (
            <button
              type="button"
              onClick={handleClearCustomAvatar}
              className="eos-pill-btn"
              style={{ padding: '10px 12px', fontSize: '0.82rem', color: '#fca5a5' }}
            >
              <Trash2 size={14} /> Use Cute Icon
            </button>
          )}

          {isGuest ? (
            <button onClick={onOpenAuth} className="eos-pill-btn" style={{ padding: '10px 14px', fontSize: '0.84rem', color: 'var(--gold)' }}>
              <LogIn size={15} /> Log In / Sign Up
            </button>
          ) : (
            <button onClick={onLogout} className="eos-pill-btn" style={{ padding: '10px 14px', fontSize: '0.84rem' }}>
              <LogOut size={15} /> Log Out
            </button>
          )}

          {isGuest && (stats.gamesPlayed > 0 || aiStats.gamesPlayed > 0) && (
            <button onClick={onResetStats} className="eos-pill-btn" style={{ padding: '10px 14px', fontSize: '0.82rem' }}>
              Reset
            </button>
          )}
        </div>
      </section>

      {profileMsg && (
        <div className="eos-glass" style={{ borderRadius: '12px', padding: '10px 14px', fontSize: '0.84rem', color: 'var(--emerald-bright)' }}>
          {profileMsg}
        </div>
      )}

      {editing && account && (
        <form
          onSubmit={handleSaveProfile}
          className="eos-glass"
          style={{ borderRadius: '16px', padding: '18px', display: 'flex', flexDirection: 'column', gap: '12px' }}
        >
          <div style={{ fontWeight: 800, fontSize: '0.96rem' }}>Edit Account Profile</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '10px' }}>
            <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
              First Name
              <input
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                style={{ width: '100%', marginTop: '4px', padding: '8px 10px', borderRadius: '8px', border: '1px solid var(--border-strong)', background: 'var(--bg-elev)', color: 'var(--text)' }}
              />
            </label>
            <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
              Last Name
              <input
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                style={{ width: '100%', marginTop: '4px', padding: '8px 10px', borderRadius: '8px', border: '1px solid var(--border-strong)', background: 'var(--bg-elev)', color: 'var(--text)' }}
              />
            </label>
            <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
              Country
              <select
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                style={{ width: '100%', marginTop: '4px', padding: '8px 10px', borderRadius: '8px', border: '1px solid var(--border-strong)', background: 'var(--bg-elev)', color: 'var(--text)' }}
              >
                {COUNTRIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </label>
            {isOnlineConfigured && (
              <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                  <KeyRound size={12} /> New Password (optional)
                </span>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Leave blank to keep"
                  style={{ width: '100%', marginTop: '4px', padding: '8px 10px', borderRadius: '8px', border: '1px solid var(--border-strong)', background: 'var(--bg-elev)', color: 'var(--text)' }}
                />
              </label>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
              {Array.from({ length: USER_AVATAR_COUNT }).map((_, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={async () => {
                    setEditAvatar(i);
                    if (avatarUrl) {
                      await saveCustomAvatarAsync(playerId, null, Boolean(account)).catch(() => {});
                      onChangeCustomAvatar(null);
                    }
                  }}
                  style={{
                    padding: '2px',
                    borderRadius: '999px',
                    border: !avatarUrl && editAvatar === i ? '2px solid var(--gold)' : '2px solid transparent',
                    background: 'transparent',
                  }}
                >
                  <UserAvatarBadge name={playerName} avatarId={i} isGuest={false} size={34} />
                </button>
              ))}
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="eos-pill-btn"
                style={{ padding: '7px 11px', fontSize: '0.78rem', color: 'var(--emerald-bright)' }}
              >
                <Upload size={13} /> Upload Photo
              </button>
              {avatarUrl && (
                <button
                  type="button"
                  onClick={handleClearCustomAvatar}
                  className="eos-pill-btn"
                  style={{ padding: '7px 10px', fontSize: '0.76rem', color: '#fca5a5' }}
                >
                  <Trash2 size={13} /> Remove Photo
                </button>
              )}
            </div>
            <button
              type="submit"
              disabled={saving}
              className="eos-cta-primary"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', borderRadius: '10px', padding: '9px 16px', fontWeight: 700, fontSize: '0.84rem' }}
            >
              <Save size={14} /> {saving ? 'Saving…' : 'Save Changes'}
            </button>
          </div>
        </form>
      )}

      {/* Ranked Online Stats vs Separate AI Practice Stats */}
      <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: '12px' }}>
        {[
          { label: 'Online Ranked Games', value: stats.gamesPlayed, sub: `${winRate}% win rate` },
          { label: 'Online W / D / L', value: `${stats.wins} / ${stats.draws} / ${stats.losses}`, sub: 'Affects Online Elo' },
          { label: 'AI Sparring Games', value: aiStats.gamesPlayed, sub: `${aiWinRate}% vs Bots (Unrated)` },
          { label: 'AI W / D / L', value: `${aiStats.wins} / ${aiStats.draws} / ${aiStats.losses}`, sub: 'Separate from Online Elo' },
        ].map((card) => (
          <div key={card.label} className="eos-glass" style={{ borderRadius: '14px', padding: '15px' }}>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '5px' }}>
              {card.label.includes('AI') && <Bot size={12} />} {card.label}
            </div>
            <div className="mono" style={{ fontSize: '1.35rem', fontWeight: 900, marginTop: '4px' }}>{card.value}</div>
            <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '2px' }}>{card.sub}</div>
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
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '360px', overflowY: 'auto' }}>
              {matchHistory.map((m) => (
                <div
                  key={m.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '8px',
                    padding: '9px 12px',
                    borderRadius: '10px',
                    background: 'var(--bg-elev)',
                    fontSize: '0.82rem',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 700 }}>
                      vs {m.opponent}{' '}
                      <span className="mono" style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 500 }}>
                        [{m.mode === 'online' ? 'Online' : m.mode === 'local' ? '2P' : 'AI'}]
                      </span>
                    </div>
                    <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                      {m.reason} · {m.movesCount} plies
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    {m.reviewSnapshots && m.reviewSnapshots.length > 0 && (
                      <button
                        onClick={() => onReviewMatch(m)}
                        className="eos-pill-btn"
                        style={{ padding: '4px 9px', fontSize: '0.71rem' }}
                      >
                        <Play size={11} /> Review
                      </button>
                    )}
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
                </div>
              ))}
            </div>
          )}
        </section>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <LeaderboardPanel currentUserId={account?.id} onInspectPlayer={onInspectPlayer} />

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

          <section className="eos-glass" style={{ borderRadius: '16px', padding: '18px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
              <Smartphone size={16} color="var(--accent)" />
              <h2 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 800 }}>Phone App Icon &amp; Offline Play</h2>
            </div>
            <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-muted)', lineHeight: 1.45 }}>
              Add EOS Philippine Chess to your phone&apos;s home screen so it launches full-screen like a native app with offline AI support.
            </p>
            {onOpenInstall && (
              <button
                onClick={onOpenInstall}
                className={isStandalone ? 'eos-pill-btn' : 'eos-cta-primary'}
                style={{
                  borderRadius: '10px',
                  padding: '9px 14px',
                  fontSize: '0.82rem',
                  fontWeight: 800,
                  alignSelf: 'flex-start',
                }}
              >
                {isStandalone ? 'Running as Installed App' : 'Install on Phone Home Screen'}
              </button>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
