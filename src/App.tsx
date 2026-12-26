import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Download,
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
import { UserAvatarBadge } from './components/BotAvatar';
import { EosEmblem } from './components/EosEmblem';
import { GuestStats, HomeView } from './components/HomeView';
import type { PieceStyle } from './components/PieceArt';
import type { MatchRecord } from './components/StatsView';
import type { OnlineLobbyTab } from './components/TournamentsView';
import {
  fetchCloudMatchHistoryAsync,
  getActiveSessionAccount,
  getCustomAvatarUrl,
  logoutAccountAsync,
  restoreSessionAsync,
  saveMatchRecordCloudAsync,
  updateAccountAfterMatchAsync,
  UserAccount,
} from './engine/auth';
import { BOARD_SKINS, BoardSkinId } from './engine/boardThemes';
import { BotId } from './engine/bots';
import { GameSnapshot, opponentOf, Side } from './engine/eos';
import { KristelLevel } from './engine/kristel';
import type { ActiveTournamentMatch, OpponentMode } from './engine/matchTypes';
import {
  closeOnlineRoomAsync,
  createOnlineRoomAsync,
  fetchOnlineRoomByIdAsync,
  fetchOnlineRoomsAsync,
  joinOnlineRoomAsync,
  loadLocalOnlineRooms,
  OnlineRoom,
  subscribeOnlineRooms,
} from './engine/onlineRooms';
import {
  deleteTournamentAsync,
  fetchTournamentsWithMetaAsync,
  loadLocalTournaments,
  recordPairingResult,
  saveLocalTournaments,
  subscribeTournaments,
  syncLocalTournamentsToCloudAsync,
  TournamentEvent,
  upsertTournamentAsync,
} from './engine/tournaments';
import { isOnlineConfigured, supabase } from './lib/supabase';
import {
  getSoundPack,
  playNotifyPing,
  setSoundPack as persistSoundPack,
  SoundPackId,
} from './utils/sound';

const AuthModal = lazy(() =>
  import('./components/AuthModal').then((m) => ({ default: m.AuthModal }))
);
const CommandPalette = lazy(() =>
  import('./components/CommandPalette').then((m) => ({ default: m.CommandPalette }))
);
const PlayView = lazy(() =>
  import('./components/PlayView').then((m) => ({ default: m.PlayView }))
);
const TournamentsView = lazy(() =>
  import('./components/TournamentsView').then((m) => ({ default: m.TournamentsView }))
);
const LearnView = lazy(() =>
  import('./components/LearnView').then((m) => ({ default: m.LearnView }))
);
const StatsView = lazy(() =>
  import('./components/StatsView').then((m) => ({ default: m.StatsView }))
);
const BoardSkinModal = lazy(() =>
  import('./components/BoardSkinModal').then((m) => ({ default: m.BoardSkinModal }))
);
const PlayerProfileModal = lazy(() =>
  import('./components/PlayerProfileModal').then((m) => ({
    default: m.PlayerProfileModal,
  }))
);
const PostGameReviewModal = lazy(() =>
  import('./components/PostGameReviewModal').then((m) => ({
    default: m.PostGameReviewModal,
  }))
);
const InstallAppModal = lazy(() =>
  import('./components/InstallAppModal').then((m) => ({
    default: m.InstallAppModal,
  }))
);

type Page = 'home' | 'play' | 'tournaments' | 'learn' | 'stats';
type Theme = 'dark' | 'light' | 'habi';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface EosInstallWindow extends Window {
  __eosDeferredInstall?: BeforeInstallPromptEvent | null;
}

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

function loadStatsKey(key: string): GuestStats {
  try {
    const raw = localStorage.getItem(key);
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

function getInitialBoardSkin(): BoardSkinId {
  try {
    const saved = localStorage.getItem('eos_board_skin') as BoardSkinId | null;
    if (saved && BOARD_SKINS.some((s) => s.id === saved)) return saved;
  } catch {
    // ignore
  }
  return 'classic';
}

const PageLoader: React.FC = () => (
  <div
    style={{
      maxWidth: '960px',
      margin: '32px auto',
      padding: '32px 20px',
      textAlign: 'center',
      color: 'var(--text-muted)',
      fontSize: '0.9rem',
      fontWeight: 600,
    }}
  >
    Loading Arena…
  </div>
);

export function App() {
  const [page, setPage] = useState<Page>('home');
  const [playMode, setPlayMode] = useState<OpponentMode>('bot');
  const [theme, setTheme] = useState<Theme>(getInitialTheme);
  const [pieceStyle, setPieceStyle] = useState<PieceStyle>(getInitialPieceStyle);
  const [boardSkin, setBoardSkin] = useState<BoardSkinId>(getInitialBoardSkin);
  const [soundPack, setSoundPackState] = useState<SoundPackId>(getSoundPack);
  const [focusMode, setFocusMode] = useState(false);

  const [themeModalOpen, setThemeModalOpen] = useState(false);
  const [skinModalOpen, setSkinModalOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authInitialTab, setAuthInitialTab] = useState<'login' | 'signup' | 'recovery'>('login');
  const [cmdOpen, setCmdOpen] = useState(false);

  const [inspectedPlayerKey, setInspectedPlayerKey] = useState<string | null>(null);
  const [reviewModal, setReviewModal] = useState<{
    title: string;
    snapshots: GameSnapshot[];
  } | null>(null);
  const [installPromptEvent, setInstallPromptEvent] =
    useState<BeforeInstallPromptEvent | null>(() =>
      typeof window !== 'undefined'
        ? (window as EosInstallWindow).__eosDeferredInstall ?? null
        : null
    );
  const [installModalOpen, setInstallModalOpen] = useState(false);
  const [installBannerDismissed, setInstallBannerDismissed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('eos_install_banner_dismissed') === '1';
    } catch {
      return false;
    }
  });
  const [isStandalone, setIsStandalone] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const capNative = Boolean(
      (window as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor
        ?.isNativePlatform?.()
    );
    return (
      capNative ||
      window.matchMedia('(display-mode: standalone)').matches ||
      (navigator as { standalone?: boolean }).standalone === true
    );
  });

  const [quickLaunchConfig, setQuickLaunchConfig] = useState<{
    presetId: string;
    untimed: boolean;
    seq: number;
  } | null>(null);

  const [account, setAccount] = useState<UserAccount | null>(() =>
    isOnlineConfigured ? null : getActiveSessionAccount()
  );
  const [guestName, setGuestName] = useState<string>(getInitialGuestName);
  const [guestStats, setGuestStats] = useState<GuestStats>(() => loadStatsKey('eos_guest_stats'));
  const [aiStats, setAiStats] = useState<GuestStats>(() => loadStatsKey('eos_ai_stats'));
  const [matchHistory, setMatchHistory] = useState<MatchRecord[]>(getInitialHistory);

  const [selectedBotId, setSelectedBotId] = useState<BotId>('kristel');
  const [kristelLevel, setKristelLevel] = useState<KristelLevel>(3);

  const [onlineLobbyTab, setOnlineLobbyTab] = useState<OnlineLobbyTab>('rooms');
  const [deepLinkedTourneyId, setDeepLinkedTourneyId] = useState<string | null>(null);
  const [onlineRooms, setOnlineRooms] = useState<OnlineRoom[]>(loadLocalOnlineRooms);
  const [tournaments, setTournaments] = useState<TournamentEvent[]>(loadLocalTournaments);
  const [unsyncedLocalCount, setUnsyncedLocalCount] = useState<number>(0);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [activeTournamentMatch, setActiveTournamentMatch] =
    useState<ActiveTournamentMatch | null>(null);

  const rematchHostRoomIdRef = useRef<string | null>(null);

  const isGuest = account === null;
  const playerId = account ? account.id : `guest-${guestName}`;
  const playerName = account ? account.username : guestName;
  const playerRating = account ? account.rating : 1200;
  const avatarId = account ? account.avatarId : 0;
  const [customAvatarUrl, setCustomAvatarUrl] = useState<string | null>(() =>
    account?.avatarUrl ?? getCustomAvatarUrl(playerId)
  );
  const avatarUrl = account?.avatarUrl ?? customAvatarUrl ?? getCustomAvatarUrl(playerId);

  useEffect(() => {
    setCustomAvatarUrl(account?.avatarUrl ?? getCustomAvatarUrl(playerId));
  }, [account, playerId]);
  const rankedStats: GuestStats = account
    ? {
        gamesPlayed: account.gamesPlayed,
        wins: account.wins,
        draws: account.draws,
        losses: account.losses,
      }
    : guestStats;

  const enterRoomAsMatch = useCallback(
    (room: OnlineRoom, currentUserId: string, spectatorMode = false) => {
      const amHost = room.hostId === currentUserId;
      const mySide: Side = spectatorMode
        ? 'red'
        : amHost
          ? room.hostSide
          : opponentOf(room.hostSide);
      const oppName = amHost ? room.guestName ?? 'Opponent' : room.hostName;
      const oppId = amHost ? room.guestId ?? undefined : room.hostId;
      const oppRating = amHost ? room.guestRating ?? 1200 : room.hostRating;
      const redPlayerId = room.hostSide === 'red' ? room.hostId : room.guestId ?? 'open';
      const bluePlayerId = room.hostSide === 'blue' ? room.hostId : room.guestId ?? 'open';
      const redName = room.hostSide === 'red' ? room.hostName : room.guestName ?? 'Player';
      const blueName = room.hostSide === 'blue' ? room.hostName : room.guestName ?? 'Player';

      setActiveTournamentMatch({
        tournamentId: 'online-room',
        tournamentTitle: spectatorMode ? 'Spectating Live 1v1' : 'Live 1v1 Match',
        round: 1,
        pairingId: '',
        matchId: room.id,
        opponentId: oppId,
        opponentName: oppName,
        opponentRating: oppRating,
        humanSide: mySide,
        minutes: room.minutes,
        increment: room.increment,
        isDirectOnlineRoom: true,
        redPlayerId,
        bluePlayerId,
        spectatorMode,
        spectatorRedName: redName,
        spectatorBlueName: blueName,
      });
      setPlayMode('online');
      setPage('play');
    },
    []
  );

  const lastRefreshMsRef = useRef<number>(0);

  const refreshLobbyFromCloud = useCallback((force = false) => {
    const now = Date.now();
    if (!force && now - lastRefreshMsRef.current < 4500) return;
    lastRefreshMsRef.current = now;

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

    let authSub: { unsubscribe: () => void } | null = null;
    if (isOnlineConfigured && supabase) {
      const { data } = supabase.auth.onAuthStateChange((event) => {
        if (event === 'PASSWORD_RECOVERY') {
          setAuthInitialTab('recovery');
          setAuthModalOpen(true);
        } else if (event === 'SIGNED_IN') {
          restoreSessionAsync()
            .then((acc) => {
              if (acc) setAccount(acc);
            })
            .catch(() => {});
        }
      });
      authSub = data.subscription;
    }

    refreshLobbyFromCloud();

    const unsubTourneys = subscribeTournaments(() => {
      refreshLobbyFromCloud();
    });
    const unsubRooms = subscribeOnlineRooms((updated) => {
      setOnlineRooms(updated);
    });

    const onFocus = () => refreshLobbyFromCloud();
    const onVisibility = () => {
      if (document.visibilityState === 'visible') refreshLobbyFromCloud();
    };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisibility);

    const pollId = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      refreshLobbyFromCloud(true);
    }, 22000);

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      (window as EosInstallWindow).__eosDeferredInstall = e as BeforeInstallPromptEvent;
      setInstallPromptEvent(e as BeforeInstallPromptEvent);
    };
    const onEarlyInstallReady = () => {
      const deferred = (window as EosInstallWindow).__eosDeferredInstall;
      if (deferred) setInstallPromptEvent(deferred);
    };
    const onAppInstalled = () => {
      (window as EosInstallWindow).__eosDeferredInstall = null;
      setInstallPromptEvent(null);
      setIsStandalone(true);
    };
    onEarlyInstallReady();
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('eos-install-ready', onEarlyInstallReady);
    window.addEventListener('appinstalled', onAppInstalled);

    return () => {
      authSub?.unsubscribe();
      unsubTourneys();
      unsubRooms();
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('eos-install-ready', onEarlyInstallReady);
      window.removeEventListener('appinstalled', onAppInstalled);
      window.clearInterval(pollId);
    };
  }, [refreshLobbyFromCloud]);

  // URL invite deep linking (?room=... or ?tourney=...)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const roomParam = params.get('room');
    const tourneyParam = params.get('tourney');

    if (tourneyParam) {
      setDeepLinkedTourneyId(tourneyParam);
      setOnlineLobbyTab('tournaments');
      setPage('tournaments');
    } else if (roomParam) {
      fetchOnlineRoomByIdAsync(roomParam)
        .then((room) => {
          if (!room) return;
          if (
            room.status === 'playing' &&
            (room.hostId === playerId || room.guestId === playerId)
          ) {
            enterRoomAsMatch(room, playerId, false);
          } else {
            setOnlineLobbyTab('rooms');
            setPage('tournaments');
            setSyncMessage(`Invite link opened for ${room.hostName}'s 1v1 table.`);
          }
        })
        .catch(() => {});
    }
  }, [playerId, enterRoomAsMatch]);

  // Hydrate cloud match history & sync pre-Supabase local tournaments on login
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

    fetchCloudMatchHistoryAsync(account.id)
      .then((cloudRows) => {
        if (cloudRows.length === 0) return;
        setMatchHistory((prev) => {
          const byId = new Map(prev.map((m) => [m.id, m]));
          for (const row of cloudRows) {
            const existing = byId.get(row.id);
            byId.set(row.id, {
              id: row.id,
              dateIso: row.dateIso,
              opponent: row.opponent,
              mode: row.mode,
              outcome: row.outcome,
              reason: row.reason,
              movesCount: row.movesCount,
              playerSide: row.playerSide,
              pgnMoves: row.pgnMoves,
              reviewSnapshots: existing?.reviewSnapshots,
            });
          }
          return Array.from(byId.values())
            .sort((a, b) => b.dateIso.localeCompare(a.dateIso))
            .slice(0, 30);
        });
      })
      .catch(() => {});
  }, [account, refreshLobbyFromCloud]);

  // Auto-enter match when an opponent joins your hosted 1v1 room or rematch room + Tab Badge & Sound Ping
  useEffect(() => {
    const waitingMine = onlineRooms.some(
      (r) => r.status === 'waiting' && r.hostId === playerId
    );
    document.title = waitingMine
      ? '⏳ Waiting for opponent... | EOS Chess'
      : 'EOS Philippine Chess';

    const rematchRoomId = rematchHostRoomIdRef.current;
    if (rematchRoomId) {
      const joinedRematch = onlineRooms.find(
        (r) => r.id === rematchRoomId && r.status === 'playing' && r.guestId
      );
      if (joinedRematch) {
        rematchHostRoomIdRef.current = null;
        if (document.hidden) playNotifyPing(false);
        enterRoomAsMatch(joinedRematch, playerId, false);
        return;
      }
    }

    if (activeTournamentMatch || page === 'play') return;
    const joinedMine = onlineRooms.find(
      (r) => r.status === 'playing' && r.hostId === playerId && r.guestId
    );
    if (joinedMine) {
      if (document.hidden) playNotifyPing(false);
      document.title = '● Match Ready! | EOS Chess';
      enterRoomAsMatch(joinedMine, playerId, false);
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

  const handleSelectBoardSkin = useCallback((id: BoardSkinId) => {
    setBoardSkin(id);
    try {
      localStorage.setItem('eos_board_skin', id);
    } catch {
      // ignore
    }
  }, []);

  const handleSelectSoundPack = useCallback((id: SoundPackId) => {
    setSoundPackState(id);
    persistSoundPack(id);
  }, []);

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

  const handleDeleteTournament = useCallback((tournamentId: string) => {
    setTournaments((prev) => {
      const next = prev.filter((ev) => ev.id !== tournamentId);
      saveLocalTournaments(next);
      return next;
    });
    deleteTournamentAsync(tournamentId)
      .then((res) => {
        if (!res.ok && res.error) {
          setSyncMessage(`Could not delete tournament from cloud: ${res.error}`);
        } else {
          setSyncMessage('Tournament removed.');
        }
      })
      .catch(() => {});
  }, []);

  const handleSyncLocalTournaments = useCallback(async () => {
    if (!account) {
      setAuthInitialTab('login');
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
    async (
      minutes: number,
      increment: number,
      side: Side = 'red',
      isPrivate = false,
      password = ''
    ) => {
      if (isOnlineConfigured && !account) {
        setAuthInitialTab('login');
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
        isPrivate,
        password,
      });
      if (!res.ok) {
        setSyncMessage(`Could not open 1v1 table: ${res.error}`);
        return;
      }
      setOnlineRooms((prev) => [res.room, ...prev.filter((r) => r.id !== res.room.id)]);
      setOnlineLobbyTab('rooms');
      setPage('tournaments');
      setSyncMessage(
        `${isPrivate ? 'Private ' : ''}1v1 Table (${minutes}|${increment}) is live! Share its link or wait for an opponent.`
      );
    },
    [account, playerId, playerName, playerRating, avatarId]
  );

  const handleJoinOnlineRoom = useCallback(
    async (room: OnlineRoom, passwordInput = '') => {
      if (isOnlineConfigured && !account) {
        setAuthInitialTab('login');
        setAuthModalOpen(true);
        return;
      }
      const res = await joinOnlineRoomAsync(
        room,
        {
          id: playerId,
          name: playerName,
          rating: playerRating,
          avatarId,
        },
        passwordInput
      );
      if (!res.ok) {
        setSyncMessage(`Could not join table: ${res.error}`);
        return;
      }
      setOnlineRooms((prev) => prev.map((r) => (r.id === res.room.id ? res.room : r)));
      enterRoomAsMatch(res.room, playerId, false);
    },
    [account, playerId, playerName, playerRating, avatarId, enterRoomAsMatch]
  );

  const handleCancelOnlineRoom = useCallback(async (room: OnlineRoom) => {
    await closeOnlineRoomAsync(room);
    setOnlineRooms((prev) => prev.filter((r) => r.id !== room.id));
  }, []);

  const handleRequestRematchRoom = useCallback(
    async (match: ActiveTournamentMatch): Promise<string | null> => {
      const res = await createOnlineRoomAsync({
        hostId: playerId,
        hostName: playerName,
        hostRating: playerRating,
        hostAvatarId: avatarId,
        hostSide: opponentOf(match.humanSide),
        minutes: match.minutes,
        increment: match.increment,
      });
      if (!res.ok) return null;
      rematchHostRoomIdRef.current = res.room.id;
      setOnlineRooms((prev) => [res.room, ...prev.filter((r) => r.id !== res.room.id)]);
      return res.room.id;
    },
    [playerId, playerName, playerRating, avatarId]
  );

  const handleAcceptRematchRoom = useCallback(
    async (roomId: string) => {
      const room = await fetchOnlineRoomByIdAsync(roomId);
      if (!room) {
        setSyncMessage('Rematch room is no longer available.');
        return;
      }
      await handleJoinOnlineRoom(room);
    },
    [handleJoinOnlineRoom]
  );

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

  const handleDirectInstall = useCallback(async () => {
    const promptEvt =
      installPromptEvent ?? (window as EosInstallWindow).__eosDeferredInstall ?? null;
    if (!promptEvt) {
      setInstallModalOpen(true);
      return;
    }
    await promptEvt.prompt();
    const choice = await promptEvt.userChoice.catch(() => ({ outcome: 'dismissed' as const }));
    (window as EosInstallWindow).__eosDeferredInstall = null;
    setInstallPromptEvent(null);
    if (choice.outcome === 'accepted') {
      setIsStandalone(true);
    }
  }, [installPromptEvent]);

  const handleOpenInstall = useCallback(() => {
    setInstallModalOpen(true);
  }, []);

  const handleRecordResult = useCallback(
    (
      record: Omit<MatchRecord, 'id' | 'dateIso'>,
      opponentRating: number,
      tournamentMeta?: {
        tournamentId: string;
        pairingId: string;
        winnerSide: 'red' | 'blue' | 'draw';
      }
    ) => {
      const matchId = `m-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
      const dateIso = new Date().toISOString();

      // Ranked Online Human stats & Elo are kept strictly separate from Practice AI
      if (record.mode === 'online') {
        if (account) {
          updateAccountAfterMatchAsync(account, opponentRating, record.outcome)
            .then((updated) => setAccount(updated))
            .catch(() => {});

          saveMatchRecordCloudAsync(account.id, {
            id: matchId,
            dateIso,
            opponent: record.opponent,
            opponentRating,
            mode: record.mode,
            outcome: record.outcome,
            reason: record.reason,
            movesCount: record.movesCount,
            playerSide: record.playerSide,
            pgnMoves: record.pgnMoves,
          }).catch(() => {});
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
      } else {
        setAiStats((prev) => {
          const next: GuestStats = {
            gamesPlayed: prev.gamesPlayed + 1,
            wins: prev.wins + (record.outcome === 'win' ? 1 : 0),
            draws: prev.draws + (record.outcome === 'draw' ? 1 : 0),
            losses: prev.losses + (record.outcome === 'loss' ? 1 : 0),
          };
          try {
            localStorage.setItem('eos_ai_stats', JSON.stringify(next));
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
          id: matchId,
          dateIso,
        };
        const next = [entry, ...prev].slice(0, 20);
        try {
          // Strip bulky full-board snapshot arrays before serializing to localStorage
          const lite = next.map(({ reviewSnapshots: _r, ...rest }) => rest);
          localStorage.setItem('eos_match_history', JSON.stringify(lite));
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
    setAiStats(empty);
    setMatchHistory([]);
    try {
      localStorage.setItem('eos_guest_stats', JSON.stringify(empty));
      localStorage.setItem('eos_ai_stats', JSON.stringify(empty));
      localStorage.setItem('eos_match_history', JSON.stringify([]));
    } catch {
      // ignore
    }
  }, []);

  const navItems = [
    { id: 'home', label: 'Home', mobileLabel: 'Home', icon: <Home size={20} /> },
    { id: 'tournaments', label: 'Online', mobileLabel: 'Online', icon: <Globe size={20} /> },
    { id: 'play', label: 'Play', mobileLabel: 'Play', icon: <Gamepad2 size={20} /> },
    { id: 'learn', label: 'Learn', mobileLabel: 'Learn', icon: <BookOpen size={20} /> },
    { id: 'stats', label: 'Profile', mobileLabel: 'Profile', icon: <BarChart3 size={20} /> },
  ] as const;

  return (
    <div className={`eos-shell${focusMode && page === 'play' ? ' eos-focus-mode' : ''}`}>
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
              <div
                style={{
                  fontWeight: 900,
                  fontSize: '1.02rem',
                  letterSpacing: '0.03em',
                  lineHeight: 1.05,
                }}
              >
                EOS
              </div>
              <div
                className="mono"
                style={{
                  fontSize: '0.6rem',
                  color: 'var(--text-muted)',
                  fontWeight: 700,
                  letterSpacing: '0.08em',
                }}
              >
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
            <span
              className="mono"
              style={{
                fontSize: '0.68rem',
                padding: '1px 5px',
                borderRadius: '5px',
                background: 'var(--bg-card)',
              }}
            >
              ⌘K
            </span>
          </button>

          <nav style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            {navItems.map((item) => {
              const active = page === item.id;
              const liveLobbyCount =
                item.id === 'tournaments'
                  ? onlineRooms.filter((r) => r.status !== 'finished').length
                  : 0;
              return (
                <button
                  key={item.id}
                  onClick={() => setPage(item.id)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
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
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '10px' }}>
                    <span
                      style={{
                        color: active ? 'var(--accent)' : 'var(--text-muted)',
                        display: 'grid',
                        placeItems: 'center',
                      }}
                    >
                      {item.icon}
                    </span>
                    {item.label}
                  </span>
                  {liveLobbyCount > 0 && (
                    <span
                      className="mono"
                      style={{
                        fontSize: '0.67rem',
                        fontWeight: 800,
                        padding: '1px 6px',
                        borderRadius: '999px',
                        background: 'var(--emerald-soft)',
                        color: 'var(--emerald-bright)',
                      }}
                    >
                      {liveLobbyCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {!isStandalone && (
            <button
              onClick={handleOpenInstall}
              className="eos-pill-btn"
              style={{
                width: '100%',
                justifyContent: 'flex-start',
                padding: '8px 11px',
                fontSize: '0.78rem',
                color: 'var(--emerald-bright)',
                borderColor: 'rgba(16,185,129,0.45)',
              }}
            >
              <Download size={14} /> {installPromptEvent ? 'Install EOS App' : 'Get Phone App'}
            </button>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
            <button
              onClick={() => setSkinModalOpen(true)}
              className="eos-pill-btn"
              title="Board Skins & Sound"
              style={{
                justifyContent: 'center',
                padding: '8px 6px',
                fontSize: '0.75rem',
              }}
            >
              <Palette size={13} color="var(--accent-bright)" />
              <span>Board</span>
            </button>

            <button
              onClick={() => setThemeModalOpen(true)}
              className="eos-pill-btn"
              title="UI Appearance Theme"
              style={{
                justifyContent: 'center',
                padding: '8px 6px',
                fontSize: '0.75rem',
              }}
            >
              {theme === 'light' ? (
                <Sun size={13} color="var(--gold)" />
              ) : theme === 'habi' ? (
                <Palette size={13} color="var(--gold)" />
              ) : (
                <Moon size={13} color="var(--gold)" />
              )}
              <span style={{ textTransform: 'capitalize' }}>{theme}</span>
            </button>
          </div>

          {isGuest ? (
            <button
              onClick={() => {
                setAuthInitialTab('login');
                setAuthModalOpen(true);
              }}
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
              style={{
                width: '100%',
                justifyContent: 'flex-start',
                padding: '8px 11px',
                fontSize: '0.8rem',
              }}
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
            <UserAvatarBadge
              name={playerName}
              userId={playerId}
              avatarId={avatarId}
              avatarUrl={avatarUrl}
              isGuest={isGuest}
              size={30}
            />
            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  fontSize: '0.8rem',
                  fontWeight: 700,
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {playerName}
              </div>
              <div className="mono" style={{ fontSize: '0.67rem', color: 'var(--text-muted)' }}>
                {isGuest
                  ? `${aiStats.wins}W AI · ${rankedStats.wins}W Online`
                  : `${playerRating} Elo`}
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

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            {!isStandalone && (
              <button
                onClick={handleOpenInstall}
                aria-label="Install EOS App on Phone"
                className="eos-pill-btn"
                style={{
                  minHeight: '36px',
                  padding: '6px 11px',
                  fontSize: '0.8rem',
                  color: 'var(--emerald-bright)',
                  borderColor: 'rgba(16,185,129,0.45)',
                  gap: '5px',
                }}
              >
                <Download size={14} />
                <span>App</span>
              </button>
            )}
            <button
              onClick={() => setSkinModalOpen(true)}
              aria-label="Board themes and sound"
              className="eos-pill-btn"
              style={{ minHeight: '36px', minWidth: '36px', padding: '6px 9px' }}
            >
              <Palette size={16} color="var(--accent-bright)" />
            </button>
            <button
              onClick={() => setThemeModalOpen(true)}
              aria-label="Choose UI theme"
              className="eos-pill-btn"
              style={{ minHeight: '36px', minWidth: '36px', padding: '6px 9px' }}
            >
              {theme === 'light' ? (
                <Sun size={16} color="var(--gold)" />
              ) : (
                <Moon size={16} color="var(--gold)" />
              )}
            </button>
            {isGuest ? (
              <button
                onClick={() => {
                  setAuthInitialTab('login');
                  setAuthModalOpen(true);
                }}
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
                aria-label={`Profile: ${playerName}`}
                title={playerName}
                style={{
                  background: 'transparent',
                  border: '2px solid var(--border-strong)',
                  borderRadius: '999px',
                  padding: '2px',
                  display: 'grid',
                  placeItems: 'center',
                  flexShrink: 0,
                }}
              >
                <UserAvatarBadge
                  name={playerName}
                  userId={playerId}
                  avatarId={avatarId}
                  avatarUrl={avatarUrl}
                  isGuest={false}
                  size={32}
                />
              </button>
            )}
          </div>
        </header>

        <main style={{ flex: 1 }}>
          {!isStandalone && installPromptEvent && !installBannerDismissed && page !== 'play' && (
            <div
              className="eos-glass"
              style={{
                maxWidth: '960px',
                margin: '10px auto 0',
                padding: '9px 14px',
                borderRadius: '12px',
                borderColor: 'rgba(16,185,129,0.42)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '10px',
                flexWrap: 'wrap',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '9px', minWidth: 0 }}>
                <img
                  src="/eos-logo-maskable.png"
                  alt=""
                  width={30}
                  height={30}
                  style={{ borderRadius: '8px', flexShrink: 0 }}
                />
                <div style={{ fontSize: '0.8rem', fontWeight: 700 }}>
                  Add EOS Chess to your Home Screen to play like a phone app
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <button
                  onClick={handleDirectInstall}
                  className="eos-cta-primary"
                  style={{ padding: '6px 12px', borderRadius: '8px', fontSize: '0.78rem', fontWeight: 800 }}
                >
                  Install App
                </button>
                <button
                  onClick={() => {
                    setInstallBannerDismissed(true);
                    try {
                      localStorage.setItem('eos_install_banner_dismissed', '1');
                    } catch {
                      // ignore
                    }
                  }}
                  aria-label="Dismiss install banner"
                  className="eos-pill-btn"
                  style={{ padding: '6px 8px' }}
                >
                  <X size={13} />
                </button>
              </div>
            </div>
          )}
          <Suspense fallback={<PageLoader />}>
            {page === 'home' && (
              <HomeView
                playerId={playerId}
                playerName={playerName}
                isGuest={isGuest}
                playerRating={playerRating}
                onChangeGuestName={handleChangeGuestName}
                stats={rankedStats}
                selectedBotId={selectedBotId}
                onSelectBotId={setSelectedBotId}
                kristelLevel={kristelLevel}
                onSelectKristelLevel={setKristelLevel}
                pieceStyle={pieceStyle}
                boardSkin={boardSkin}
                onChangePieceStyle={setPieceStyle}
                onOpenBoardSkins={() => setSkinModalOpen(true)}
                onlineRooms={onlineRooms}
                tournaments={tournaments}
                onOpenOnlineLobby={(tab = 'rooms') => {
                  setOnlineLobbyTab(tab);
                  setPage('tournaments');
                }}
                onQuickHostOnline={(min, inc) => handleHostOnlineRoom(min, inc, 'red')}
                onJoinOnlineRoom={(room) => handleJoinOnlineRoom(room)}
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
                onOpenAuth={() => {
                  setAuthInitialTab('login');
                  setAuthModalOpen(true);
                }}
              />
            )}

            {page === 'play' && (
              <PlayView
                playerId={playerId}
                playerName={playerName}
                playerRating={playerRating}
                isGuest={isGuest}
                avatarId={avatarId}
                avatarUrl={avatarUrl}
                selectedBotId={selectedBotId}
                onChangeBotId={setSelectedBotId}
                kristelLevel={kristelLevel}
                onChangeKristelLevel={setKristelLevel}
                pieceStyle={pieceStyle}
                boardSkin={boardSkin}
                focusMode={focusMode}
                onToggleFocusMode={() => setFocusMode((f) => !f)}
                onOpenBoardSkins={() => setSkinModalOpen(true)}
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
                onInspectPlayer={(name) => setInspectedPlayerKey(name)}
                onOpenReview={(title, snapshots) => setReviewModal({ title, snapshots })}
                onRequestRematchRoom={handleRequestRematchRoom}
                onAcceptRematchRoom={handleAcceptRematchRoom}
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
                initialTournamentId={deepLinkedTourneyId}
                onlineRooms={onlineRooms}
                tournaments={tournaments}
                unsyncedLocalCount={unsyncedLocalCount}
                syncMessage={syncMessage}
                onSyncLocalToCloud={handleSyncLocalTournaments}
                onHostOnlineRoom={handleHostOnlineRoom}
                onJoinOnlineRoom={handleJoinOnlineRoom}
                onEnterOnlineRoom={(room) => enterRoomAsMatch(room, playerId, false)}
                onSpectateOnlineRoom={(room) => enterRoomAsMatch(room, playerId, true)}
                onCancelOnlineRoom={handleCancelOnlineRoom}
                onUpdateTournament={handleUpdateTournament}
                onDeleteTournament={handleDeleteTournament}
                onInspectPlayer={(name) => setInspectedPlayerKey(name)}
                onStartTournamentMatch={(match) => {
                  if (match.opponentBotId) setSelectedBotId(match.opponentBotId);
                  setActiveTournamentMatch(match);
                  setPlayMode(match.opponentBotId && !match.spectatorMode ? 'bot' : 'online');
                  setPage('play');
                }}
                onOpenAuth={() => {
                  setAuthInitialTab('login');
                  setAuthModalOpen(true);
                }}
              />
            )}

            {page === 'learn' && (
              <LearnView
                pieceStyle={pieceStyle}
                boardSkin={boardSkin}
                onStartPlay={() => {
                  setActiveTournamentMatch(null);
                  setOnlineLobbyTab('rooms');
                  setPage('tournaments');
                }}
              />
            )}

            {page === 'stats' && (
              <StatsView
                account={account}
                playerId={playerId}
                playerName={playerName}
                playerRating={playerRating}
                isGuest={isGuest}
                avatarId={avatarId}
                avatarUrl={avatarUrl}
                onChangeCustomAvatar={(url) => {
                  setCustomAvatarUrl(url);
                  if (account) {
                    setAccount({ ...account, avatarUrl: url });
                  }
                }}
                stats={rankedStats}
                aiStats={aiStats}
                matchHistory={matchHistory}
                selectedBotId={selectedBotId}
                onAccountUpdated={setAccount}
                onInspectPlayer={(name) => setInspectedPlayerKey(name)}
                onReviewMatch={(rec) => {
                  if (rec.reviewSnapshots && rec.reviewSnapshots.length > 0) {
                    setReviewModal({
                      title: `vs ${rec.opponent}`,
                      snapshots: rec.reviewSnapshots,
                    });
                  }
                }}
                onPlayOnline={() => {
                  setOnlineLobbyTab('rooms');
                  setPage('tournaments');
                }}
                onPlayVsBot={() => {
                  setActiveTournamentMatch(null);
                  setPlayMode('bot');
                  setPage('play');
                }}
                onOpenAuth={() => {
                  setAuthInitialTab('login');
                  setAuthModalOpen(true);
                }}
                onLogout={handleLogout}
                onResetStats={handleResetStats}
                isStandalone={isStandalone}
                onOpenInstall={handleOpenInstall}
              />
            )}
          </Suspense>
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
                  gap: '4px',
                  minHeight: '48px',
                  padding: '6px 2px',
                  border: 'none',
                  background: active ? 'var(--gold-soft)' : 'transparent',
                  borderRadius: '12px',
                  color: active ? 'var(--accent-hover)' : 'var(--text-muted)',
                  fontSize: '0.74rem',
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
      <Suspense fallback={null}>
        {cmdOpen && (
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
            onOpenAuth={() => {
              setAuthInitialTab('login');
              setAuthModalOpen(true);
            }}
            pieceStyle={pieceStyle}
            onTogglePieceStyle={() =>
              setPieceStyle((s) => (s === 'figurine' ? 'disc' : 'figurine'))
            }
          />
        )}

        {/* Auth Modal */}
        {authModalOpen && (
          <AuthModal
            initialTab={authInitialTab}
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
      </Suspense>

      {/* Lazy Modals */}
      <Suspense fallback={null}>
        {skinModalOpen && (
          <BoardSkinModal
            open={skinModalOpen}
            boardSkin={boardSkin}
            soundPack={soundPack}
            pieceStyle={pieceStyle}
            onSelectBoardSkin={handleSelectBoardSkin}
            onSelectSoundPack={handleSelectSoundPack}
            onClose={() => setSkinModalOpen(false)}
          />
        )}

        {inspectedPlayerKey && (
          <PlayerProfileModal
            playerKey={inspectedPlayerKey}
            onClose={() => setInspectedPlayerKey(null)}
          />
        )}

        {reviewModal && (
          <PostGameReviewModal
            open={Boolean(reviewModal)}
            title={reviewModal.title}
            snapshots={reviewModal.snapshots}
            pieceStyle={pieceStyle}
            boardSkin={boardSkin}
            onClose={() => setReviewModal(null)}
          />
        )}

        {installModalOpen && (
          <InstallAppModal
            open={installModalOpen}
            canDirectPrompt={Boolean(installPromptEvent)}
            isStandalone={isStandalone}
            onDirectInstall={handleDirectInstall}
            onClose={() => setInstallModalOpen(false)}
          />
        )}
      </Suspense>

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
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '14px',
              }}
            >
              <h3 style={{ margin: 0, fontSize: '1.08rem', fontWeight: 800 }}>App Theme</h3>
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
                      border: selected
                        ? '1.5px solid var(--gold)'
                        : '1px solid var(--border)',
                      background: selected ? 'var(--bg-card-hover)' : 'var(--bg-elev)',
                      color: 'var(--text)',
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>{opt.label}</div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                        {opt.desc}
                      </div>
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
