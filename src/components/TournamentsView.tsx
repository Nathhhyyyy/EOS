import React, { useEffect, useMemo, useState } from 'react';
import {
  Bot,
  Check,
  CheckCircle2,
  CloudUpload,
  Crown,
  Eye,
  Globe,
  HardDrive,
  Link2,
  Lock,
  Play,
  Plus,
  Swords,
  Trash2,
  Trophy,
  UserMinus,
  Users,
  X,
} from 'lucide-react';
import { BotId } from '../engine/bots';
import { Side } from '../engine/eos';
import { OnlineRoom } from '../engine/onlineRooms';
import {
  addBotSeat,
  addTournamentChatMessage,
  computeBuchholzStandings,
  createCustomTournament,
  joinTournament,
  removeTournamentParticipant,
  startTournament,
  togglePlayerReady,
  TournamentEvent,
  TournamentFormat,
} from '../engine/tournaments';
import { isOnlineConfigured } from '../lib/supabase';
import { BotAvatar, UserAvatarBadge } from './BotAvatar';
import { KnockoutBracket } from './KnockoutBracket';
import { LeaderboardPanel } from './LeaderboardPanel';
import { MatchChatPanel } from './MatchChatPanel';

export type OnlineLobbyTab = 'rooms' | 'tournaments' | 'leaderboard';

interface TournamentsViewProps {
  playerId: string;
  playerName: string;
  playerRating: number;
  avatarId: number;
  isGuest: boolean;
  initialTab?: OnlineLobbyTab;
  initialTournamentId?: string | null;
  onlineRooms: OnlineRoom[];
  tournaments: TournamentEvent[];
  unsyncedLocalCount: number;
  syncMessage: string | null;
  onSyncLocalToCloud: () => void;
  onHostOnlineRoom: (
    minutes: number,
    increment: number,
    side: Side,
    isPrivate?: boolean,
    password?: string
  ) => void;
  onJoinOnlineRoom: (room: OnlineRoom, password?: string) => void;
  onEnterOnlineRoom: (room: OnlineRoom) => void;
  onSpectateOnlineRoom: (room: OnlineRoom) => void;
  onCancelOnlineRoom: (room: OnlineRoom) => void;
  onUpdateTournament: (updated: TournamentEvent, isNew?: boolean) => void;
  onDeleteTournament: (tournamentId: string) => void;
  onInspectPlayer: (usernameOrId: string) => void;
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
    spectatorMode?: boolean;
    spectatorRedName?: string;
    spectatorBlueName?: string;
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
  initialTournamentId = null,
  onlineRooms,
  tournaments,
  unsyncedLocalCount,
  syncMessage,
  onSyncLocalToCloud,
  onHostOnlineRoom,
  onJoinOnlineRoom,
  onEnterOnlineRoom,
  onSpectateOnlineRoom,
  onCancelOnlineRoom,
  onUpdateTournament,
  onDeleteTournament,
  onInspectPlayer,
  onStartTournamentMatch,
  onOpenAuth,
}) => {
  const [lobbyTab, setLobbyTab] = useState<OnlineLobbyTab>(initialTab);
  const [selectedId, setSelectedId] = useState<string>(
    initialTournamentId ?? tournaments[0]?.id ?? ''
  );
  const [tourneyDetailTab, setTourneyDetailTab] = useState<'overview' | 'standings' | 'chat'>(
    'overview'
  );
  const [showCreate, setShowCreate] = useState(false);
  const [showHostRoom, setShowHostRoom] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [roomMinutes, setRoomMinutes] = useState(5);
  const [roomInc, setRoomInc] = useState(3);
  const [roomSide, setRoomSide] = useState<Side>('red');
  const [roomPrivate, setRoomPrivate] = useState(false);
  const [roomPassword, setRoomPassword] = useState('');

  const [pwPromptRoom, setPwPromptRoom] = useState<OnlineRoom | null>(null);
  const [pwInput, setPwInput] = useState('');

  const [newTitle, setNewTitle] = useState('Manila Online Open');
  const [newFormat, setNewFormat] = useState<TournamentFormat>('Swiss');
  const [newMinutes, setNewMinutes] = useState(5);
  const [newInc, setNewInc] = useState(3);
  const [newRounds, setNewRounds] = useState(3);

  useEffect(() => {
    setLobbyTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (initialTournamentId) {
      setSelectedId(initialTournamentId);
      setLobbyTab('tournaments');
    }
  }, [initialTournamentId]);

  const activeEvent =
    tournaments.find((t) => t.id === selectedId) ?? tournaments[0] ?? null;

  const copyInviteLink = (paramKey: 'room' | 'tourney', id: string) => {
    const url = `${window.location.origin}/?${paramKey}=${encodeURIComponent(id)}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedId(id);
    window.setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 2000);
  };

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
      roomSide,
      roomPrivate,
      roomPassword
    );
    setShowHostRoom(false);
    setRoomPrivate(false);
    setRoomPassword('');
  };

  const standings = useMemo(() => {
    if (!activeEvent) return [];
    return computeBuchholzStandings(activeEvent.participants, activeEvent.pairings);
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
  const amTournamentHost = Boolean(
    activeEvent && (!activeEvent.hostId || activeEvent.hostId === playerId)
  );
  const amReady = Boolean(activeEvent?.readyPlayerIds?.includes(playerId));

  const openWaitingRooms = onlineRooms.filter((r) => r.status === 'waiting');
  const myActiveRooms = onlineRooms.filter(
    (r) => r.status === 'playing' && (r.hostId === playerId || r.guestId === playerId)
  );
  const spectatableRooms = onlineRooms.filter(
    (r) => r.status === 'playing' && r.hostId !== playerId && r.guestId !== playerId
  );

  return (
    <div
      className="eos-fade-up"
      style={{ maxWidth: '1120px', margin: '0 auto', padding: '20px 16px 40px', display: 'flex', flexDirection: 'column', gap: '16px' }}
    >
      {/* Streamlined Segmented Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <h1 style={{ margin: 0, fontSize: '1.38rem', fontWeight: 900 }}>Online Arena</h1>
          <span
            className="mono"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              padding: '3px 9px',
              borderRadius: '999px',
              background: 'var(--bg-elev)',
              border: '1px solid var(--border)',
              fontSize: '0.7rem',
              color: 'var(--text-muted)',
            }}
          >
            {isOnlineConfigured ? (
              <>
                <Globe size={11} color="var(--emerald-bright)" /> Global Cloud
              </>
            ) : (
              <>
                <HardDrive size={11} color="var(--gold)" /> Local Sync
              </>
            )}
          </span>
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center', width: '100%' }}>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
              gap: '4px',
              padding: '4px',
              borderRadius: '12px',
              background: 'var(--bg-elev)',
              border: '1px solid var(--border)',
              flex: 1,
              minWidth: '250px',
            }}
          >
            {(
              [
                {
                  id: 'rooms',
                  label: `1v1 (${openWaitingRooms.length + myActiveRooms.length + spectatableRooms.length})`,
                  icon: <Swords size={14} />,
                },
                {
                  id: 'tournaments',
                  label: `Tourney (${tournaments.length})`,
                  icon: <Trophy size={14} />,
                },
                {
                  id: 'leaderboard',
                  label: 'Ranks',
                  icon: <Crown size={14} />,
                },
              ] as const
            ).map((tab) => {
              const active = lobbyTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setLobbyTab(tab.id)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px',
                    minHeight: '38px',
                    padding: '7px 8px',
                    borderRadius: '9px',
                    border: 'none',
                    background: active ? 'var(--bg-card-hover)' : 'transparent',
                    color: active ? 'var(--text)' : 'var(--text-muted)',
                    fontWeight: active ? 800 : 600,
                    fontSize: '0.8rem',
                    whiteSpace: 'nowrap',
                  }}
                >
                  <span style={{ color: active ? 'var(--emerald-bright)' : undefined, display: 'grid', placeItems: 'center' }}>
                    {tab.icon}
                  </span>
                  {tab.label}
                </button>
              );
            })}
          </div>

          {lobbyTab !== 'leaderboard' && (
            <button
              onClick={() => {
                if (lobbyTab === 'tournaments') {
                  if (isGuest) onOpenAuth();
                  else {
                    setShowCreate((v) => !v);
                    setShowHostRoom(false);
                  }
                } else {
                  if (isGuest && isOnlineConfigured) onOpenAuth();
                  else {
                    setShowHostRoom((v) => !v);
                    setShowCreate(false);
                  }
                }
              }}
              className="eos-cta-primary"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '7px',
                minHeight: '42px',
                borderRadius: '11px',
                padding: '9px 16px',
                fontWeight: 800,
                fontSize: '0.88rem',
              }}
            >
              <Plus size={15} />
              {lobbyTab === 'tournaments' ? 'New Tournament' : 'Host 1v1'}
            </button>
          )}
        </div>
      </div>

      {isOnlineConfigured && unsyncedLocalCount > 0 && (
        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button
            onClick={onSyncLocalToCloud}
            className="eos-pill-btn"
            style={{ padding: '7px 12px', fontSize: '0.78rem', color: 'var(--gold)', borderColor: 'rgba(235,185,56,0.45)' }}
          >
            <CloudUpload size={14} /> Sync {unsyncedLocalCount} Local {unsyncedLocalCount === 1 ? 'Tournament' : 'Tournaments'}
          </button>
        </div>
      )}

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
            Sign in with an EOS account so your 1v1 matches, Online Elo, and tournaments sync globally.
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

      {/* Host 1v1 Form (with Private + Password option) */}
      {showHostRoom && (
        <form
          onSubmit={handleCreateRoom}
          className="eos-glass"
          style={{
            borderRadius: '16px',
            padding: '18px',
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))',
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
              <option value="red">1st Move (Dark)</option>
              <option value="blue">2nd Move (Light)</option>
            </select>
          </label>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.76rem', color: 'var(--text-muted)', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={roomPrivate}
                onChange={(e) => setRoomPrivate(e.target.checked)}
              />
              <Lock size={12} /> Private (Password)
            </label>
            {roomPrivate && (
              <input
                type="text"
                value={roomPassword}
                onChange={(e) => setRoomPassword(e.target.value)}
                placeholder="Enter room password"
                required
                maxLength={24}
                style={{
                  width: '100%',
                  padding: '8px 10px',
                  borderRadius: '8px',
                  border: '1px solid var(--border-strong)',
                  background: 'var(--bg-elev)',
                  color: 'var(--text)',
                  fontSize: '0.82rem',
                }}
              />
            )}
          </div>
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

      {/* Password Prompt for Joining Private Room */}
      {pwPromptRoom && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onJoinOnlineRoom(pwPromptRoom, pwInput);
            setPwPromptRoom(null);
            setPwInput('');
          }}
          className="eos-glass"
          style={{
            borderRadius: '14px',
            padding: '14px 16px',
            borderColor: 'var(--gold)',
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            flexWrap: 'wrap',
          }}
        >
          <Lock size={16} color="var(--gold)" />
          <span style={{ fontSize: '0.85rem', fontWeight: 700 }}>
            Password for {pwPromptRoom.hostName}&apos;s private table:
          </span>
          <input
            type="password"
            value={pwInput}
            onChange={(e) => setPwInput(e.target.value)}
            autoFocus
            required
            placeholder="Password"
            style={{
              padding: '7px 10px',
              borderRadius: '8px',
              border: '1px solid var(--border-strong)',
              background: 'var(--bg-elev)',
              color: 'var(--text)',
              fontSize: '0.84rem',
            }}
          />
          <button
            type="submit"
            className="eos-cta-primary"
            style={{ borderRadius: '8px', padding: '7px 14px', fontWeight: 700, fontSize: '0.82rem' }}
          >
            Join
          </button>
          <button
            type="button"
            onClick={() => {
              setPwPromptRoom(null);
              setPwInput('');
            }}
            className="eos-pill-btn"
            style={{ padding: '7px 10px', fontSize: '0.8rem' }}
          >
            Cancel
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
              <option value="Swiss">Swiss (Buchholz)</option>
              <option value="Knockout">Knockout Bracket</option>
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
            className="eos-cta-primary"
            style={{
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
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {myActiveRooms.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div className="mono" style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--emerald-bright)' }}>
                YOUR ACTIVE 1v1 MATCHES
              </div>
              {myActiveRooms.map((room) => {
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
                      <Play size={14} fill="currentColor" /> Resume Match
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
                padding: '38px 24px',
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
                Open a public or password-locked 1v1 table and send the link to challenge anyone live.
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
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(305px, 1fr))', gap: '12px' }}>
              {openWaitingRooms.map((room) => {
                const isMine = room.hostId === playerId;
                return (
                  <div
                    key={room.id}
                    className="eos-glass"
                    style={{
                      borderRadius: '16px',
                      padding: '15px 17px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '10px',
                    }}
                  >
                    <button
                      onClick={() => onInspectPlayer(room.hostName)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '10px',
                        minWidth: 0,
                        background: 'transparent',
                        border: 'none',
                        color: 'inherit',
                        textAlign: 'left',
                        padding: 0,
                      }}
                    >
                      <UserAvatarBadge
                        name={room.hostName}
                        userId={room.hostId}
                        avatarId={room.hostAvatarId}
                        isGuest={false}
                        size={36}
                      />
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 800, fontSize: '0.94rem', display: 'flex', alignItems: 'center', gap: '5px' }}>
                          {room.isPrivate && <Lock size={12} color="var(--gold)" />}
                          <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {room.hostName}
                          </span>
                        </div>
                        <div className="mono" style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                          {room.hostRating} Elo · {room.minutes}|{room.increment} · {room.hostSide === 'red' ? '1st' : '2nd'}
                        </div>
                      </div>
                    </button>

                    <div style={{ display: 'flex', gap: '6px', flexShrink: 0 }}>
                      <button
                        onClick={() => copyInviteLink('room', room.id)}
                        title="Copy invite link"
                        className="eos-pill-btn"
                        style={{ padding: '7px 8px', fontSize: '0.74rem' }}
                      >
                        {copiedId === room.id ? <Check size={13} color="var(--emerald-bright)" /> : <Link2 size={13} />}
                      </button>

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
                            if (isGuest && isOnlineConfigured) {
                              onOpenAuth();
                              return;
                            }
                            if (room.isPrivate) {
                              setPwPromptRoom(room);
                              setPwInput('');
                            } else {
                              onJoinOnlineRoom(room);
                            }
                          }}
                          className="eos-cta-primary"
                          style={{
                            borderRadius: '9px',
                            padding: '8px 13px',
                            fontWeight: 800,
                            fontSize: '0.8rem',
                          }}
                        >
                          Join
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Live Spectatable Games */}
          {spectatableRooms.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '4px' }}>
              <div className="mono" style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted)' }}>
                WATCH LIVE MATCHES ({spectatableRooms.length})
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '10px' }}>
                {spectatableRooms.map((room) => (
                  <div
                    key={room.id}
                    className="eos-glass"
                    style={{
                      borderRadius: '14px',
                      padding: '12px 15px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '10px',
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 700, fontSize: '0.88rem' }}>
                        {room.hostName} vs {room.guestName ?? 'Player'}
                      </div>
                      <div className="mono" style={{ fontSize: '0.71rem', color: 'var(--text-muted)' }}>
                        {room.minutes}|{room.increment} · In Progress
                      </div>
                    </div>
                    <button
                      onClick={() => onSpectateOnlineRoom(room)}
                      className="eos-pill-btn"
                      style={{ padding: '7px 12px', fontSize: '0.78rem', color: 'var(--emerald-bright)' }}
                    >
                      <Eye size={13} /> Watch
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: TOURNAMENTS */}
      {lobbyTab === 'tournaments' &&
        (tournaments.length === 0 ? (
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
              Host a Swiss or Knockout bracket, share the invite link, and play rated rounds.
            </div>
            <button
              onClick={() => {
                if (isGuest) onOpenAuth();
                else setShowCreate(true);
              }}
              className="eos-cta-primary"
              style={{
                marginTop: '6px',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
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
          <div className="eos-tourney-split">
            {/* Compact horizontal switcher on phones (only shown if 2+ events exist, preventing duplicate card clutter) */}
            {tournaments.length > 1 && (
              <div className="eos-tourney-pills-mobile">
                {tournaments.map((ev) => {
                  const selected = activeEvent?.id === ev.id;
                  return (
                    <button
                      key={ev.id}
                      onClick={() => setSelectedId(ev.id)}
                      className="eos-pill-btn"
                      style={{
                        padding: '8px 12px',
                        minHeight: '38px',
                        fontSize: '0.82rem',
                        whiteSpace: 'nowrap',
                        border: selected ? '1.5px solid var(--gold)' : '1px solid var(--border)',
                        background: selected ? 'var(--gold-soft)' : 'var(--bg-elev)',
                        color: selected ? 'var(--text)' : 'var(--text-muted)',
                      }}
                    >
                      <span>{ev.title}</span>
                      <span className="mono" style={{ fontSize: '0.7rem', color: 'var(--emerald-bright)' }}>
                        {ev.status === 'active'
                          ? `Rd ${ev.currentRound}/${ev.format === 'Knockout' ? Math.max(1, Math.ceil(Math.log2(Math.max(2, ev.participants.length)))) : ev.totalRounds}`
                          : ev.status}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="eos-tourney-list-desktop">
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
                      {ev.status === 'active'
                        ? `Rd ${ev.currentRound}/${ev.format === 'Knockout' ? Math.max(1, Math.ceil(Math.log2(Math.max(2, ev.participants.length)))) : ev.totalRounds}`
                        : ev.status}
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
                    <div className="mono" style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: '3px' }}>
                      {activeEvent.format} · {activeEvent.timeLabel} ·{' '}
                      {activeEvent.format === 'Knockout'
                        ? `${Math.max(1, Math.ceil(Math.log2(Math.max(2, activeEvent.participants.length))))} ${Math.max(1, Math.ceil(Math.log2(Math.max(2, activeEvent.participants.length)))) === 1 ? 'round' : 'rounds'}`
                        : `${activeEvent.totalRounds} rounds`}
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                    <button
                      onClick={() => copyInviteLink('tourney', activeEvent.id)}
                      className="eos-pill-btn"
                      title="Copy tournament invite link"
                      style={{ padding: '7px 10px', fontSize: '0.76rem' }}
                    >
                      {copiedId === activeEvent.id ? <Check size={13} color="var(--emerald-bright)" /> : <Link2 size={13} />}
                      {copiedId === activeEvent.id ? 'Copied' : 'Invite'}
                    </button>

                    {activeEvent.status === 'open' && !alreadyJoined && (
                      <button
                        onClick={() => handleJoin(activeEvent)}
                        className="eos-cta-primary"
                        style={{ borderRadius: '9px', padding: '8px 14px', fontWeight: 700, fontSize: '0.84rem' }}
                      >
                        Join
                      </button>
                    )}

                    {activeEvent.status === 'open' && alreadyJoined && (
                      <>
                        <button
                          onClick={() => onUpdateTournament(togglePlayerReady(activeEvent, playerId))}
                          className="eos-pill-btn"
                          style={{
                            padding: '7px 11px',
                            fontSize: '0.76rem',
                            color: amReady ? 'var(--emerald-bright)' : undefined,
                            borderColor: amReady ? 'var(--emerald-bright)' : undefined,
                          }}
                        >
                          <CheckCircle2 size={13} /> {amReady ? 'Ready ✓' : 'Ready?'}
                        </button>
                        <button
                          onClick={() => onUpdateTournament(addBotSeat(activeEvent))}
                          className="eos-pill-btn"
                          title="Optional: fill an empty seat with an AI player"
                          style={{ padding: '7px 11px', fontSize: '0.76rem' }}
                        >
                          <Bot size={13} /> + AI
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

                    {amTournamentHost &&
                      (activeEvent.status === 'completed' || activeEvent.status === 'open') && (
                        <button
                          onClick={() => onDeleteTournament(activeEvent.id)}
                          className="eos-pill-btn"
                          title="Delete tournament"
                          style={{ padding: '7px 10px', fontSize: '0.76rem', color: '#fca5a5' }}
                        >
                          <Trash2 size={13} /> Delete
                        </button>
                      )}
                  </div>
                </div>

                {activeEvent.status === 'open' && activeEvent.participants.length < 2 && (
                  <div style={{ padding: '12px', borderRadius: '11px', background: 'var(--bg-elev)', fontSize: '0.82rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Users size={15} /> Share the Invite link above so other players can click Join!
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
                          userId={myPairing.opp.id}
                          avatarId={myPairing.opp.avatarId}
                          isGuest={false}
                          size={34}
                        />
                      )}
                      <div>
                        <div className="mono" style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--emerald-bright)' }}>
                          ROUND {activeEvent.currentRound} · {myPairing.humanSide === 'red' ? '1ST (DARK)' : '2ND (LIGHT)'}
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
                      className="eos-cta-primary"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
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
                      padding: '12px 14px',
                      borderRadius: '12px',
                      background: 'var(--gold-soft)',
                      border: '1px solid rgba(235, 185, 56, 0.4)',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '10px',
                      fontSize: '0.9rem',
                    }}
                  >
                    <Crown size={18} color="var(--gold)" />
                    <strong>Champion: {standings[0].name}</strong>
                    <span className="mono" style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      ({standings[0].points} pts)
                    </span>
                  </div>
                )}

                {/* Clean Sub-Tabs inside Tournament Card (Matches | Standings | Chat) */}
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(3, 1fr)',
                    gap: '4px',
                    padding: '4px',
                    borderRadius: '11px',
                    background: 'var(--bg-elev)',
                  }}
                >
                  {(
                    [
                      {
                        id: 'overview',
                        label: activeEvent.format === 'Knockout' ? 'Bracket & Matches' : 'Matches',
                      },
                      { id: 'standings', label: `Players (${standings.length})` },
                      {
                        id: 'chat',
                        label: `Chat${activeEvent.chat?.length ? ` (${activeEvent.chat.length})` : ''}`,
                      },
                    ] as const
                  ).map((sub) => {
                    const active = tourneyDetailTab === sub.id;
                    return (
                      <button
                        key={sub.id}
                        onClick={() => setTourneyDetailTab(sub.id)}
                        style={{
                          minHeight: '36px',
                          padding: '6px 8px',
                          borderRadius: '8px',
                          border: 'none',
                          background: active ? 'var(--bg-card-hover)' : 'transparent',
                          color: active ? 'var(--text)' : 'var(--text-muted)',
                          fontWeight: active ? 800 : 600,
                          fontSize: '0.8rem',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {sub.label}
                      </button>
                    );
                  })}
                </div>

                {/* SUB-TAB 1: Bracket & Round Pairings */}
                {tourneyDetailTab === 'overview' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    {activeEvent.format === 'Knockout' && activeEvent.status !== 'open' && (
                      <KnockoutBracket
                        event={activeEvent}
                        participantMap={pMap}
                        onInspectPlayer={onInspectPlayer}
                      />
                    )}

                    {currentRoundPairings.length > 0 ? (
                      <div>
                        <div style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '7px' }}>
                          Round {activeEvent.currentRound} Pairings
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                          {currentRoundPairings.map((pair) => {
                            const redP = pMap.get(pair.redId);
                            const blueP = pMap.get(pair.blueId);
                            const canSpectate =
                              pair.result === 'pending' &&
                              redP?.isHuman &&
                              blueP?.isHuman &&
                              pair.redId !== playerId &&
                              pair.blueId !== playerId;
                            return (
                              <div
                                key={pair.id}
                                className="mono"
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'space-between',
                                  padding: '9px 12px',
                                  borderRadius: '10px',
                                  background: 'var(--bg-elev)',
                                  fontSize: '0.8rem',
                                }}
                              >
                                <span>
                                  <span style={{ color: '#fca5a5' }}>{redP?.name ?? '1st'}</span> vs{' '}
                                  <span style={{ color: '#93c5fd' }}>{blueP?.name ?? '2nd'}</span>
                                </span>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                  {canSpectate && (
                                    <button
                                      onClick={() =>
                                        onStartTournamentMatch({
                                          tournamentId: activeEvent.id,
                                          tournamentTitle: activeEvent.title,
                                          round: activeEvent.currentRound,
                                          pairingId: pair.id,
                                          matchId: pair.id,
                                          opponentName: `${redP?.name} vs ${blueP?.name}`,
                                          opponentRating: redP?.rating ?? 1200,
                                          humanSide: 'red',
                                          minutes: activeEvent.minutes,
                                          increment: activeEvent.increment,
                                          spectatorMode: true,
                                          spectatorRedName: redP?.name,
                                          spectatorBlueName: blueP?.name,
                                        })
                                      }
                                      className="eos-pill-btn"
                                      style={{ padding: '4px 10px', fontSize: '0.74rem', color: 'var(--emerald-bright)' }}
                                    >
                                      <Eye size={12} /> Watch
                                    </button>
                                  )}
                                  <span style={{ color: pair.result === 'pending' ? 'var(--gold)' : 'var(--emerald-bright)' }}>
                                    {pair.result === 'pending' ? (
                                      'Live'
                                    ) : (
                                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                        <CheckCircle2 size={13} />
                                        {pair.result === 'draw' ? '½-½' : pair.result === 'red' ? '1-0' : '0-1'}
                                      </span>
                                    )}
                                  </span>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ) : (
                      activeEvent.status === 'open' && (
                        <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)', padding: '6px 2px' }}>
                          {activeEvent.participants.length} player{activeEvent.participants.length === 1 ? '' : 's'} registered. Press <strong>Start</strong> when ready!
                        </div>
                      )
                    )}
                  </div>
                )}

                {/* SUB-TAB 2: Standings */}
                {tourneyDetailTab === 'standings' && (
                  <div>
                    <div style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '8px' }}>
                      Standings ({standings.length}) · Pts / Buchholz TB
                    </div>
                    {standings.length === 0 ? (
                      <div style={{ fontSize: '0.86rem', color: 'var(--text-muted)', padding: '8px 0' }}>
                        No players joined yet.
                      </div>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                        {standings.map((p, idx) => {
                          const isReady = activeEvent.readyPlayerIds?.includes(p.id);
                          return (
                            <div
                              key={p.id}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: '10px',
                                padding: '9px 12px',
                                borderRadius: '11px',
                                background: p.id === playerId ? 'rgba(56, 189, 248, 0.14)' : 'var(--bg-elev)',
                                fontSize: '0.85rem',
                              }}
                            >
                              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                                <span className="mono" style={{ width: '18px', fontWeight: 800, color: idx === 0 ? 'var(--gold)' : 'var(--text-muted)' }}>
                                  {idx + 1}
                                </span>
                                {p.botId ? (
                                  <BotAvatar botId={p.botId} size={28} />
                                ) : (
                                  <UserAvatarBadge name={p.name} userId={p.id} avatarId={p.avatarId} isGuest={false} size={28} />
                                )}
                                <button
                                  onClick={() => p.isHuman && onInspectPlayer(p.name)}
                                  style={{
                                    background: 'transparent',
                                    border: 'none',
                                    color: 'inherit',
                                    fontWeight: p.id === playerId ? 800 : 600,
                                    padding: 0,
                                    cursor: p.isHuman ? 'pointer' : 'default',
                                  }}
                                >
                                  {p.name}
                                </button>
                                <span className="mono" style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                                  {p.rating}
                                </span>
                                {activeEvent.status === 'open' && isReady && (
                                  <span className="mono" style={{ fontSize: '0.68rem', color: 'var(--emerald-bright)' }}>
                                    READY
                                  </span>
                                )}
                                {p.hadBye && (
                                  <span className="mono" style={{ fontSize: '0.66rem', color: 'var(--gold)' }}>
                                    BYE
                                  </span>
                                )}
                              </div>

                              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <span className="mono" style={{ fontWeight: 800, color: 'var(--gold)' }}>
                                  {p.points} pts
                                </span>
                                <span className="mono" style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                                  TB {p.buchholz ?? 0}
                                </span>
                                {amTournamentHost && activeEvent.status === 'open' && p.id !== playerId && (
                                  <button
                                    onClick={() => onUpdateTournament(removeTournamentParticipant(activeEvent, p.id))}
                                    title="Remove player"
                                    style={{ background: 'transparent', border: 'none', color: '#fca5a5', padding: '4px' }}
                                  >
                                    <UserMinus size={14} />
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {/* SUB-TAB 3: Tournament Lobby Chat */}
                {tourneyDetailTab === 'chat' && (
                  <MatchChatPanel
                    messages={(activeEvent.chat ?? []).map((m) => ({
                      id: m.id,
                      senderName: m.senderName,
                      text: m.text,
                      isMine: m.senderId === playerId,
                    }))}
                    disabled={isGuest}
                    placeholder={isGuest ? 'Sign in to chat in tournament…' : 'Chat with tournament players…'}
                    onSendMessage={(text) =>
                      onUpdateTournament(
                        addTournamentChatMessage(activeEvent, playerId, playerName, text)
                      )
                    }
                  />
                )}
              </div>
            )}
          </div>
        ))}

      {/* TAB 3: GLOBAL LEADERBOARD */}
      {lobbyTab === 'leaderboard' && (
        <LeaderboardPanel currentUserId={playerId} onInspectPlayer={onInspectPlayer} />
      )}
    </div>
  );
};
