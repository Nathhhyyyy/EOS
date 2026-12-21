import React, { useEffect, useMemo, useState } from 'react';
import {
  Bot,
  CheckCircle2,
  CloudUpload,
  Crown,
  Globe,
  HardDrive,
  Play,
  Plus,
  Swords,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { BotId } from '../engine/bots';
import { Side } from '../engine/eos';
import { OnlineRoom } from '../engine/onlineRooms';
import {
  addBotSeat,
  createCustomTournament,
  joinTournament,
  startTournament,
  TournamentEvent,
  TournamentFormat,
} from '../engine/tournaments';
import { isOnlineConfigured } from '../lib/supabase';
import { BotAvatar, UserAvatarBadge } from './BotAvatar';

interface TournamentsViewProps {
  playerId: string;
  playerName: string;
  playerRating: number;
  avatarId: number;
  isGuest: boolean;
  initialTab?: 'rooms' | 'tournaments';
  onlineRooms: OnlineRoom[];
  tournaments: TournamentEvent[];
  unsyncedLocalCount: number;
  syncMessage: string | null;
  onSyncLocalToCloud: () => void;
  onHostOnlineRoom: (minutes: number, increment: number, side: Side) => void;
  onJoinOnlineRoom: (room: OnlineRoom) => void;
  onEnterOnlineRoom: (room: OnlineRoom) => void;
  onCancelOnlineRoom: (room: OnlineRoom) => void;
  onUpdateTournament: (updated: TournamentEvent, isNew?: boolean) => void;
  onStartTournamentMatch: (params: {
    tournamentId: string;
    tournamentTitle: string;
    round: number;
    pairingId: string;
    matchId: string;
    opponentName: string;
    opponentRating: number;
    opponentBotId?: BotId;
    humanSide: Side;
    minutes: number;
    increment: number;
  }) => void;
  onOpenAuth: () => void;
}

export const TournamentsView: React.FC<TournamentsViewProps> = ({
  playerId,
  playerName,
  playerRating,
  avatarId,
  isGuest,
  initialTab = 'rooms',
  onlineRooms,
  tournaments,
  unsyncedLocalCount,
  syncMessage,
  onSyncLocalToCloud,
  onHostOnlineRoom,
  onJoinOnlineRoom,
  onEnterOnlineRoom,
  onCancelOnlineRoom,
  onUpdateTournament,
  onStartTournamentMatch,
  onOpenAuth,
}) => {
  const [lobbyTab, setLobbyTab] = useState<'rooms' | 'tournaments'>(initialTab);

  useEffect(() => {
    setLobbyTab(initialTab);
  }, [initialTab]);
  const [selectedId, setSelectedId] = useState<string>(tournaments[0]?.id ?? '');
  const [showCreate, setShowCreate] = useState(false);
  const [showHostRoom, setShowHostRoom] = useState(false);

  const [roomMinutes, setRoomMinutes] = useState(5);
  const [roomInc, setRoomInc] = useState(3);
  const [roomSide, setRoomSide] = useState<Side>('red');

  const [newTitle, setNewTitle] = useState('Manila Online Open');
  const [newFormat, setNewFormat] = useState<TournamentFormat>('Swiss');
  const [newMinutes, setNewMinutes] = useState(5);
  const [newInc, setNewInc] = useState(3);
  const [newRounds, setNewRounds] = useState(3);

  const activeEvent =
    tournaments.find((t) => t.id === selectedId) ?? tournaments[0] ?? null;

  const handleJoin = (ev: TournamentEvent) => {
    if (isGuest) {
      onOpenAuth();
      return;
    }
    const updated = joinTournament(ev, playerId, playerName, playerRating, avatarId);
    onUpdateTournament(updated);
    setSelectedId(updated.id);
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (isGuest) {
      onOpenAuth();
      return;
    }
    const created = createCustomTournament({
      title: newTitle,
      format: newFormat,
      minutes: Math.max(1, Math.min(60, newMinutes)),
      increment: Math.max(0, Math.min(30, newInc)),
      totalRounds: Math.max(2, Math.min(5, newRounds)),
      hostId: playerId,
    });
    const joined = joinTournament(created, playerId, playerName, playerRating, avatarId);
    onUpdateTournament(joined, true);
    setSelectedId(joined.id);
    setShowCreate(false);
  };

  const handleCreateRoom = (e: React.FormEvent) => {
    e.preventDefault();
    if (isGuest && isOnlineConfigured) {
      onOpenAuth();
      return;
    }
    onHostOnlineRoom(
      Math.max(1, Math.min(60, roomMinutes)),
      Math.max(0, Math.min(30, roomInc)),
      roomSide
    );
    setShowHostRoom(false);
  };

  const standings = useMemo(() => {
    if (!activeEvent) return [];
    return [...activeEvent.participants].sort(
      (a, b) => b.points - a.points || b.wins - a.wins || b.rating - a.rating
    );
  }, [activeEvent]);

  const currentRoundPairings = useMemo(() => {
    if (!activeEvent) return [];
    return activeEvent.pairings.filter((p) => p.round === activeEvent.currentRound);
  }, [activeEvent]);

  const myPairing = useMemo(() => {
    if (!activeEvent || activeEvent.status !== 'active') return null;
    const pair = currentRoundPairings.find(
      (p) => p.result === 'pending' && (p.redId === playerId || p.blueId === playerId)
    );
    if (!pair) return null;
    const humanSide: Side = pair.redId === playerId ? 'red' : 'blue';
    const oppId = humanSide === 'red' ? pair.blueId : pair.redId;
    const opp = activeEvent.participants.find((p) => p.id === oppId);
    if (!opp) return null;
    return { pair, humanSide, opp };
  }, [activeEvent, currentRoundPairings, playerId]);

  const pMap = useMemo(() => {
    if (!activeEvent) return new Map();
    return new Map(activeEvent.participants.map((p) => [p.id, p]));
  }, [activeEvent]);

  const alreadyJoined = Boolean(
    activeEvent?.participants.some((p) => p.id === playerId)
  );

  const openWaitingRooms = onlineRooms.filter((r) => r.status === 'waiting');
  const activePlayingRooms = onlineRooms.filter(
    (r) => r.status === 'playing' && (r.hostId === playerId || r.guestId === playerId)
  );

  return (
    <div style={{ maxWidth: '1100px', margin: '0 auto', padding: '20px 16px 40px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Clean Top Bar */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.4rem', fontWeight: 900 }}>Online Arena</h1>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '3px' }}>
            {isOnlineConfigured ? (
              <>
                <Globe size={13} color="var(--emerald-bright)" /> Global Cloud Sync · Live 1v1 &amp; Tournaments
              </>
            ) : (
              <>
                <HardDrive size={13} color="var(--gold)" /> Local Multi-Tab Sync · Connect Supabase for global cross-device play
              </>
            )}
          </div>
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button
            onClick={() => {
              if (isGuest && isOnlineConfigured) onOpenAuth();
              else {
                setLobbyTab('rooms');
                setShowHostRoom((v) => !v);
                setShowCreate(false);
              }
            }}
            className="eos-cta-primary"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              borderRadius: '10px',
              padding: '10px 16px',
              fontWeight: 800,
              fontSize: '0.86rem',
            }}
          >
            <Swords size={15} /> Host 1v1
          </button>

          <button
            onClick={() => {
              if (isGuest) onOpenAuth();
              else {
                setLobbyTab('tournaments');
                setShowCreate((v) => !v);
                setShowHostRoom(false);
              }
            }}
            className="eos-pill-btn"
            style={{
              padding: '10px 15px',
              fontWeight: 700,
              fontSize: '0.85rem',
            }}
          >
            <Plus size={15} /> New Tournament
          </button>
        </div>
      </div>

      {/* Mode Tabs */}
      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', gap: '6px' }}>
          <button
            onClick={() => setLobbyTab('rooms')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '7px',
              padding: '8px 14px',
              borderRadius: '10px',
              border: lobbyTab === 'rooms' ? '1.5px solid var(--emerald-bright)' : '1px solid var(--border)',
              background: lobbyTab === 'rooms' ? 'var(--gold-soft)' : 'var(--bg-card)',
              color: 'var(--text)',
              fontWeight: 700,
              fontSize: '0.84rem',
            }}
          >
            <Swords size={14} color={lobbyTab === 'rooms' ? 'var(--emerald-bright)' : undefined} />
            1v1 Tables ({openWaitingRooms.length + activePlayingRooms.length})
          </button>
          <button
            onClick={() => setLobbyTab('tournaments')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '7px',
              padding: '8px 14px',
              borderRadius: '10px',
              border: lobbyTab === 'tournaments' ? '1.5px solid var(--emerald-bright)' : '1px solid var(--border)',
              background: lobbyTab === 'tournaments' ? 'var(--gold-soft)' : 'var(--bg-card)',
              color: 'var(--text)',
              fontWeight: 700,
              fontSize: '0.84rem',
            }}
          >
            <Trophy size={14} color={lobbyTab === 'tournaments' ? 'var(--emerald-bright)' : undefined} />
            Tournaments ({tournaments.length})
          </button>
        </div>

        {isOnlineConfigured && unsyncedLocalCount > 0 && (
          <button
            onClick={onSyncLocalToCloud}
            className="eos-pill-btn"
            style={{ padding: '7px 12px', fontSize: '0.78rem', color: 'var(--gold)', borderColor: 'rgba(235,185,56,0.45)' }}
          >
            <CloudUpload size={14} /> Sync {unsyncedLocalCount} Local {unsyncedLocalCount === 1 ? 'Tournament' : 'Tournaments'} to Cloud
          </button>
        )}
      </div>

      {syncMessage && (
        <div
          className="eos-glass"
          style={{
            borderRadius: '12px',
            padding: '10px 14px',
            fontSize: '0.82rem',
            color: 'var(--emerald-bright)',
            borderColor: 'var(--border-strong)',
          }}
        >
          {syncMessage}
        </div>
      )}

      {/* Account Gate Notice for Guests */}
      {isGuest && (
        <div
          className="eos-glass"
          style={{
            borderRadius: '14px',
            padding: '14px 18px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            flexWrap: 'wrap',
          }}
        >
          <span style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>
            Sign in with an EOS account so your 1v1 matches, Elo, and hosted tournaments sync across all devices.
          </span>
          <button
            onClick={onOpenAuth}
            style={{
              background: 'var(--gold-soft)',
              color: 'var(--gold)',
              border: '1px solid rgba(235,185,56,0.45)',
              borderRadius: '9px',
              padding: '7px 14px',
              fontWeight: 700,
              fontSize: '0.82rem',
            }}
          >
            Log In / Sign Up
          </button>
        </div>
      )}

      {/* Host 1v1 Form */}
      {showHostRoom && (
        <form
          onSubmit={handleCreateRoom}
          className="eos-glass"
          style={{
            borderRadius: '16px',
            padding: '18px',
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
            gap: '10px',
            alignItems: 'end',
          }}
        >
          <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
            Minutes
            <input
              type="number"
              min={1}
              max={60}
              value={roomMinutes}
              onChange={(e) => setRoomMinutes(Number(e.target.value) || 5)}
              style={{
                width: '100%',
                marginTop: '4px',
                padding: '8px 10px',
                borderRadius: '8px',
                border: '1px solid var(--border-strong)',
                background: 'var(--bg-elev)',
                color: 'var(--text)',
              }}
            />
          </label>
          <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
            Increment (sec)
            <input
              type="number"
              min={0}
              max={30}
              value={roomInc}
              onChange={(e) => setRoomInc(Number(e.target.value) || 0)}
              style={{
                width: '100%',
                marginTop: '4px',
                padding: '8px 10px',
                borderRadius: '8px',
                border: '1px solid var(--border-strong)',
                background: 'var(--bg-elev)',
                color: 'var(--text)',
              }}
            />
          </label>
          <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
            Your Side
            <select
              value={roomSide}
              onChange={(e) => setRoomSide(e.target.value as Side)}
              style={{
                width: '100%',
                marginTop: '4px',
                padding: '8px 10px',
                borderRadius: '8px',
                border: '1px solid var(--border-strong)',
                background: 'var(--bg-elev)',
                color: 'var(--text)',
              }}
            >
              <option value="red">Red (First Move)</option>
              <option value="blue">Blue (Second)</option>
            </select>
          </label>
          <button
            type="submit"
            className="eos-cta-primary"
            style={{
              borderRadius: '9px',
              padding: '10px',
              fontWeight: 800,
              fontSize: '0.86rem',
            }}
          >
            Open Table
          </button>
        </form>
      )}

      {/* Create Tournament Form */}
      {showCreate && (
        <form
          onSubmit={handleCreate}
          className="eos-glass"
          style={{
            borderRadius: '16px',
            padding: '18px',
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
            gap: '10px',
            alignItems: 'end',
          }}
        >
          <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
            Title
            <input
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              maxLength={32}
              required
              style={{
                width: '100%',
                marginTop: '4px',
                padding: '8px 10px',
                borderRadius: '8px',
                border: '1px solid var(--border-strong)',
                background: 'var(--bg-elev)',
                color: 'var(--text)',
              }}
            />
          </label>
          <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
            Format
            <select
              value={newFormat}
              onChange={(e) => setNewFormat(e.target.value as TournamentFormat)}
              style={{
                width: '100%',
                marginTop: '4px',
                padding: '8px 10px',
                borderRadius: '8px',
                border: '1px solid var(--border-strong)',
                background: 'var(--bg-elev)',
                color: 'var(--text)',
              }}
            >
              <option value="Swiss">Swiss</option>
              <option value="Knockout">Knockout</option>
            </select>
          </label>
          <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
            Time (min | inc)
            <div style={{ display: 'flex', gap: '6px', marginTop: '4px' }}>
              <input
                type="number"
                min={1}
                max={60}
                value={newMinutes}
                onChange={(e) => setNewMinutes(Number(e.target.value) || 5)}
                style={{
                  width: '100%',
                  padding: '8px',
                  borderRadius: '8px',
                  border: '1px solid var(--border-strong)',
                  background: 'var(--bg-elev)',
                  color: 'var(--text)',
                }}
              />
              <input
                type="number"
                min={0}
                max={30}
                value={newInc}
                onChange={(e) => setNewInc(Number(e.target.value) || 0)}
                style={{
                  width: '100%',
                  padding: '8px',
                  borderRadius: '8px',
                  border: '1px solid var(--border-strong)',
                  background: 'var(--bg-elev)',
                  color: 'var(--text)',
                }}
              />
            </div>
          </label>
          <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
            Rounds
            <input
              type="number"
              min={2}
              max={5}
              value={newRounds}
              onChange={(e) => setNewRounds(Number(e.target.value) || 3)}
              style={{
                width: '100%',
                marginTop: '4px',
                padding: '8px 10px',
                borderRadius: '8px',
                border: '1px solid var(--border-strong)',
                background: 'var(--bg-elev)',
                color: 'var(--text)',
              }}
            />
          </label>
          <button
            type="submit"
            style={{
              background: 'var(--accent)',
              color: '#fff',
              border: 'none',
              borderRadius: '9px',
              padding: '10px',
              fontWeight: 700,
              fontSize: '0.86rem',
            }}
          >
            Launch
          </button>
        </form>
      )}

      {/* TAB 1: LIVE 1v1 TABLES */}
      {lobbyTab === 'rooms' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {activePlayingRooms.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div className="mono" style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--emerald-bright)' }}>
                YOUR ACTIVE 1v1 MATCHES
              </div>
              {activePlayingRooms.map((room) => {
                const isHost = room.hostId === playerId;
                const oppName = isHost ? room.guestName ?? 'Opponent' : room.hostName;
                const oppRating = isHost ? room.guestRating ?? 1200 : room.hostRating;
                return (
                  <div
                    key={room.id}
                    className="eos-glass"
                    style={{
                      borderRadius: '14px',
                      padding: '14px 18px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '12px',
                      borderColor: 'var(--emerald-bright)',
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 800, fontSize: '0.96rem' }}>
                        vs {oppName} ({oppRating})
                      </div>
                      <div className="mono" style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                        {room.minutes} | {room.increment} · Live 1v1
                      </div>
                    </div>
                    <button
                      onClick={() => onEnterOnlineRoom(room)}
                      className="eos-cta-primary"
                      style={{
                        borderRadius: '9px',
                        padding: '8px 16px',
                        fontWeight: 800,
                        fontSize: '0.84rem',
                      }}
                    >
                      <Play size={14} fill="currentColor" /> Enter Board
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {openWaitingRooms.length === 0 ? (
            <div
              className="eos-glass"
              style={{
                borderRadius: '18px',
                padding: '40px 24px',
                textAlign: 'center',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '12px',
              }}
            >
              <Swords size={28} color="var(--emerald-bright)" />
              <div style={{ fontWeight: 800, fontSize: '1.08rem' }}>No open 1v1 tables yet</div>
              <div style={{ fontSize: '0.86rem', color: 'var(--text-muted)', maxWidth: '400px' }}>
                Open a 1v1 table and another player on any phone or computer can click Join to start immediately.
              </div>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', justifyContent: 'center', marginTop: '4px' }}>
                {[
                  { label: '3 | 2 Blitz', min: 3, inc: 2 },
                  { label: '5 | 3 Rapid', min: 5, inc: 3 },
                  { label: '10 min Standard', min: 10, inc: 0 },
                ].map((c) => (
                  <button
                    key={c.label}
                    onClick={() => {
                      if (isGuest && isOnlineConfigured) onOpenAuth();
                      else onHostOnlineRoom(c.min, c.inc, 'red');
                    }}
                    className="eos-pill-btn"
                    style={{ padding: '9px 14px', fontSize: '0.82rem' }}
                  >
                    <Plus size={14} /> {c.label}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))', gap: '12px' }}>
              {openWaitingRooms.map((room) => {
                const isMine = room.hostId === playerId;
                return (
                  <div
                    key={room.id}
                    className="eos-glass"
                    style={{
                      borderRadius: '16px',
                      padding: '16px 18px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '12px',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                      <UserAvatarBadge
                        name={room.hostName}
                        avatarId={room.hostAvatarId}
                        isGuest={false}
                        size={36}
                      />
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 800, fontSize: '0.94rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {room.hostName}
                        </div>
                        <div className="mono" style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                          {room.hostRating} Elo · {room.minutes} | {room.increment} · {room.hostSide.toUpperCase()}
                        </div>
                      </div>
                    </div>

                    {isMine ? (
                      <button
                        onClick={() => onCancelOnlineRoom(room)}
                        className="eos-pill-btn"
                        style={{ padding: '7px 10px', fontSize: '0.76rem', color: '#fca5a5' }}
                      >
                        <X size={13} /> Cancel
                      </button>
                    ) : (
                      <button
                        onClick={() => {
                          if (isGuest && isOnlineConfigured) onOpenAuth();
                          else onJoinOnlineRoom(room);
                        }}
                        className="eos-cta-primary"
                        style={{
                          borderRadius: '9px',
                          padding: '8px 14px',
                          fontWeight: 800,
                          fontSize: '0.82rem',
                          flexShrink: 0,
                        }}
                      >
                        Join &amp; Play
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: TOURNAMENTS */}
      {lobbyTab === 'tournaments' && (tournaments.length === 0 ? (
        <div
          className="eos-glass"
          style={{
            borderRadius: '18px',
            padding: '44px 24px',
            textAlign: 'center',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '12px',
          }}
        >
          <Users size={28} color="var(--gold)" />
          <div style={{ fontWeight: 800, fontSize: '1.08rem' }}>No tournaments yet</div>
          <div style={{ fontSize: '0.86rem', color: 'var(--text-muted)', maxWidth: '380px' }}>
            Host an online Swiss or Knockout bracket, invite real players, and play rated rounds.
          </div>
          <button
            onClick={() => {
              if (isGuest) onOpenAuth();
              else setShowCreate(true);
            }}
            style={{
              marginTop: '6px',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              background: 'var(--accent)',
              color: '#fff',
              border: 'none',
              borderRadius: '10px',
              padding: '10px 18px',
              fontWeight: 700,
              fontSize: '0.88rem',
            }}
          >
            <Plus size={15} /> Create Tournament
          </button>
        </div>
      ) : (
        <div className="eos-home-grid">
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {tournaments.map((ev) => {
              const selected = activeEvent?.id === ev.id;
              const humanCount = ev.participants.filter((p) => p.isHuman).length;
              return (
                <div
                  key={ev.id}
                  onClick={() => setSelectedId(ev.id)}
                  className="eos-glass"
                  style={{
                    borderRadius: '14px',
                    padding: '16px 18px',
                    cursor: 'pointer',
                    border: selected ? '1.5px solid var(--gold)' : '1px solid var(--border)',
                    background: selected ? 'var(--bg-card-hover)' : 'var(--bg-card)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '12px',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 800, fontSize: '1rem' }}>{ev.title}</div>
                    <div className="mono" style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                      {ev.timeLabel} · {ev.format} · {ev.participants.length} players ({humanCount} online)
                    </div>
                  </div>

                  <span
                    className="mono"
                    style={{
                      fontSize: '0.7rem',
                      fontWeight: 700,
                      padding: '4px 9px',
                      borderRadius: '7px',
                      background:
                        ev.status === 'completed'
                          ? 'var(--gold-soft)'
                          : ev.status === 'active'
                            ? 'var(--emerald-soft)'
                            : 'var(--bg-elev)',
                      color:
                        ev.status === 'completed'
                          ? 'var(--gold)'
                          : ev.status === 'active'
                            ? 'var(--emerald-bright)'
                            : 'var(--text-muted)',
                      textTransform: 'uppercase',
                      flexShrink: 0,
                    }}
                  >
                    {ev.status === 'active' ? `Rd ${ev.currentRound}/${ev.totalRounds}` : ev.status}
                  </span>
                </div>
              );
            })}
          </div>

          {activeEvent && (
            <div
              className="eos-glass"
              style={{
                borderRadius: '16px',
                padding: '20px',
                display: 'flex',
                flexDirection: 'column',
                gap: '16px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                <div>
                  <h2 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800 }}>{activeEvent.title}</h2>
                  <div className="mono" style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                    {activeEvent.format} · {activeEvent.timeLabel} · {activeEvent.totalRounds} rounds
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                  {activeEvent.status === 'open' && !alreadyJoined && (
                    <button
                      onClick={() => handleJoin(activeEvent)}
                      style={{
                        background: 'var(--accent)',
                        color: '#fff',
                        border: 'none',
                        borderRadius: '9px',
                        padding: '8px 14px',
                        fontWeight: 700,
                        fontSize: '0.84rem',
                      }}
                    >
                      Join
                    </button>
                  )}

                  {activeEvent.status === 'open' && alreadyJoined && (
                    <>
                      <button
                        onClick={() => onUpdateTournament(addBotSeat(activeEvent))}
                        className="eos-pill-btn"
                        title="Optional: fill an empty seat with an AI player"
                        style={{ padding: '7px 11px', fontSize: '0.76rem' }}
                      >
                        <Bot size={13} /> + AI Seat
                      </button>
                      <button
                        disabled={activeEvent.participants.length < 2}
                        onClick={() => onUpdateTournament(startTournament(activeEvent))}
                        style={{
                          background:
                            activeEvent.participants.length >= 2 ? 'var(--accent)' : 'var(--bg-elev)',
                          color:
                            activeEvent.participants.length >= 2 ? '#fff' : 'var(--text-muted)',
                          border: 'none',
                          borderRadius: '9px',
                          padding: '8px 14px',
                          fontWeight: 700,
                          fontSize: '0.84rem',
                          opacity: activeEvent.participants.length >= 2 ? 1 : 0.5,
                        }}
                      >
                        Start
                      </button>
                    </>
                  )}
                </div>
              </div>

              {activeEvent.status === 'open' && activeEvent.participants.length < 2 && (
                <div style={{ padding: '12px', borderRadius: '11px', background: 'var(--bg-elev)', fontSize: '0.82rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Users size={15} /> Waiting for players to join. Anyone signed in on another device can click Join!
                </div>
              )}

              {myPairing && (
                <div
                  style={{
                    padding: '13px',
                    borderRadius: '12px',
                    background: 'var(--emerald-soft)',
                    border: '1px solid rgba(56, 189, 248, 0.4)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '10px',
                    flexWrap: 'wrap',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    {myPairing.opp.botId ? (
                      <BotAvatar botId={myPairing.opp.botId} size={34} />
                    ) : (
                      <UserAvatarBadge
                        name={myPairing.opp.name}
                        avatarId={myPairing.opp.avatarId}
                        isGuest={false}
                        size={34}
                      />
                    )}
                    <div>
                      <div className="mono" style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--emerald-bright)' }}>
                        ROUND {activeEvent.currentRound} · {myPairing.humanSide.toUpperCase()}
                      </div>
                      <div style={{ fontWeight: 800, fontSize: '0.92rem' }}>
                        vs {myPairing.opp.name} ({myPairing.opp.rating})
                      </div>
                    </div>
                  </div>

                  <button
                    onClick={() =>
                      onStartTournamentMatch({
                        tournamentId: activeEvent.id,
                        tournamentTitle: activeEvent.title,
                        round: activeEvent.currentRound,
                        pairingId: myPairing.pair.id,
                        matchId: myPairing.pair.id,
                        opponentName: myPairing.opp.name,
                        opponentRating: myPairing.opp.rating,
                        opponentBotId: myPairing.opp.botId,
                        humanSide: myPairing.humanSide,
                        minutes: activeEvent.minutes,
                        increment: activeEvent.increment,
                      })
                    }
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      background: 'var(--accent)',
                      color: '#fff',
                      border: 'none',
                      borderRadius: '9px',
                      padding: '9px 15px',
                      fontWeight: 800,
                      fontSize: '0.84rem',
                    }}
                  >
                    <Play size={14} fill="currentColor" /> Play
                  </button>
                </div>
              )}

              {activeEvent.status === 'completed' && standings[0] && (
                <div
                  style={{
                    padding: '12px',
                    borderRadius: '11px',
                    background: 'var(--gold-soft)',
                    border: '1px solid rgba(235, 185, 56, 0.4)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '9px',
                    fontSize: '0.88rem',
                  }}
                >
                  <Crown size={18} color="var(--gold)" />
                  <strong>Winner: {standings[0].name}</strong> ({standings[0].points} pts)
                </div>
              )}

              <div>
                <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '8px' }}>
                  Players ({standings.length})
                </div>
                {standings.length === 0 ? (
                  <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)', padding: '8px 0' }}>
                    No players joined yet.
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                    {standings.map((p, idx) => (
                      <div
                        key={p.id}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '10px',
                          padding: '8px 10px',
                          borderRadius: '10px',
                          background: p.id === playerId ? 'rgba(56, 189, 248, 0.14)' : 'var(--bg-elev)',
                          fontSize: '0.82rem',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '9px' }}>
                          <span className="mono" style={{ width: '18px', fontWeight: 700, color: idx === 0 ? 'var(--gold)' : 'var(--text-muted)' }}>
                            {idx + 1}
                          </span>
                          {p.botId ? (
                            <BotAvatar botId={p.botId} size={24} />
                          ) : (
                            <UserAvatarBadge name={p.name} avatarId={p.avatarId} isGuest={false} size={24} />
                          )}
                          <span style={{ fontWeight: p.id === playerId ? 800 : 600 }}>{p.name}</span>
                          <span className="mono" style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                            {p.rating}
                          </span>
                        </div>
                        <span className="mono" style={{ fontWeight: 800, color: 'var(--gold)' }}>
                          {p.points} pts
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {currentRoundPairings.length > 0 && (
                <div>
                  <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '7px' }}>
                    Round {activeEvent.currentRound} Pairings
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                    {currentRoundPairings.map((pair) => {
                      const redP = pMap.get(pair.redId);
                      const blueP = pMap.get(pair.blueId);
                      return (
                        <div
                          key={pair.id}
                          className="mono"
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            padding: '7px 10px',
                            borderRadius: '9px',
                            background: 'var(--bg-elev)',
                            fontSize: '0.75rem',
                          }}
                        >
                          <span>
                            <span style={{ color: '#fca5a5' }}>{redP?.name ?? 'Red'}</span> vs{' '}
                            <span style={{ color: '#93c5fd' }}>{blueP?.name ?? 'Blue'}</span>
                          </span>
                          <span style={{ color: pair.result === 'pending' ? 'var(--gold)' : 'var(--emerald-bright)' }}>
                            {pair.result === 'pending' ? (
                              'Live'
                            ) : (
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                <CheckCircle2 size={12} />
                                {pair.result === 'draw' ? '½-½' : pair.result === 'red' ? '1-0' : '0-1'}
                              </span>
                            )}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      ))}
    </div>
  );
};
