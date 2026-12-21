import { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Gamepad2,
  Globe,
  Home,
  LogIn,
  LogOut,
  Moon,
  Palette,
  Search,
  Sun,
  X,
} from 'lucide-react';
import { AuthModal } from './components/AuthModal';
import { UserAvatarBadge } from './components/BotAvatar';
import { CommandPalette } from './components/CommandPalette';
import { EosEmblem } from './components/EosEmblem';
import { GuestStats, HomeView } from './components/HomeView';
import { LearnView } from './components/LearnView';
import { PieceStyle } from './components/PieceArt';
import { ActiveTournamentMatch, OpponentMode, PlayView } from './components/PlayView';
import { MatchRecord, StatsView } from './components/StatsView';
import { TournamentsView } from './components/TournamentsView';
import {
  getActiveSessionAccount,
  logoutAccountAsync,
  restoreSessionAsync,
  updateAccountAfterMatchAsync,
  UserAccount,
} from './engine/auth';
import { BotId } from './engine/bots';
import { opponentOf, Side } from './engine/eos';
import { KristelLevel } from './engine/kristel';
import {
  closeOnlineRoomAsync,
  createOnlineRoomAsync,
  fetchOnlineRoomsAsync,
  joinOnlineRoomAsync,
  loadLocalOnlineRooms,
  OnlineRoom,
  subscribeOnlineRooms,
} from './engine/onlineRooms';
import {
  fetchTournamentsWithMetaAsync,
  loadLocalTournaments,
  recordPairingResult,
  saveLocalTournaments,
  subscribeTournaments,
  syncLocalTournamentsToCloudAsync,
  TournamentEvent,
  upsertTournamentAsync,
} from './engine/tournaments';
import { isOnlineConfigured } from './lib/supabase';

type Page = 'home' | 'play' | 'tournaments' | 'learn' | 'stats';
type Theme = 'dark' | 'light' | 'habi';

const THEME_OPTIONS: {
  id: Theme;
  label: string;
  desc: string;
  swatches: [string, string, string];
}[] = [
  {
    id: 'dark',
    label: 'Midnight Blue',
    desc: 'Deep navy & cobalt azure',
    swatches: ['#09111e', '#121e35', '#3b82f6'],
  },
  {
    id: 'light',
    label: 'Glacier Sky',
    desc: 'Crisp cool-blue daylight',
    swatches: ['#eef4fc', '#ffffff', '#2563eb'],
  },
  {
    id: 'habi',
    label: 'Azure Weave',
    desc: 'Woven royal cyan & sapphire',
    swatches: ['#071626', '#102741', '#38bdf8'],
  },
];

function getInitialGuestName(): string {
  try {
    const saved = localStorage.getItem('eos_guest_name');
    if (saved) return saved;
    const num = Math.floor(1000 + Math.random() * 9000);
    const created = `Guest-${num}`;
    localStorage.setItem('eos_guest_name', created);
    return created;
  } catch {
    return 'Guest-2015';
  }
}

function getInitialStats(): GuestStats {
  try {
    const raw = localStorage.getItem('eos_guest_stats');
    if (raw) return JSON.parse(raw) as GuestStats;
  } catch {
    // ignore
  }
  return { gamesPlayed: 0, wins: 0, draws: 0, losses: 0 };
}

function getInitialHistory(): MatchRecord[] {
  try {
    const raw = localStorage.getItem('eos_match_history');
    if (raw) return JSON.parse(raw) as MatchRecord[];
  } catch {
    // ignore
  }
  return [];
}

function getInitialTheme(): Theme {
  try {
    const saved = localStorage.getItem('eos_theme');
    if (saved === 'dark' || saved === 'light' || saved === 'habi') return saved;
  } catch {
    // ignore
  }
  return 'dark';
}

function getInitialPieceStyle(): PieceStyle {
  try {
    const saved = localStorage.getItem('eos_piece_style');
    if (saved === 'figurine' || saved === 'disc') return saved;
  } catch {
    // ignore
  }
  return 'figurine';
}

export function App() {
  const [page, setPage] = useState<Page>('home');
  const [playMode, setPlayMode] = useState<OpponentMode>('bot');
  const [theme, setTheme] = useState<Theme>(getInitialTheme);
  const [pieceStyle, setPieceStyle] = useState<PieceStyle>(getInitialPieceStyle);
  const [themeModalOpen, setThemeModalOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [quickLaunchConfig, setQuickLaunchConfig] = useState<{
    presetId: string;
    untimed: boolean;
    seq: number;
  } | null>(null);

  const [account, setAccount] = useState<UserAccount | null>(() =>
    isOnlineConfigured ? null : getActiveSessionAccount()
  );
  const [guestName, setGuestName] = useState<string>(getInitialGuestName);
  const [guestStats, setGuestStats] = useState<GuestStats>(getInitialStats);
  const [matchHistory, setMatchHistory] = useState<MatchRecord[]>(getInitialHistory);

  const [selectedBotId, setSelectedBotId] = useState<BotId>('kristel');
  const [kristelLevel, setKristelLevel] = useState<KristelLevel>(3);

  const [onlineLobbyTab, setOnlineLobbyTab] = useState<'rooms' | 'tournaments'>('rooms');
  const [onlineRooms, setOnlineRooms] = useState<OnlineRoom[]>(loadLocalOnlineRooms);
  const [tournaments, setTournaments] = useState<TournamentEvent[]>(loadLocalTournaments);
  const [unsyncedLocalCount, setUnsyncedLocalCount] = useState<number>(0);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [activeTournamentMatch, setActiveTournamentMatch] =
    useState<ActiveTournamentMatch | null>(null);

  const isGuest = account === null;
  const playerId = account ? account.id : `guest-${guestName}`;
  const playerName = account ? account.username : guestName;
  const playerRating = account ? account.rating : 1200;
  const avatarId = account ? account.avatarId : 0;
  const activeStats: GuestStats = account
    ? {
        gamesPlayed: account.gamesPlayed,
        wins: account.wins,
        draws: account.draws,
        losses: account.losses,
      }
    : guestStats;

  const enterRoomAsMatch = useCallback(
    (room: OnlineRoom, currentUserId: string) => {
      const amHost = room.hostId === currentUserId;
      const mySide: Side = amHost ? room.hostSide : opponentOf(room.hostSide);
      const oppName = amHost ? room.guestName ?? 'Opponent' : room.hostName;
      const oppRating = amHost ? room.guestRating ?? 1200 : room.hostRating;
      const redPlayerId = room.hostSide === 'red' ? room.hostId : room.guestId ?? 'open';
      const bluePlayerId = room.hostSide === 'blue' ? room.hostId : room.guestId ?? 'open';

      setActiveTournamentMatch({
        tournamentId: 'online-room',
        tournamentTitle: 'Live 1v1 Match',
        round: 1,
        pairingId: '',
        matchId: room.id,
        opponentName: oppName,
        opponentRating: oppRating,
        humanSide: mySide,
        minutes: room.minutes,
        increment: room.increment,
        isDirectOnlineRoom: true,
        redPlayerId,
        bluePlayerId,
      });
      setPlayMode('online');
      setPage('play');
    },
    []
  );

  const refreshLobbyFromCloud = useCallback(() => {
    fetchTournamentsWithMetaAsync()
      .then((res) => {
        setTournaments(res.events);
        setUnsyncedLocalCount(res.unsyncedLocalCount);
      })
      .catch(() => {});

    fetchOnlineRoomsAsync()
      .then((list) => setOnlineRooms(list))
      .catch(() => {});
  }, []);

  useEffect(() => {
    restoreSessionAsync()
      .then((acc) => {
        if (acc) {
          setAccount(acc);
        } else if (isOnlineConfigured) {
          setAccount(null);
        }
      })
      .catch(() => {});

    refreshLobbyFromCloud();

    const unsubTourneys = subscribeTournaments(() => {
      refreshLobbyFromCloud();
    });
    const unsubRooms = subscribeOnlineRooms((updated) => {
      setOnlineRooms(updated);
    });

    const onVisibility = () => {
      if (document.visibilityState === 'visible') refreshLobbyFromCloud();
    };
    window.addEventListener('focus', refreshLobbyFromCloud);
    document.addEventListener('visibilitychange', onVisibility);

    const pollId = window.setInterval(refreshLobbyFromCloud, 12000);

    return () => {
      unsubTourneys();
      unsubRooms();
      window.removeEventListener('focus', refreshLobbyFromCloud);
      document.removeEventListener('visibilitychange', onVisibility);
      window.clearInterval(pollId);
    };
  }, [refreshLobbyFromCloud]);

  // Sync any pre-Supabase local tournaments up to cloud once signed in
  useEffect(() => {
    if (!isOnlineConfigured || !account) return;
    syncLocalTournamentsToCloudAsync(account.id, account.username)
      .then((res) => {
        if (res.syncedCount > 0) {
          setSyncMessage(
            `Synced ${res.syncedCount} local tournament${res.syncedCount === 1 ? '' : 's'} to cloud.`
          );
          refreshLobbyFromCloud();
        }
      })
      .catch(() => {});
  }, [account, refreshLobbyFromCloud]);

  // Auto-enter match when an opponent joins a 1v1 room you hosted
  useEffect(() => {
    if (activeTournamentMatch || page === 'play') return;
    const joinedMine = onlineRooms.find(
      (r) => r.status === 'playing' && r.hostId === playerId && r.guestId
    );
    if (joinedMine) {
      enterRoomAsMatch(joinedMine, playerId);
    }
  }, [onlineRooms, playerId, activeTournamentMatch, page, enterRoomAsMatch]);

  useEffect(() => {
    const onCmdKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onCmdKey);
    return () => window.removeEventListener('keydown', onCmdKey);
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem('eos_theme', theme);
    } catch {
      // ignore
    }
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem('eos_piece_style', pieceStyle);
    } catch {
      // ignore
    }
  }, [pieceStyle]);

  const handleUpdateTournament = useCallback(
    (updated: TournamentEvent, isNew = false) => {
      setTournaments((prev) => {
        const next = isNew
          ? [updated, ...prev]
          : prev.map((ev) => (ev.id === updated.id ? updated : ev));
        saveLocalTournaments(next);
        return next;
      });
      upsertTournamentAsync(updated)
        .then((res) => {
          if (!res.ok && res.error) {
            setSyncMessage(`Cloud sync note: ${res.error}`);
          }
        })
        .catch(() => {});
    },
    []
  );

  const handleSyncLocalTournaments = useCallback(async () => {
    if (!account) {
      setAuthModalOpen(true);
      return;
    }
    const res = await syncLocalTournamentsToCloudAsync(account.id, account.username);
    if (res.error) {
      setSyncMessage(`Sync error: ${res.error}`);
    } else if (res.syncedCount > 0) {
      setSyncMessage(
        `Synced ${res.syncedCount} local tournament${res.syncedCount === 1 ? '' : 's'} to cloud.`
      );
      refreshLobbyFromCloud();
    } else {
      setUnsyncedLocalCount(0);
      setSyncMessage('All local tournaments are already synced to cloud.');
    }
  }, [account, refreshLobbyFromCloud]);

  const handleHostOnlineRoom = useCallback(
    async (minutes: number, increment: number, side: Side = 'red') => {
      if (isOnlineConfigured && !account) {
        setAuthModalOpen(true);
        return;
      }
      const res = await createOnlineRoomAsync({
        hostId: playerId,
        hostName: playerName,
        hostRating: playerRating,
        hostAvatarId: avatarId,
        hostSide: side,
        minutes,
        increment,
      });
      if (!res.ok) {
        setSyncMessage(`Could not open 1v1 table: ${res.error}`);
        return;
      }
      setOnlineRooms((prev) => [res.room, ...prev.filter((r) => r.id !== res.room.id)]);
      setOnlineLobbyTab('rooms');
      setPage('tournaments');
      setSyncMessage(`1v1 Table (${minutes}|${increment}) is live! Waiting for an opponent to click Join.`);
    },
    [account, playerId, playerName, playerRating, avatarId]
  );

  const handleJoinOnlineRoom = useCallback(
    async (room: OnlineRoom) => {
      if (isOnlineConfigured && !account) {
        setAuthModalOpen(true);
        return;
      }
      const res = await joinOnlineRoomAsync(room, {
        id: playerId,
        name: playerName,
        rating: playerRating,
        avatarId,
      });
      if (!res.ok) {
        setSyncMessage(`Could not join table: ${res.error}`);
        return;
      }
      setOnlineRooms((prev) => prev.map((r) => (r.id === res.room.id ? res.room : r)));
      enterRoomAsMatch(res.room, playerId);
    },
    [account, playerId, playerName, playerRating, avatarId, enterRoomAsMatch]
  );

  const handleCancelOnlineRoom = useCallback(async (room: OnlineRoom) => {
    await closeOnlineRoomAsync(room);
    setOnlineRooms((prev) => prev.filter((r) => r.id !== room.id));
  }, []);

  const handleChangeGuestName = useCallback((name: string) => {
    setGuestName(name);
    try {
      localStorage.setItem('eos_guest_name', name);
    } catch {
      // ignore
    }
  }, []);

  const handleLogout = useCallback(() => {
    logoutAccountAsync().catch(() => {});
    setAccount(null);
  }, []);

  const handleRecordResult = useCallback(
    (
      record: Omit<MatchRecord, 'id' | 'dateIso'>,
      opponentRating: number,
      tournamentMeta?: { tournamentId: string; pairingId: string; winnerSide: 'red' | 'blue' | 'draw' }
    ) => {
      if (account) {
        updateAccountAfterMatchAsync(account, opponentRating, record.outcome)
          .then((updated) => setAccount(updated))
          .catch(() => {});
      } else {
        setGuestStats((prev) => {
          const next: GuestStats = {
            gamesPlayed: prev.gamesPlayed + 1,
            wins: prev.wins + (record.outcome === 'win' ? 1 : 0),
            draws: prev.draws + (record.outcome === 'draw' ? 1 : 0),
            losses: prev.losses + (record.outcome === 'loss' ? 1 : 0),
          };
          try {
            localStorage.setItem('eos_guest_stats', JSON.stringify(next));
          } catch {
            // ignore
          }
          return next;
        });
      }

      if (tournamentMeta) {
        setTournaments((prev) => {
          let changedEvent: TournamentEvent | null = null;
          const next = prev.map((ev) => {
            if (ev.id !== tournamentMeta.tournamentId) return ev;
            changedEvent = recordPairingResult(
              ev,
              tournamentMeta.pairingId,
              tournamentMeta.winnerSide,
              record.reason
            );
            return changedEvent;
          });
          saveLocalTournaments(next);
          if (changedEvent) upsertTournamentAsync(changedEvent).catch(() => {});
          return next;
        });
      }

      setMatchHistory((prev) => {
        const entry: MatchRecord = {
          ...record,
          id: `${Date.now()}`,
          dateIso: new Date().toISOString(),
        };
        const next = [entry, ...prev].slice(0, 20);
        try {
          localStorage.setItem('eos_match_history', JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
    },
    [account]
  );

  const handleResetStats = useCallback(() => {
    const empty: GuestStats = { gamesPlayed: 0, wins: 0, draws: 0, losses: 0 };
    setGuestStats(empty);
    setMatchHistory([]);
    try {
      localStorage.setItem('eos_guest_stats', JSON.stringify(empty));
      localStorage.setItem('eos_match_history', JSON.stringify([]));
    } catch {
      // ignore
    }
  }, []);

  const navItems = [
    { id: 'home', label: 'Home', mobileLabel: 'Home', icon: <Home size={18} /> },
    { id: 'tournaments', label: 'Online', mobileLabel: 'Online', icon: <Globe size={18} /> },
    { id: 'play', label: 'Play', mobileLabel: 'Play', icon: <Gamepad2 size={18} /> },
    { id: 'learn', label: 'Learn', mobileLabel: 'Learn', icon: <BookOpen size={18} /> },
    { id: 'stats', label: 'Profile', mobileLabel: 'Profile', icon: <BarChart3 size={18} /> },
  ] as const;

  return (
    <div className="eos-shell">
      {/* Desktop / Laptop Left Sidebar Rail */}
      <aside className="eos-sidebar" aria-label="Sidebar navigation">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <button
            onClick={() => setPage('home')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              background: 'transparent',
              border: 'none',
              color: 'var(--text)',
              padding: '4px 6px',
              textAlign: 'left',
            }}
          >
            <EosEmblem size={34} />
            <div>
              <div style={{ fontWeight: 900, fontSize: '1.02rem', letterSpacing: '0.03em', lineHeight: 1.05 }}>
                EOS
              </div>
              <div className="mono" style={{ fontSize: '0.6rem', color: 'var(--text-muted)', fontWeight: 700, letterSpacing: '0.08em' }}>
                PHILIPPINE CHESS
              </div>
            </div>
          </button>

          <button
            onClick={() => setCmdOpen(true)}
            className="eos-pill-btn"
            style={{
              width: '100%',
              justifyContent: 'space-between',
              padding: '8px 10px',
              fontSize: '0.78rem',
              color: 'var(--text-muted)',
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '7px' }}>
              <Search size={13} /> Quick Jump
            </span>
            <span className="mono" style={{ fontSize: '0.68rem', padding: '1px 5px', borderRadius: '5px', background: 'var(--bg-card)' }}>
              ⌘K
            </span>
          </button>

          <nav style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            {navItems.map((item) => {
              const active = page === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setPage(item.id)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    padding: '9px 11px',
                    borderRadius: '10px',
                    border: 'none',
                    background: active ? 'var(--bg-card-hover)' : 'transparent',
                    color: active ? 'var(--text)' : 'var(--text-muted)',
                    fontWeight: active ? 800 : 600,
                    fontSize: '0.9rem',
                    textAlign: 'left',
                    borderLeft: active ? '3px solid var(--accent)' : '3px solid transparent',
                  }}
                >
                  <span style={{ color: active ? 'var(--accent)' : 'var(--text-muted)', display: 'grid', placeItems: 'center' }}>
                    {item.icon}
                  </span>
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <button
            onClick={() => setThemeModalOpen(true)}
            className="eos-pill-btn"
            style={{ width: '100%', justifyContent: 'flex-start', padding: '8px 11px', fontSize: '0.8rem' }}
          >
            {theme === 'light' ? (
              <Sun size={14} color="var(--gold)" />
            ) : theme === 'habi' ? (
              <Palette size={14} color="var(--gold)" />
            ) : (
              <Moon size={14} color="var(--gold)" />
            )}
            <span style={{ textTransform: 'capitalize' }}>Theme: {theme}</span>
          </button>

          {isGuest ? (
            <button
              onClick={() => setAuthModalOpen(true)}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '7px',
                padding: '9px 10px',
                borderRadius: '10px',
                border: '1px solid rgba(235, 185, 56, 0.45)',
                background: 'var(--gold-soft)',
                color: 'var(--gold)',
                fontWeight: 800,
                fontSize: '0.82rem',
              }}
            >
              <LogIn size={14} /> Log In / Sign Up
            </button>
          ) : (
            <button
              onClick={handleLogout}
              className="eos-pill-btn"
              style={{ width: '100%', justifyContent: 'flex-start', padding: '8px 11px', fontSize: '0.8rem' }}
            >
              <LogOut size={14} /> Log out
            </button>
          )}

          <button
            onClick={() => setPage('stats')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '9px',
              padding: '8px 10px',
              borderRadius: '10px',
              background: 'var(--bg-elev)',
              border: '1px solid var(--border)',
              color: 'var(--text)',
              textAlign: 'left',
            }}
          >
            <UserAvatarBadge name={playerName} avatarId={avatarId} isGuest={isGuest} size={28} />
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: '0.8rem', fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {playerName}
              </div>
              <div className="mono" style={{ fontSize: '0.67rem', color: 'var(--text-muted)' }}>
                {isGuest ? `${activeStats.wins}W · ${activeStats.losses}L` : `${playerRating} Elo`}
              </div>
            </div>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="eos-main-wrap">
        {/* Phone / Tablet Compact Top Bar */}
        <header className="eos-mobile-header">
          <button
            onClick={() => setPage('home')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              background: 'transparent',
              border: 'none',
              color: 'var(--text)',
              padding: 0,
            }}
          >
            <EosEmblem size={28} />
            <span style={{ fontWeight: 900, fontSize: '0.94rem' }}>EOS Chess</span>
          </button>

          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <button
              onClick={() => setCmdOpen(true)}
              aria-label="Quick Jump"
              className="eos-pill-btn"
              style={{ padding: '6px 9px', fontSize: '0.74rem' }}
            >
              <Search size={14} color="var(--text-muted)" />
            </button>
            <button
              onClick={() => setThemeModalOpen(true)}
              aria-label="Choose theme"
              className="eos-pill-btn"
              style={{ padding: '6px 9px', fontSize: '0.74rem' }}
            >
              {theme === 'light' ? <Sun size={14} color="var(--gold)" /> : <Moon size={14} color="var(--gold)" />}
            </button>
            {isGuest ? (
              <button
                onClick={() => setAuthModalOpen(true)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  padding: '6px 10px',
                  borderRadius: '9px',
                  border: '1px solid rgba(235, 185, 56, 0.45)',
                  background: 'var(--gold-soft)',
                  color: 'var(--gold)',
                  fontSize: '0.74rem',
                  fontWeight: 800,
                }}
              >
                <LogIn size={13} /> Log In
              </button>
            ) : (
              <button
                onClick={() => setPage('stats')}
                className="eos-pill-btn"
                style={{ padding: '4px 9px', fontSize: '0.74rem' }}
              >
                <UserAvatarBadge name={playerName} avatarId={avatarId} isGuest={false} size={20} />
                <span>{playerName}</span>
              </button>
            )}
          </div>
        </header>

        <main style={{ flex: 1 }}>
          {page === 'home' && (
            <HomeView
              playerId={playerId}
              playerName={playerName}
              isGuest={isGuest}
              playerRating={playerRating}
              onChangeGuestName={handleChangeGuestName}
              stats={activeStats}
              selectedBotId={selectedBotId}
              onSelectBotId={setSelectedBotId}
              kristelLevel={kristelLevel}
              onSelectKristelLevel={setKristelLevel}
              pieceStyle={pieceStyle}
              onChangePieceStyle={setPieceStyle}
              onlineRooms={onlineRooms}
              tournaments={tournaments}
              onOpenOnlineLobby={(tab = 'rooms') => {
                setOnlineLobbyTab(tab);
                setPage('tournaments');
              }}
              onQuickHostOnline={(min, inc) => handleHostOnlineRoom(min, inc, 'red')}
              onJoinOnlineRoom={handleJoinOnlineRoom}
              onPlayVsBot={() => {
                setActiveTournamentMatch(null);
                setQuickLaunchConfig(null);
                setPlayMode('bot');
                setPage('play');
              }}
              onPlayPassAndPlay={() => {
                setActiveTournamentMatch(null);
                setQuickLaunchConfig(null);
                setPlayMode('local');
                setPage('play');
              }}
              onOpenLearn={() => setPage('learn')}
              onOpenProfile={() => setPage('stats')}
              onOpenAuth={() => setAuthModalOpen(true)}
            />
          )}

          {page === 'play' && (
            <PlayView
              playerId={playerId}
              playerName={playerName}
              playerRating={playerRating}
              isGuest={isGuest}
              avatarId={avatarId}
              selectedBotId={selectedBotId}
              onChangeBotId={setSelectedBotId}
              kristelLevel={kristelLevel}
              onChangeKristelLevel={setKristelLevel}
              pieceStyle={pieceStyle}
              onChangePieceStyle={setPieceStyle}
              initialMode={playMode}
              quickLaunchConfig={quickLaunchConfig}
              activeTournamentMatch={activeTournamentMatch}
              onOpenOnlineLobby={() => {
                setActiveTournamentMatch(null);
                setOnlineLobbyTab('rooms');
                setPage('tournaments');
              }}
              onReturnToTournament={() => {
                setActiveTournamentMatch(null);
                setPage('tournaments');
              }}
              onRecordResult={handleRecordResult}
            />
          )}

          {page === 'tournaments' && (
            <TournamentsView
              playerId={playerId}
              playerName={playerName}
              playerRating={playerRating}
              avatarId={avatarId}
              isGuest={isGuest}
              initialTab={onlineLobbyTab}
              onlineRooms={onlineRooms}
              tournaments={tournaments}
              unsyncedLocalCount={unsyncedLocalCount}
              syncMessage={syncMessage}
              onSyncLocalToCloud={handleSyncLocalTournaments}
              onHostOnlineRoom={handleHostOnlineRoom}
              onJoinOnlineRoom={handleJoinOnlineRoom}
              onEnterOnlineRoom={(room) => enterRoomAsMatch(room, playerId)}
              onCancelOnlineRoom={handleCancelOnlineRoom}
              onUpdateTournament={handleUpdateTournament}
              onStartTournamentMatch={(match) => {
                if (match.opponentBotId) setSelectedBotId(match.opponentBotId);
                setActiveTournamentMatch(match);
                setPlayMode(match.opponentBotId ? 'bot' : 'online');
                setPage('play');
              }}
              onOpenAuth={() => setAuthModalOpen(true)}
            />
          )}

          {page === 'learn' && (
            <LearnView
              pieceStyle={pieceStyle}
              onStartPlay={() => {
                setActiveTournamentMatch(null);
                setOnlineLobbyTab('rooms');
                setPage('tournaments');
              }}
            />
          )}

          {page === 'stats' && (
            <StatsView
              playerName={playerName}
              playerRating={playerRating}
              isGuest={isGuest}
              avatarId={avatarId}
              stats={activeStats}
              matchHistory={matchHistory}
              selectedBotId={selectedBotId}
              onPlayOnline={() => {
                setOnlineLobbyTab('rooms');
                setPage('tournaments');
              }}
              onPlayVsBot={() => {
                setActiveTournamentMatch(null);
                setPlayMode('bot');
                setPage('play');
              }}
              onOpenAuth={() => setAuthModalOpen(true)}
              onLogout={handleLogout}
              onResetStats={handleResetStats}
            />
          )}
        </main>

        {/* Phone Sticky 5-Tab Bottom Navigation Bar */}
        <nav className="eos-mobile-bottombar" aria-label="Mobile navigation">
          {navItems.map((item) => {
            const active = page === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setPage(item.id)}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '3px',
                  padding: '5px 2px',
                  border: 'none',
                  background: 'transparent',
                  color: active ? 'var(--accent)' : 'var(--text-muted)',
                  fontSize: '0.67rem',
                  fontWeight: active ? 800 : 600,
                }}
              >
                {item.icon}
                <span>{item.mobileLabel}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Quick Command Hub (Ctrl+K / Cmd+K) */}
      <CommandPalette
        open={cmdOpen}
        onClose={() => setCmdOpen(false)}
        onNavigate={(p) => setPage(p)}
        onPlayBot={(botId) => {
          setSelectedBotId(botId);
          setActiveTournamentMatch(null);
          setQuickLaunchConfig(null);
          setPlayMode('bot');
          setPage('play');
        }}
        onOpenTheme={() => setThemeModalOpen(true)}
        onOpenAuth={() => setAuthModalOpen(true)}
        pieceStyle={pieceStyle}
        onTogglePieceStyle={() =>
          setPieceStyle((s) => (s === 'figurine' ? 'disc' : 'figurine'))
        }
      />

      {/* Auth Modal */}
      {authModalOpen && (
        <AuthModal
          onClose={() => setAuthModalOpen(false)}
          onAuthenticated={(acc) => {
            setAccount(acc);
            setAuthModalOpen(false);
          }}
          onContinueAsGuest={() => {
            handleLogout();
            setAuthModalOpen(false);
          }}
        />
      )}

      {/* Theme Modal */}
      {themeModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Choose theme"
          onClick={() => setThemeModalOpen(false)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 55,
            background: 'rgba(0,0,0,0.58)',
            backdropFilter: 'blur(6px)',
            display: 'grid',
            placeItems: 'center',
            padding: '16px',
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="eos-glass"
            style={{
              borderRadius: '18px',
              padding: '22px',
              maxWidth: '370px',
              width: '100%',
              boxShadow: 'var(--shadow)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
              <h3 style={{ margin: 0, fontSize: '1.08rem', fontWeight: 800 }}>Theme</h3>
              <button
                onClick={() => setThemeModalOpen(false)}
                aria-label="Close theme modal"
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
                <X size={16} />
              </button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '9px' }}>
              {THEME_OPTIONS.map((opt) => {
                const selected = theme === opt.id;
                return (
                  <button
                    key={opt.id}
                    onClick={() => {
                      setTheme(opt.id);
                      setThemeModalOpen(false);
                    }}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '12px',
                      textAlign: 'left',
                      padding: '12px 14px',
                      borderRadius: '12px',
                      border: selected ? '1.5px solid var(--gold)' : '1px solid var(--border)',
                      background: selected ? 'var(--bg-card-hover)' : 'var(--bg-elev)',
                      color: 'var(--text)',
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>{opt.label}</div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{opt.desc}</div>
                    </div>
                    <div style={{ display: 'flex', gap: '4px' }}>
                      {opt.swatches.map((hex, i) => (
                        <span
                          key={i}
                          style={{
                            width: '14px',
                            height: '14px',
                            borderRadius: '999px',
                            background: hex,
                            border: '1px solid rgba(255,255,255,0.25)',
                          }}
                        />
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
