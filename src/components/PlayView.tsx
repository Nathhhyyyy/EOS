import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Bot,
  ChevronDown,
  Eye,
  Flag,
  Globe,
  Handshake,
  Lightbulb,
  Maximize2,
  Minimize2,
  MoreHorizontal,
  Palette,
  RotateCcw,
  RotateCw,
  Search,
  Sparkles,
  Trophy,
  Undo2,
  Users,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
} from 'lucide-react';
import {
  chooseBotPlanAsync,
  chooseHintPlanAsync,
  evaluateBoardAsync,
} from '../engine/aiClient';
import { BoardSkinId, getBoardSkin } from '../engine/boardThemes';
import { BotId, getBotById } from '../engine/bots';
import {
  buildOccupancyMap,
  canEndTurn,
  captureTargetPiece,
  cloneSnapshot,
  createInitialGameState,
  DIAGONAL_DIRS,
  endCurrentTurn,
  GameSnapshot,
  GameState,
  getActivePieceOptions,
  getStatusMessage,
  isValidSpot,
  keyOf,
  moveSelectedPiece,
  opponentOf,
  Piece,
  PIECE_DEFS,
  PIECE_ORDER,
  PieceType,
  selectPiece,
  Side,
  SPOT_BY_KEY,
  SPOTS,
  undoTurns,
} from '../engine/eos';
import type { KristelLevel } from '../engine/kristel';
import {
  ActiveTournamentMatch,
  OpponentMode,
  SideChoice,
  TIME_PRESETS,
} from '../engine/matchTypes';
import { useMatchClock } from '../hooks/useMatchClock';
import {
  ChatMessage,
  hydrateMatchStateAsync,
  LiveMatchAction,
  publishMatchState,
  subscribeToMatch,
  subscribeToMatchPresence,
} from '../lib/realtimeMatch';
import {
  playCaptureSound,
  playDangerSound,
  playEndSound,
  playMoveSound,
  playNotifyPing,
  playSelectSound,
} from '../utils/sound';
import { BotAvatar, UserAvatarBadge } from './BotAvatar';
import { CaptureEffect, EosBoard, HintHighlight } from './EosBoard';
import { PieceIcon, PieceStyle } from './PieceArt';
import { PlayViewDock } from './PlayViewDock';
import { MiniPieceToken } from './RulesPanel';
import { MatchRecord } from './StatsView';

export type { ActiveTournamentMatch, OpponentMode, SideChoice };
export { TIME_PRESETS };

interface PlayViewProps {
  playerId: string;
  playerName: string;
  playerRating: number;
  isGuest: boolean;
  avatarId: number;
  avatarUrl?: string | null;
  selectedBotId: BotId;
  onChangeBotId: (botId: BotId) => void;
  kristelLevel: KristelLevel;
  onChangeKristelLevel: (level: KristelLevel) => void;
  pieceStyle: PieceStyle;
  boardSkin: BoardSkinId;
  focusMode: boolean;
  onToggleFocusMode: () => void;
  onOpenBoardSkins: () => void;
  onChangePieceStyle: (style: PieceStyle) => void;
  initialMode: OpponentMode;
  quickLaunchConfig?: { presetId: string; untimed: boolean; seq: number } | null;
  activeTournamentMatch: ActiveTournamentMatch | null;
  onOpenOnlineLobby: () => void;
  onReturnToTournament: () => void;
  onInspectPlayer: (name: string) => void;
  onOpenReview: (title: string, snapshots: GameSnapshot[]) => void;
  onRequestRematchRoom: (match: ActiveTournamentMatch) => Promise<string | null>;
  onAcceptRematchRoom: (roomId: string) => void;
  onRecordResult: (
    record: Omit<MatchRecord, 'id' | 'dateIso'>,
    opponentRating: number,
    tournamentMeta?: {
      tournamentId: string;
      pairingId: string;
      winnerSide: 'red' | 'blue' | 'draw';
    }
  ) => void;
}

function formatClock(ms: number): string {
  const clamped = Math.max(0, Math.ceil(ms / 1000));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const PlayView: React.FC<PlayViewProps> = ({
  playerId,
  playerName,
  playerRating,
  isGuest,
  avatarId,
  avatarUrl = null,
  selectedBotId,
  onChangeBotId,
  kristelLevel,
  onChangeKristelLevel,
  pieceStyle,
  boardSkin,
  focusMode,
  onToggleFocusMode,
  onOpenBoardSkins,
  onChangePieceStyle,
  initialMode,
  quickLaunchConfig = null,
  activeTournamentMatch,
  onOpenOnlineLobby,
  onReturnToTournament,
  onInspectPlayer,
  onOpenReview,
  onRequestRematchRoom,
  onAcceptRematchRoom,
  onRecordResult,
}) => {
  const skin = useMemo(() => getBoardSkin(boardSkin), [boardSkin]);
  const isSpectator = Boolean(activeTournamentMatch?.spectatorMode);
  const isOnlineHumanMatch = Boolean(
    activeTournamentMatch && !activeTournamentMatch.opponentBotId
  );
  const activeBot = getBotById(activeTournamentMatch?.opponentBotId ?? selectedBotId);

  const [mode, setMode] = useState<OpponentMode>(
    activeTournamentMatch
      ? activeTournamentMatch.opponentBotId
        ? 'bot'
        : 'online'
      : initialMode
  );
  const [sideChoice, setSideChoice] = useState<SideChoice>(
    activeTournamentMatch ? activeTournamentMatch.humanSide : 'red'
  );
  const [humanSide, setHumanSide] = useState<Side>(
    activeTournamentMatch ? activeTournamentMatch.humanSide : 'red'
  );
  const [presetId, setPresetId] = useState<string>('rapid');
  const [customMin, setCustomMin] = useState<number>(5);
  const [customInc, setCustomInc] = useState<number>(3);
  const [noClockPref, setNoClockPref] = useState<boolean>(false);

  const [gameState, setGameState] = useState<GameState>(() => createInitialGameState());
  const [historyViewIndex, setHistoryViewIndex] = useState<number | null>(null);
  const [hint, setHint] = useState<HintHighlight | null>(null);
  const [hintText, setHintText] = useState<string | null>(null);
  const [flipped, setFlipped] = useState<boolean>(
    activeTournamentMatch && !activeTournamentMatch.spectatorMode
      ? activeTournamentMatch.humanSide === 'blue'
      : false
  );
  const [muted, setMuted] = useState<boolean>(false);
  const [untimed, setUntimed] = useState<boolean>(false);
  const [gameStarted, setGameStarted] = useState<boolean>(true);
  const [boardZoomed, setBoardZoomed] = useState<boolean>(false);
  const [landscapeMode, setLandscapeMode] = useState<boolean>(false);
  const [isViewportLandscape, setIsViewportLandscape] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth > window.innerHeight : false
  );
  const [showPieceLabels, setShowPieceLabels] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('eos_piece_labels');
      return saved === null ? true : saved === '1';
    } catch {
      return true;
    }
  });
  const [highlightType, setHighlightType] = useState<PieceType | null>(null);
  const [spotlightOpen, setSpotlightOpen] = useState<boolean>(false);
  const [mobileMoreOpen, setMobileMoreOpen] = useState<boolean>(false);
  const [inspectedPiece, setInspectedPiece] = useState<Piece | null>(null);

  const [activeTab, setActiveTab] = useState<'moves' | 'chat' | 'match' | 'rules'>('moves');
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [pendingDrawOffer, setPendingDrawOffer] = useState<{ from: Side } | null>(null);
  const [pendingUndoRequest, setPendingUndoRequest] = useState<{ from: Side } | null>(null);
  const [pendingRematch, setPendingRematch] = useState<{ from: Side } | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [confirmResign, setConfirmResign] = useState<boolean>(false);
  const [overlayDismissed, setOverlayDismissed] = useState<boolean>(false);
  const [isBotAnimating, setIsBotAnimating] = useState<boolean>(false);
  const [captureEffects, setCaptureEffects] = useState<CaptureEffect[]>([]);
  const [focusedSpotKey, setFocusedSpotKey] = useState<number | null>(null);

  // Presence & 90s Abandonment Claim state
  const [onlineUserIds, setOnlineUserIds] = useState<string[]>([]);
  const [opponentSeenEver, setOpponentSeenEver] = useState<boolean>(false);
  const [opponentAwaySec, setOpponentAwaySec] = useState<number>(0);

  const prevThreatenedRef = useRef<string>('');
  const noticeTimerRef = useRef<number | null>(null);
  const sessionRef = useRef<number>(1);
  const recordedSessionRef = useRef<number>(0);
  const botTimersRef = useRef<number[]>([]);
  const actionTimersRef = useRef<number[]>([]);
  const clientIdRef = useRef<string>(`${playerId}-${Math.random().toString(36).slice(2, 8)}`);
  const gameStateRef = useRef<GameState>(gameState);
  gameStateRef.current = gameState;
  const chatRef = useRef<ChatMessage[]>(chatMessages);
  chatRef.current = chatMessages;

  const activeTimeSpec = useMemo(() => {
    if (activeTournamentMatch) {
      return {
        minutes: activeTournamentMatch.minutes,
        increment: activeTournamentMatch.increment,
      };
    }
    if (presetId === 'custom') {
      return {
        minutes: Math.min(180, Math.max(1, customMin)),
        increment: Math.min(60, Math.max(0, customInc)),
      };
    }
    const found = TIME_PRESETS.find((p) => p.id === presetId) ?? TIME_PRESETS[2];
    return { minutes: found.minutes, increment: found.increment };
  }, [activeTournamentMatch, presetId, customMin, customInc]);

  const showNotice = useCallback((msg: string) => {
    setStatusNotice(msg);
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current);
    }
    noticeTimerRef.current = window.setTimeout(() => {
      setStatusNotice(null);
      noticeTimerRef.current = null;
    }, 4500);
  }, []);

  const triggerCaptureFx = useCallback((spotKey: number, points: number, side: Side) => {
    const id = `fx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setCaptureEffects((prev) => [...prev, { id, spotKey, points, side }]);
    window.setTimeout(() => {
      setCaptureEffects((prev) => prev.filter((item) => item.id !== id));
    }, 900);
  }, []);

  const togglePieceLabels = useCallback(() => {
    setShowPieceLabels((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('eos_piece_labels', next ? '1' : '0');
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  useEffect(() => {
    const syncOrient = () => {
      setIsViewportLandscape(window.innerWidth > window.innerHeight);
    };
    window.addEventListener('resize', syncOrient);
    window.addEventListener('orientationchange', syncOrient);
    return () => {
      window.removeEventListener('resize', syncOrient);
      window.removeEventListener('orientationchange', syncOrient);
    };
  }, []);

  const handleToggleLandscape = useCallback(async () => {
    if (!landscapeMode) {
      setLandscapeMode(true);
      try {
        const docEl = document.documentElement;
        if (docEl.requestFullscreen && !document.fullscreenElement) {
          await docEl.requestFullscreen().catch(() => {});
        }
        const orient = screen.orientation as ScreenOrientation & {
          lock?: (o: string) => Promise<void>;
        };
        if (orient?.lock) {
          await orient.lock('landscape').catch(() => {});
        }
      } catch {
        // Fallback to CSS Theater Landscape when browser forbids orientation lock
      }
      setIsViewportLandscape(window.innerWidth > window.innerHeight);
    } else {
      setLandscapeMode(false);
      try {
        const orient = screen.orientation as ScreenOrientation & { unlock?: () => void };
        orient?.unlock?.();
        if (document.fullscreenElement && document.exitFullscreen) {
          await document.exitFullscreen().catch(() => {});
        }
      } catch {
        // ignore
      }
    }
  }, [landscapeMode]);

  useEffect(() => {
    return () => {
      try {
        const orient = screen.orientation as ScreenOrientation & { unlock?: () => void };
        orient?.unlock?.();
      } catch {
        // ignore
      }
    };
  }, []);

  const theaterLandscape = landscapeMode && !isViewportLandscape;

  const clearBotTimers = useCallback(() => {
    for (const id of botTimersRef.current) window.clearTimeout(id);
    botTimersRef.current = [];
    for (const id of actionTimersRef.current) window.clearTimeout(id);
    actionTimersRef.current = [];
    setIsBotAnimating(false);
  }, []);

  const clearHint = useCallback(() => {
    setHint(null);
    setHintText(null);
  }, []);

  const broadcastState = useCallback(
    (
      nextState: GameState,
      clockData: {
        clocksMs: { red: number; blue: number };
        clocksAtTurnStart?: { red: number; blue: number };
        turnStartedAt?: number | null;
      },
      action: LiveMatchAction = { type: 'sync' },
      overrideChat?: ChatMessage[]
    ) => {
      if (!isOnlineHumanMatch || !activeTournamentMatch) return;
      publishMatchState(
        {
          matchId: activeTournamentMatch.matchId,
          snapshot: cloneSnapshot(nextState),
          clocksMs: clockData.clocksMs,
          clocksAtTurnStart: clockData.clocksAtTurnStart,
          turnStartedAt: clockData.turnStartedAt,
          chat: overrideChat ?? chatRef.current,
          senderClientId: clientIdRef.current,
          action,
        },
        {
          tournamentId: activeTournamentMatch.isDirectOnlineRoom
            ? null
            : activeTournamentMatch.tournamentId,
          redPlayerId: activeTournamentMatch.redPlayerId,
          bluePlayerId: activeTournamentMatch.bluePlayerId,
        }
      ).catch(() => {});
    },
    [isOnlineHumanMatch, activeTournamentMatch]
  );

  const handleFlagged = useCallback(
    (flaggedSide: Side, finalClocks: { red: number; blue: number }) => {
      if (isSpectator) return;
      const winner = opponentOf(flaggedSide);
      setGameState((gs) => {
        if (gs.result) return gs;
        const timedOut: GameState = {
          ...gs,
          phase: 'IDLE',
          selectedPieceId: null,
          lockedPieceId: null,
          result: {
            winner,
            reason: 'Time',
            detail: `${flaggedSide === 'red' ? skin.firstSide.label : skin.secondSide.label} ran out of time.`,
          },
        };
        if (mode === 'online') {
          broadcastState(timedOut, {
            clocksMs: finalClocks,
            clocksAtTurnStart: finalClocks,
            turnStartedAt: null,
          });
        }
        return timedOut;
      });
    },
    [isSpectator, skin.firstSide.label, skin.secondSide.label, mode, broadcastState]
  );

  const {
    clocksMs,
    clocksRef,
    anchorRef,
    resetClocks,
    syncFromRemote,
    computeTurnTransition,
  } = useMatchClock({
    active: gameStarted,
    untimed,
    hasStartedMoves: gameState.moves.length > 0,
    hasResult: Boolean(gameState.result),
    activeTurn: gameState.turn,
    mode,
    incrementSec: activeTimeSpec.increment,
    initialMinutes: activeTimeSpec.minutes,
    onFlagged: handleFlagged,
  });

  const startNewGame = useCallback(
    (
      nextMode: OpponentMode = mode,
      nextSideChoice: SideChoice = sideChoice,
      nextNoClock: boolean = noClockPref,
      customMinutes?: number
    ) => {
      clearBotTimers();
      clearHint();
      sessionRef.current += 1;

      const resolvedSide: Side = activeTournamentMatch
        ? activeTournamentMatch.humanSide
        : nextMode === 'local'
          ? 'red'
          : nextSideChoice === 'random'
            ? Math.random() < 0.5
              ? 'red'
              : 'blue'
            : nextSideChoice;

      setHumanSide(resolvedSide);
      setFlipped(
        !isSpectator && (nextMode === 'bot' || nextMode === 'online') && resolvedSide === 'blue'
      );
      setGameState(createInitialGameState());
      setHistoryViewIndex(null);
      setPendingDrawOffer(null);
      setPendingUndoRequest(null);
      setPendingRematch(null);
      setChatMessages([]);
      setStatusNotice(null);
      setConfirmResign(false);
      setOverlayDismissed(false);
      setOpponentSeenEver(false);
      setOpponentAwaySec(0);

      resetClocks(customMinutes ?? activeTimeSpec.minutes);

      const isUntimed = Boolean(nextNoClock && !activeTournamentMatch);
      setUntimed(isUntimed);
      setGameStarted(true);
      setActiveTab('moves');
    },
    [
      mode,
      sideChoice,
      noClockPref,
      activeTournamentMatch,
      isSpectator,
      activeTimeSpec.minutes,
      clearBotTimers,
      clearHint,
      resetClocks,
    ]
  );

  useEffect(() => {
    if (activeTournamentMatch) {
      const m: OpponentMode = activeTournamentMatch.opponentBotId ? 'bot' : 'online';
      setMode(m);
      setSideChoice(activeTournamentMatch.humanSide);
      setNoClockPref(false);
      startNewGame(m, activeTournamentMatch.humanSide, false, activeTournamentMatch.minutes);
    } else if (quickLaunchConfig) {
      const found = TIME_PRESETS.find((p) => p.id === quickLaunchConfig.presetId) ?? TIME_PRESETS[2];
      setPresetId(found.id);
      setNoClockPref(quickLaunchConfig.untimed);
      setMode('bot');
      startNewGame('bot', sideChoice, quickLaunchConfig.untimed, found.minutes);
    } else {
      setMode(initialMode);
      startNewGame(initialMode, initialMode === 'local' ? 'red' : sideChoice, noClockPref);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTournamentMatch?.matchId, quickLaunchConfig?.seq, initialMode]);

  useEffect(() => clearBotTimers, [clearBotTimers]);

  // Real-time 1v1 human online sync + re-hydration on focus/reconnect
  useEffect(() => {
    if (!isOnlineHumanMatch || !activeTournamentMatch) return;

    const applyRemote = (payload: Parameters<typeof syncFromRemote>[0] & {
      snapshot: GameSnapshot;
      chat?: ChatMessage[];
      action?: LiveMatchAction;
    }) => {
      setGameStarted(true);
      if (payload.chat) setChatMessages(payload.chat);

      if (payload.action?.type === 'chat_message') {
        if (document.hidden) playNotifyPing(muted);
        return;
      }
      if (payload.action?.type === 'rematch_offer') {
        setPendingRematch({ from: payload.action.from });
        showNotice(`${activeTournamentMatch.opponentName} wants a Rematch!`);
        return;
      }
      if (payload.action?.type === 'rematch_accept') {
        onAcceptRematchRoom(payload.action.newRoomId);
        return;
      }
      if (payload.action?.type === 'draw_offer') {
        setPendingDrawOffer({ from: payload.action.from });
        showNotice(`${activeTournamentMatch.opponentName} offered a Draw.`);
        return;
      }
      if (payload.action?.type === 'draw_response') {
        setPendingDrawOffer(null);
        if (payload.action.accepted) {
          syncFromRemote({
            ...payload,
            turn: payload.snapshot.turn,
            movesCount: payload.snapshot.moves.length,
          });
          setGameState((prev) => ({
            ...payload.snapshot,
            history: prev.history,
          }));
        } else {
          showNotice(`${activeTournamentMatch.opponentName} declined your draw offer.`);
        }
        return;
      }
      if (payload.action?.type === 'undo_request') {
        setPendingUndoRequest({ from: payload.action.from });
        showNotice(`${activeTournamentMatch.opponentName} requested an Undo.`);
        return;
      }
      if (payload.action?.type === 'undo_response') {
        setPendingUndoRequest(null);
        if (payload.action.accepted) {
          clearHint();
          setHistoryViewIndex(null);
          setPendingDrawOffer(null);
          syncFromRemote({
            ...payload,
            turn: payload.snapshot.turn,
            movesCount: payload.snapshot.moves.length,
          });
          setGameState({
            ...payload.snapshot,
            history: payload.action.history ?? [],
          });
          showNotice(`${activeTournamentMatch.opponentName} accepted your Undo.`);
        } else {
          showNotice(`${activeTournamentMatch.opponentName} declined your undo request.`);
        }
        return;
      }

      syncFromRemote({
        clocksMs: payload.clocksMs,
        clocksAtTurnStart: payload.clocksAtTurnStart,
        turnStartedAt: payload.turnStartedAt,
        turn: payload.snapshot.turn,
        movesCount: payload.snapshot.moves.length,
      });

      setGameState((prev) => {
        const isNewRemoteAction = payload.snapshot.moves.length > prev.moves.length;
        if (isNewRemoteAction) {
          setPendingDrawOffer(null);
          setPendingUndoRequest(null);
          if (document.hidden || payload.snapshot.turn === humanSide) {
            playNotifyPing(muted);
          }
        }
        const shouldPushHistory = prev.phase === 'IDLE' && isNewRemoteAction;
        return {
          ...payload.snapshot,
          history: shouldPushHistory
            ? [...prev.history, cloneSnapshot(prev)]
            : prev.history,
        };
      });
    };

    const unsub = subscribeToMatch(activeTournamentMatch.matchId, clientIdRef.current, (payload) => {
      applyRemote({
        ...payload,
        turn: payload.snapshot.turn,
        movesCount: payload.snapshot.moves.length,
      });
    });

    const rehydrate = () => {
      hydrateMatchStateAsync(activeTournamentMatch.matchId)
        .then((p) => {
          if (p) {
            applyRemote({
              ...p,
              turn: p.snapshot.turn,
              movesCount: p.snapshot.moves.length,
            });
          }
        })
        .catch(() => {});
    };

    window.addEventListener('focus', rehydrate);
    window.addEventListener('online', rehydrate);
    return () => {
      unsub();
      window.removeEventListener('focus', rehydrate);
      window.removeEventListener('online', rehydrate);
    };
  }, [
    isOnlineHumanMatch,
    activeTournamentMatch,
    showNotice,
    clearHint,
    syncFromRemote,
    muted,
    humanSide,
    onAcceptRematchRoom,
  ]);

  // Presence tracking + 90s Abandonment Claim timer
  const expectedOpponentId = useMemo(() => {
    if (!activeTournamentMatch || !isOnlineHumanMatch || isSpectator) return null;
    if (activeTournamentMatch.opponentId) return activeTournamentMatch.opponentId;
    return activeTournamentMatch.humanSide === 'red'
      ? activeTournamentMatch.bluePlayerId ?? null
      : activeTournamentMatch.redPlayerId ?? null;
  }, [activeTournamentMatch, isOnlineHumanMatch, isSpectator]);

  useEffect(() => {
    if (!isOnlineHumanMatch || !activeTournamentMatch) return;
    return subscribeToMatchPresence(
      activeTournamentMatch.matchId,
      { userId: playerId, name: playerName },
      (ids) => {
        setOnlineUserIds(ids);
        if (expectedOpponentId && ids.includes(expectedOpponentId)) {
          setOpponentSeenEver(true);
          setOpponentAwaySec(0);
        }
      }
    );
  }, [isOnlineHumanMatch, activeTournamentMatch, playerId, playerName, expectedOpponentId]);

  const isOpponentOnline = Boolean(
    expectedOpponentId && onlineUserIds.includes(expectedOpponentId)
  );

  useEffect(() => {
    if (
      !isOnlineHumanMatch ||
      isSpectator ||
      gameState.result ||
      isOpponentOnline ||
      (!opponentSeenEver && gameState.moves.length === 0)
    ) {
      setOpponentAwaySec(0);
      return;
    }
    const timer = window.setInterval(() => {
      setOpponentAwaySec((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isOnlineHumanMatch, isSpectator, gameState.result, gameState.moves.length, isOpponentOnline, opponentSeenEver]);

  const handleClaimAbandonWin = () => {
    if (opponentAwaySec < 90 || gameState.result || isSpectator) return;
    const winner = humanSide;
    const next: GameState = {
      ...gameStateRef.current,
      phase: 'IDLE',
      selectedPieceId: null,
      lockedPieceId: null,
      result: {
        winner,
        reason: 'Resignation',
        detail: `${activeTournamentMatch?.opponentName ?? 'Opponent'} disconnected for 90s (Abandonment).`,
      },
    };
    setGameState(next);
    broadcastState(next, {
      clocksMs: clocksRef.current,
      clocksAtTurnStart: clocksRef.current,
      turnStartedAt: null,
    });
  };

  // Record finished games (Online Ranked vs Bot Practice separated!)
  useEffect(() => {
    if (!gameState.result || isSpectator) return;
    if (recordedSessionRef.current === sessionRef.current) return;
    recordedSessionRef.current = sessionRef.current;

    const won =
      gameState.result.winner !== 'draw' &&
      (mode === 'local' || gameState.result.winner === humanSide);
    playEndSound(muted, won);

    if (mode === 'bot' || mode === 'online') {
      const outcome: 'win' | 'loss' | 'draw' =
        gameState.result.winner === 'draw'
          ? 'draw'
          : gameState.result.winner === humanSide
            ? 'win'
            : 'loss';

      const oppName = activeTournamentMatch
        ? activeTournamentMatch.opponentName
        : activeBot.name;
      const oppRating = activeTournamentMatch
        ? activeTournamentMatch.opponentRating
        : activeBot.id === 'kristel'
          ? 750 + (kristelLevel - 1) * 240
          : activeBot.rating;

      onRecordResult(
        {
          opponent: oppName,
          mode: mode === 'online' ? 'online' : 'kristel',
          outcome,
          reason: gameState.result.reason,
          movesCount: gameState.moves.length,
          playerSide: humanSide,
          pgnMoves: gameState.moves.map((m) => m.text).reverse(),
          reviewSnapshots: [...gameState.history, cloneSnapshot(gameState)],
        },
        oppRating,
        activeTournamentMatch && !activeTournamentMatch.isDirectOnlineRoom && activeTournamentMatch.pairingId
          ? {
              tournamentId: activeTournamentMatch.tournamentId,
              pairingId: activeTournamentMatch.pairingId,
              winnerSide: gameState.result.winner,
            }
          : undefined
      );
    }
  }, [
    gameState,
    isSpectator,
    mode,
    humanSide,
    muted,
    onRecordResult,
    activeBot,
    kristelLevel,
    activeTournamentMatch,
  ]);

  const botSide: Side | null = mode === 'bot' ? opponentOf(humanSide) : null;
  const isBotTurn =
    mode === 'bot' &&
    botSide !== null &&
    gameState.turn === botSide &&
    !gameState.result &&
    gameStarted;
  const isWaitingForRemote =
    mode === 'online' &&
    (isSpectator || gameState.turn !== humanSide) &&
    !gameState.result &&
    gameStarted;

  // Off-main-thread Web Worker AI Turn Execution
  useEffect(() => {
    if (!isBotTurn || !botSide || isBotAnimating) return;

    const currentSession = sessionRef.current;
    setIsBotAnimating(true);
    clearHint();

    const thinkTimer = window.setTimeout(() => {
      if (sessionRef.current !== currentSession) return;

      chooseBotPlanAsync(
        gameStateRef.current.pieces,
        botSide,
        activeBot.id,
        activeBot.id === 'kristel' ? kristelLevel : undefined
      )
        .then((plan) => {
          if (sessionRef.current !== currentSession) return;
          if (!plan) {
            setIsBotAnimating(false);
            return;
          }

          const steps: (() => void)[] = [];
          steps.push(() => {
            setGameState((prev) => selectPiece(prev, plan.pieceId));
          });

          for (const preId of plan.preCaptureIds) {
            steps.push(() => {
              playCaptureSound(muted);
              setGameState((prev) => {
                const tgt = prev.pieces.find((p) => p.id === preId);
                if (tgt) triggerCaptureFx(tgt.spotKey, PIECE_DEFS[tgt.type].points, botSide);
                return captureTargetPiece(prev, preId);
              });
            });
          }

          if (plan.moveToKey !== null) {
            const destKey = plan.moveToKey;
            steps.push(() => {
              playMoveSound(muted, plan.moveKind === 'advance');
              setGameState((prev) => moveSelectedPiece(prev, destKey));
            });
          }

          for (const postId of plan.postCaptureIds) {
            steps.push(() => {
              playCaptureSound(muted);
              setGameState((prev) => {
                const tgt = prev.pieces.find((p) => p.id === postId);
                if (tgt) triggerCaptureFx(tgt.spotKey, PIECE_DEFS[tgt.type].points, botSide);
                return captureTargetPiece(prev, postId);
              });
            });
          }

          steps.push(() => {
            setGameState((prev) => {
              if (prev.turn === botSide && !prev.result) {
                return endCurrentTurn(prev);
              }
              return prev;
            });
            setIsBotAnimating(false);
          });

          let delay = 0;
          for (const fn of steps) {
            const tid = window.setTimeout(() => {
              if (sessionRef.current !== currentSession) return;
              fn();
            }, delay);
            botTimersRef.current.push(tid);
            delay += 220;
          }
        })
        .catch(() => {
          setIsBotAnimating(false);
        });
    }, 180);

    botTimersRef.current.push(thinkTimer);
  }, [
    isBotTurn,
    botSide,
    isBotAnimating,
    gameState.pieces.length,
    activeBot.id,
    kristelLevel,
    muted,
    clearHint,
    triggerCaptureFx,
  ]);

  const isReviewingHistory =
    historyViewIndex !== null && historyViewIndex < gameState.history.length;
  const displayedSnapshot = isReviewingHistory
    ? gameState.history[historyViewIndex]
    : gameState;

  const activeOptions = useMemo(() => {
    if (isReviewingHistory || isSpectator) {
      return {
        activePiece: null,
        attackKeys: new Set<number>(),
        advanceKeys: new Set<number>(),
        capturableTargetIds: new Set<string>(),
      };
    }
    return getActivePieceOptions(gameState);
  }, [gameState, isReviewingHistory, isSpectator]);

  const boardInteractive =
    !isSpectator &&
    gameStarted &&
    !gameState.result &&
    !isBotTurn &&
    !isBotAnimating &&
    !isWaitingForRemote &&
    !isReviewingHistory;

  // Offloaded Web Worker tactical evaluation bar (0ms main-thread block)
  const [tacticalEval, setTacticalEval] = useState<{
    redScore: number;
    redPct: number;
    label: string;
  }>({ redScore: 0, redPct: 50, label: '0.0' });

  useEffect(() => {
    let cancelled = false;
    evaluateBoardAsync(displayedSnapshot.pieces, displayedSnapshot.turn)
      .then((res) => {
        if (!cancelled) setTacticalEval(res);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [displayedSnapshot.pieces, displayedSnapshot.turn]);

  const threatenedSupremoIds = useMemo(() => {
    const ids = new Set<string>();
    const occ = buildOccupancyMap(displayedSnapshot.pieces);
    for (const side of ['red', 'blue'] as const) {
      const sidePieces = displayedSnapshot.pieces.filter((p) => p.side === side);
      const su = sidePieces.find((p) => p.type === 'SU');
      if (!su) continue;
      if (sidePieces.length === 2) {
        ids.add(su.id);
        continue;
      }
      const suSpot = SPOT_BY_KEY.get(su.spotKey);
      if (!suSpot) continue;
      const enemy = opponentOf(side);
      for (const [dc, dr] of DIAGONAL_DIRS) {
        for (let d = 1; d <= 3; d++) {
          const c = suSpot.col + dc * d;
          const r = suSpot.row + dr * d;
          if (!isValidSpot(c, r)) break;
          const p = occ.get(keyOf(c, r));
          if (!p) continue;
          if (p.side === enemy && PIECE_DEFS[p.type].captureRange === d) {
            ids.add(su.id);
          }
          break;
        }
      }
    }
    return ids;
  }, [displayedSnapshot.pieces]);

  useEffect(() => {
    const sig = [...threatenedSupremoIds].sort().join(',');
    if (
      sig &&
      sig !== prevThreatenedRef.current &&
      gameStarted &&
      !gameState.result &&
      !isReviewingHistory &&
      !isSpectator
    ) {
      const mySu = gameState.pieces.find(
        (p) => p.side === humanSide && p.type === 'SU'
      );
      if (mySu && threatenedSupremoIds.has(mySu.id)) {
        playDangerSound(muted);
      }
    }
    prevThreatenedRef.current = sig;
  }, [
    threatenedSupremoIds,
    gameStarted,
    gameState.result,
    gameState.pieces,
    humanSide,
    isReviewingHistory,
    isSpectator,
    muted,
  ]);

  const handleSelectPiece = useCallback(
    (pieceId: string) => {
      if (!boardInteractive) return;
      clearHint();
      playSelectSound(muted);
      setGameState((prev) => {
        if (prev.phase !== 'IDLE') return prev;
        if (prev.selectedPieceId === pieceId) return selectPiece(prev, null);
        return selectPiece(prev, pieceId);
      });
    },
    [boardInteractive, clearHint, muted]
  );

  const commitHumanTransition = useCallback(
    (prev: GameState, next: GameState) => {
      setPendingDrawOffer(null);
      setPendingUndoRequest(null);
      if (mode === 'online') {
        const clockData = computeTurnTransition(prev, next);
        broadcastState(next, clockData, { type: 'sync' });
      }
    },
    [mode, computeTurnTransition, broadcastState]
  );

  const handleMoveToSpot = useCallback(
    (spotKey: number) => {
      if (!boardInteractive) return;
      clearHint();
      const isAdv = activeOptions.advanceKeys.has(spotKey);
      playMoveSound(muted, isAdv);
      const prev = gameStateRef.current;
      const next = moveSelectedPiece(prev, spotKey);
      if (next !== prev) {
        setGameState(next);
        commitHumanTransition(prev, next);
      }
    },
    [boardInteractive, clearHint, activeOptions.advanceKeys, muted, commitHumanTransition]
  );

  const handleCaptureTarget = useCallback(
    (targetId: string) => {
      if (!boardInteractive) return;
      clearHint();
      playCaptureSound(muted);
      const prev = gameStateRef.current;
      const tgt = prev.pieces.find((p) => p.id === targetId);
      if (tgt) {
        triggerCaptureFx(tgt.spotKey, PIECE_DEFS[tgt.type].points, prev.turn);
      }
      const next = captureTargetPiece(prev, targetId);
      if (next !== prev) {
        setGameState(next);
        commitHumanTransition(prev, next);
      }
    },
    [boardInteractive, clearHint, muted, triggerCaptureFx, commitHumanTransition]
  );

  const handleEndTurnClick = () => {
    if (!boardInteractive || !canEndTurn(gameStateRef.current)) return;
    const prev = gameStateRef.current;
    const next = endCurrentTurn(prev);
    if (next !== prev) {
      setGameState(next);
      commitHumanTransition(prev, next);
    }
  };

  const computeUndoSteps = useCallback((gs: GameState, requester: Side): number => {
    if (gs.history.length === 0) return 0;
    if (gs.phase !== 'IDLE') return 1;
    if (gs.turn === requester) return Math.min(2, gs.history.length);
    return 1;
  }, []);

  const applyUndoRewind = useCallback(
    (requester: Side) => {
      clearBotTimers();
      clearHint();
      setHistoryViewIndex(null);
      setPendingDrawOffer(null);
      setPendingUndoRequest(null);
      setConfirmResign(false);
      setOverlayDismissed(false);

      const prev = gameStateRef.current;
      const steps = computeUndoSteps(prev, requester);
      if (steps <= 0) return null;
      const rewound = undoTurns(prev, steps);
      setGameState(rewound);
      return rewound;
    },
    [clearBotTimers, clearHint, computeUndoSteps]
  );

  const handleUndo = useCallback(() => {
    if (isSpectator) return;
    const gs = gameStateRef.current;
    if (isBotAnimating || gs.history.length === 0 || gs.result || pendingUndoRequest) return;

    if (mode === 'bot') {
      setPendingUndoRequest({ from: humanSide });
      showNotice(`Asking ${activeBot.name} to accept Undo…`);
      const tid = window.setTimeout(() => {
        const rewound = applyUndoRewind(humanSide);
        if (rewound) showNotice(`${activeBot.name} agreed to Undo.`);
      }, 260);
      actionTimersRef.current.push(tid);
      return;
    }

    if (mode === 'local') {
      const requester: Side = gs.phase !== 'IDLE' ? gs.turn : opponentOf(gs.turn);
      setPendingUndoRequest({ from: requester });
      return;
    }

    setPendingUndoRequest({ from: humanSide });
    broadcastState(
      gs,
      {
        clocksMs: clocksRef.current,
        clocksAtTurnStart: anchorRef.current.clocksAtTurnStart,
        turnStartedAt: anchorRef.current.turnStartedAt,
      },
      { type: 'undo_request', from: humanSide }
    );
    showNotice(`Undo request sent to ${activeTournamentMatch?.opponentName ?? 'opponent'}.`);
  }, [
    isSpectator,
    isBotAnimating,
    pendingUndoRequest,
    mode,
    humanSide,
    activeBot.name,
    activeTournamentMatch?.opponentName,
    applyUndoRewind,
    broadcastState,
    clocksRef,
    anchorRef,
    showNotice,
  ]);

  const handleRespondUndo = useCallback(
    (accepted: boolean) => {
      const req = pendingUndoRequest;
      setPendingUndoRequest(null);
      if (!req) return;

      if (!accepted) {
        if (mode === 'online') {
          broadcastState(
            gameStateRef.current,
            {
              clocksMs: clocksRef.current,
              clocksAtTurnStart: anchorRef.current.clocksAtTurnStart,
              turnStartedAt: anchorRef.current.turnStartedAt,
            },
            { type: 'undo_response', from: humanSide, accepted: false }
          );
        }
        showNotice('Undo request declined.');
        return;
      }

      const rewound = applyUndoRewind(req.from);
      if (rewound && mode === 'online') {
        const now = rewound.moves.length > 0 && !untimed ? Date.now() : null;
        broadcastState(
          rewound,
          {
            clocksMs: clocksRef.current,
            clocksAtTurnStart: clocksRef.current,
            turnStartedAt: now,
          },
          {
            type: 'undo_response',
            from: humanSide,
            accepted: true,
            history: rewound.history,
          }
        );
      }
      showNotice('Undo agreed.');
    },
    [pendingUndoRequest, mode, humanSide, untimed, applyUndoRewind, broadcastState, clocksRef, anchorRef, showNotice]
  );

  const handleCoachHint = useCallback(() => {
    if (!boardInteractive || gameState.phase !== 'IDLE' || activeTournamentMatch) return;
    if (hint) {
      clearHint();
      return;
    }
    chooseHintPlanAsync(gameState.pieces, gameState.turn, 4)
      .then((plan) => {
        if (!plan) return;
        const piece = gameStateRef.current.pieces.find((p) => p.id === plan.pieceId);
        if (!piece) return;

        const fromSpot = SPOT_BY_KEY.get(piece.spotKey)!;
        const destSpot = plan.moveToKey !== null ? SPOT_BY_KEY.get(plan.moveToKey) : null;
        const def = PIECE_DEFS[piece.type];

        setHint({
          pieceId: plan.pieceId,
          destKey: plan.moveToKey,
          targetIds: [...plan.preCaptureIds, ...plan.postCaptureIds],
        });
        setGameState((prev) => selectPiece(prev, plan.pieceId));
        setHintText(
          destSpot
            ? `Hint: ${def.name} ${fromSpot.coord}→${destSpot.coord}`
            : `Hint: Capture with ${def.name} (${fromSpot.coord})`
        );
      })
      .catch(() => {});
  }, [boardInteractive, gameState.phase, gameState.pieces, gameState.turn, activeTournamentMatch, hint, clearHint]);

  const handleDeclareDraw = () => {
    if (isSpectator) return;
    const gs = gameStateRef.current;
    if (gs.result || !gameStarted) return;

    if (pendingDrawOffer) {
      if (mode === 'online' && pendingDrawOffer.from === humanSide) {
        setPendingDrawOffer(null);
        showNotice('Draw offer withdrawn.');
      } else if (mode === 'local') {
        setPendingDrawOffer(null);
      }
      return;
    }

    if (mode === 'bot') {
      setPendingDrawOffer({ from: humanSide });
      showNotice(`Offering draw to ${activeBot.name}…`);
      const tid = window.setTimeout(() => {
        setPendingDrawOffer(null);
        const cur = gameStateRef.current;
        if (cur.result) return;
        const curBotSide = opponentOf(humanSide);
        let botPts = 0;
        let humanPts = 0;
        for (const p of cur.pieces) {
          if (p.type === 'SU') continue;
          if (p.side === curBotSide) botPts += PIECE_DEFS[p.type].points;
          else humanPts += PIECE_DEFS[p.type].points;
        }
        if (cur.moves.length >= 6 && botPts <= humanPts + 1) {
          clearBotTimers();
          clearHint();
          setHistoryViewIndex(null);
          setGameState({
            ...cur,
            phase: 'IDLE',
            selectedPieceId: null,
            lockedPieceId: null,
            result: {
              winner: 'draw',
              reason: 'Draw',
              detail: `${activeBot.name} agreed to a draw.`,
            },
          });
        } else {
          showNotice(`${activeBot.name} declined your draw offer.`);
        }
      }, 340);
      actionTimersRef.current.push(tid);
      return;
    }

    if (mode === 'local') {
      setPendingDrawOffer({ from: gs.turn });
      return;
    }

    setPendingDrawOffer({ from: humanSide });
    broadcastState(
      gs,
      {
        clocksMs: clocksRef.current,
        clocksAtTurnStart: anchorRef.current.clocksAtTurnStart,
        turnStartedAt: anchorRef.current.turnStartedAt,
      },
      { type: 'draw_offer', from: humanSide }
    );
    showNotice(`Draw offer sent to ${activeTournamentMatch?.opponentName ?? 'opponent'}.`);
  };

  const handleRespondDraw = useCallback(
    (accepted: boolean) => {
      setPendingDrawOffer(null);
      if (!accepted) {
        if (mode === 'online') {
          broadcastState(
            gameStateRef.current,
            {
              clocksMs: clocksRef.current,
              clocksAtTurnStart: anchorRef.current.clocksAtTurnStart,
              turnStartedAt: anchorRef.current.turnStartedAt,
            },
            { type: 'draw_response', from: humanSide, accepted: false }
          );
        }
        showNotice('Draw offer declined.');
        return;
      }

      clearBotTimers();
      clearHint();
      setHistoryViewIndex(null);
      const next: GameState = {
        ...gameStateRef.current,
        phase: 'IDLE',
        selectedPieceId: null,
        lockedPieceId: null,
        result: {
          winner: 'draw',
          reason: 'Draw',
          detail: 'Draw agreed by both players.',
        },
      };
      setGameState(next);
      if (mode === 'online') {
        broadcastState(
          next,
          {
            clocksMs: clocksRef.current,
            clocksAtTurnStart: clocksRef.current,
            turnStartedAt: null,
          },
          { type: 'draw_response', from: humanSide, accepted: true }
        );
      }
    },
    [mode, humanSide, broadcastState, clocksRef, anchorRef, showNotice, clearBotTimers, clearHint]
  );

  const handleResign = () => {
    if (isSpectator || gameState.result || !gameStarted) return;
    if (!confirmResign) {
      setConfirmResign(true);
      window.setTimeout(() => setConfirmResign(false), 4000);
      return;
    }
    clearBotTimers();
    clearHint();
    setHistoryViewIndex(null);
    setPendingDrawOffer(null);
    setPendingUndoRequest(null);
    setConfirmResign(false);
    const losingSide: Side = mode === 'local' ? gameState.turn : humanSide;
    const winner = opponentOf(losingSide);
    const next: GameState = {
      ...gameStateRef.current,
      phase: 'IDLE',
      selectedPieceId: null,
      lockedPieceId: null,
      result: {
        winner,
        reason: 'Resignation',
        detail: `${losingSide === 'red' ? skin.firstSide.label : skin.secondSide.label} resigned.`,
      },
    };
    setGameState(next);
    if (mode === 'online') {
      broadcastState(next, {
        clocksMs: clocksRef.current,
        clocksAtTurnStart: clocksRef.current,
        turnStartedAt: null,
      });
    }
  };

  const handleSendMatchChat = (text: string) => {
    if (!isOnlineHumanMatch || !activeTournamentMatch || isSpectator) return;
    const msg: ChatMessage = {
      id: `mc-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      senderId: playerId,
      senderName: playerName,
      side: humanSide,
      text,
      createdAt: new Date().toISOString(),
    };
    const nextChat = [...chatRef.current, msg].slice(-60);
    setChatMessages(nextChat);
    broadcastState(
      gameStateRef.current,
      {
        clocksMs: clocksRef.current,
        clocksAtTurnStart: anchorRef.current.clocksAtTurnStart,
        turnStartedAt: anchorRef.current.turnStartedAt,
      },
      { type: 'chat_message', message: msg },
      nextChat
    );
  };

  const handleOfferRematch = async () => {
    if (!activeTournamentMatch?.isDirectOnlineRoom || isSpectator) return;
    if (pendingRematch && pendingRematch.from !== humanSide) {
      const newId = await onRequestRematchRoom(activeTournamentMatch);
      if (newId) {
        broadcastState(
          gameStateRef.current,
          { clocksMs: clocksRef.current },
          { type: 'rematch_accept', newRoomId: newId }
        );
      }
      return;
    }
    setPendingRematch({ from: humanSide });
    broadcastState(
      gameStateRef.current,
      { clocksMs: clocksRef.current },
      { type: 'rematch_offer', from: humanSide }
    );
    showNotice(`Rematch offer sent to ${activeTournamentMatch.opponentName}.`);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }

      if (e.key === 'f' || e.key === 'F') setFlipped((f) => !f);
      else if (e.key === 'z' || e.key === 'Z') handleUndo();
      else if (e.key === 'h' || e.key === 'H') handleCoachHint();
      else if (e.key === 'Escape') {
        setFocusedSpotKey(null);
        if (boardInteractive && gameState.phase === 'IDLE') {
          setGameState((prev) => selectPiece(prev, null));
        }
      } else if (
        e.key === 'ArrowUp' ||
        e.key === 'ArrowDown' ||
        e.key === 'ArrowLeft' ||
        e.key === 'ArrowRight'
      ) {
        if (!boardInteractive) return;
        e.preventDefault();
        const curSpot =
          (focusedSpotKey !== null ? SPOT_BY_KEY.get(focusedSpotKey) : null) ??
          (gameState.selectedPieceId
            ? SPOT_BY_KEY.get(
                gameState.pieces.find((p) => p.id === gameState.selectedPieceId)
                  ?.spotKey ?? -1
              )
            : null) ??
          SPOT_BY_KEY.get(keyOf(8, flipped ? 13 : 1)) ??
          SPOTS[0];
        if (!curSpot) return;

        const dirFlip = flipped ? -1 : 1;
        let dc = 0;
        let dr = 0;
        if (e.key === 'ArrowLeft') dc = -1 * dirFlip;
        else if (e.key === 'ArrowRight') dc = 1 * dirFlip;
        else if (e.key === 'ArrowUp') dr = 1 * dirFlip;
        else if (e.key === 'ArrowDown') dr = -1 * dirFlip;

        const candidates = SPOTS.filter((s) => {
          if (dc !== 0) return (s.col - curSpot.col) * dc > 0;
          return (s.row - curSpot.row) * dr > 0;
        });
        if (candidates.length === 0) return;

        candidates.sort((a, b) => {
          const dA =
            dc !== 0
              ? Math.abs(a.col - curSpot.col) + Math.abs(a.row - curSpot.row) * 2.2
              : Math.abs(a.row - curSpot.row) + Math.abs(a.col - curSpot.col) * 2.2;
          const dB =
            dc !== 0
              ? Math.abs(b.col - curSpot.col) + Math.abs(b.row - curSpot.row) * 2.2
              : Math.abs(b.row - curSpot.row) + Math.abs(b.col - curSpot.col) * 2.2;
          return dA - dB;
        });
        setFocusedSpotKey(candidates[0].key);
      } else if ((e.key === 'Enter' || e.key === ' ') && focusedSpotKey !== null && boardInteractive) {
        e.preventDefault();
        if (
          activeOptions.attackKeys.has(focusedSpotKey) ||
          activeOptions.advanceKeys.has(focusedSpotKey)
        ) {
          handleMoveToSpot(focusedSpotKey);
          return;
        }
        const occupant = gameState.pieces.find((p) => p.spotKey === focusedSpotKey);
        if (!occupant) return;
        if (activeOptions.capturableTargetIds.has(occupant.id)) {
          handleCaptureTarget(occupant.id);
        } else if (occupant.side === gameState.turn) {
          handleSelectPiece(occupant.id);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    handleUndo,
    handleCoachHint,
    boardInteractive,
    gameState.phase,
    gameState.selectedPieceId,
    gameState.pieces,
    gameState.turn,
    focusedSpotKey,
    flipped,
    activeOptions,
    handleMoveToSpot,
    handleCaptureTarget,
    handleSelectPiece,
  ]);

  const topSide: Side = flipped ? 'red' : 'blue';
  const bottomSide: Side = flipped ? 'blue' : 'red';

  const renderHudBar = (side: Side) => {
    const isRed = side === 'red';
    const isBot = mode === 'bot' && side === botSide;
    const isRemoteOpp = mode === 'online' && !isSpectator && side !== humanSide;
    const isTurn = !gameState.result && gameStarted && gameState.turn === side && !isReviewingHistory;
    const captured = isRed ? displayedSnapshot.capturedByRed : displayedSnapshot.capturedByBlue;
    const myScore = isRed ? displayedSnapshot.scores.red : displayedSnapshot.scores.blue;
    const oppScore = isRed ? displayedSnapshot.scores.blue : displayedSnapshot.scores.red;
    const delta = myScore - oppScore;
    const clockMs = clocksMs[side];
    const lowClock = !untimed && clockMs < 20000;

    const displayName = isSpectator
      ? isRed
        ? activeTournamentMatch?.spectatorRedName ?? 'Red Player'
        : activeTournamentMatch?.spectatorBlueName ?? 'Blue Player'
      : isBot
        ? activeBot.name
        : isRemoteOpp
          ? activeTournamentMatch?.opponentName ?? 'Opponent'
          : mode === 'local'
            ? isRed
              ? `Player 1 (${skin.firstSide.label})`
              : `Player 2 (${skin.secondSide.label})`
            : playerName;

    const ratingBadge = isSpectator
      ? ''
      : isBot
        ? `${activeBot.rating}`
        : isRemoteOpp
          ? `${activeTournamentMatch?.opponentRating ?? 1200}`
          : mode === 'local'
            ? ''
            : isGuest
              ? 'Guest'
              : `${playerRating}`;

    const canInspect = !isBot && mode !== 'local';

    return (
      <div
        className="eos-glass eos-hud-bar"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '10px',
          padding: '9px 14px',
          borderRadius: '14px',
          border: isTurn ? '1.5px solid var(--accent-hover)' : '1px solid var(--border)',
          boxShadow: isTurn ? '0 0 0 2px var(--gold-soft)' : undefined,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0, flex: 1 }}>
          {isBot ? (
            <BotAvatar botId={activeBot.id} size={36} />
          ) : (
            <UserAvatarBadge
              name={displayName}
              userId={
                mode === 'local'
                  ? undefined
                  : isSpectator
                    ? isRed
                      ? activeTournamentMatch?.redPlayerId
                      : activeTournamentMatch?.bluePlayerId
                    : isRemoteOpp
                      ? activeTournamentMatch?.opponentId
                      : playerId
              }
              avatarId={isRemoteOpp ? 0 : avatarId}
              avatarUrl={
                !isSpectator && !isRemoteOpp && mode !== 'local' ? avatarUrl : undefined
              }
              isGuest={mode === 'local' ? true : isGuest && !isRemoteOpp}
              size={36}
            />
          )}

          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => canInspect && onInspectPlayer(displayName)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  padding: 0,
                  color: 'inherit',
                  fontWeight: 800,
                  fontSize: '0.96rem',
                  cursor: canInspect ? 'pointer' : 'default',
                }}
              >
                {displayName}
              </button>
              {ratingBadge && (
                <span className="mono" style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                  ({ratingBadge})
                </span>
              )}
              {isRemoteOpp && isOnlineHumanMatch && (
                <span
                  className="mono"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    fontSize: '0.74rem',
                    fontWeight: 700,
                    color: isOpponentOnline ? '#4ade80' : '#fca5a5',
                  }}
                >
                  {isOpponentOnline ? <Wifi size={12} /> : <WifiOff size={12} />}
                  {isOpponentOnline ? 'Live' : opponentAwaySec > 0 ? `Away ${opponentAwaySec}s` : 'Connecting'}
                </span>
              )}
              {delta > 0 && (
                <span className="mono" style={{ fontSize: '0.78rem', fontWeight: 800, color: 'var(--emerald-bright)' }}>
                  +{delta}
                </span>
              )}
            </div>

            {captured.length > 0 && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '2px', marginTop: '3px', overflowX: 'auto' }}>
                {captured.map((ct, idx) => (
                  <MiniPieceToken
                    key={idx}
                    type={ct}
                    side={isRed ? 'blue' : 'red'}
                    pieceStyle={pieceStyle}
                    boardSkin={boardSkin}
                    size={17}
                  />
                ))}
              </div>
            )}
          </div>
        </div>

        {!untimed && (
          <div
            className="mono"
            style={{
              padding: '6px 13px',
              minWidth: '82px',
              textAlign: 'center',
              borderRadius: '10px',
              background: isTurn ? (lowClock ? 'rgba(225,29,72,0.22)' : 'var(--accent)') : 'var(--bg-elev)',
              border: isTurn ? '1px solid rgba(255,255,255,0.24)' : '1px solid var(--border)',
              fontSize: '1.16rem',
              fontWeight: 800,
              color: isTurn ? '#ffffff' : 'var(--text-muted)',
              flexShrink: 0,
            }}
          >
            {formatClock(clockMs)}
          </div>
        )}
      </div>
    );
  };

  const statusLine = isReviewingHistory
    ? `Viewing move ${historyViewIndex! + 1} of ${gameState.history.length}`
    : statusNotice
      ? statusNotice
      : isSpectator
        ? `Spectating Live Match · ${gameState.turn === 'red' ? skin.firstSide.label : skin.secondSide.label} to move`
        : gameState.moves.length === 0 && !gameState.result
          ? mode === 'online'
            ? humanSide === 'red'
              ? `Match ready · Open as ${skin.firstSide.label} (1st move).`
              : `Match ready · Waiting for ${activeTournamentMatch?.opponentName ?? skin.firstSide.label}…`
            : mode === 'bot' && humanSide === 'blue'
              ? `Match ready · ${activeBot.name} opens first…`
              : `Match ready · ${skin.firstSide.label} opens (clock starts on Move 1).`
          : isWaitingForRemote
            ? `Waiting for ${activeTournamentMatch?.opponentName ?? 'opponent'}…`
            : hintText ?? getStatusMessage(gameState, isBotTurn || isBotAnimating, activeBot.name);

  const canRespondDraw =
    Boolean(pendingDrawOffer) &&
    !isSpectator &&
    !gameState.result &&
    (mode === 'local' || (mode === 'online' && pendingDrawOffer?.from !== humanSide));

  const canRespondUndo =
    Boolean(pendingUndoRequest) &&
    !isSpectator &&
    !gameState.result &&
    (mode === 'local' || (mode === 'online' && pendingUndoRequest?.from !== humanSide));

  const agreementBanner = canRespondDraw ? (
    <div
      className="eos-glass"
      style={{
        borderRadius: '11px',
        padding: '9px 12px',
        borderColor: 'var(--gold)',
        background: 'var(--gold-soft)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '8px',
        flexWrap: 'wrap',
        fontSize: '0.82rem',
      }}
    >
      <span>
        <strong>
          {mode === 'local'
            ? `${pendingDrawOffer!.from === 'red' ? skin.firstSide.label : skin.secondSide.label} offers Draw`
            : `${activeTournamentMatch?.opponentName ?? 'Opponent'} offers a Draw`}
        </strong>
      </span>
      <div style={{ display: 'flex', gap: '6px' }}>
        <button
          onClick={() => handleRespondDraw(true)}
          style={{
            background: 'var(--accent)',
            color: '#fff',
            border: 'none',
            borderRadius: '8px',
            padding: '5px 11px',
            fontWeight: 700,
            fontSize: '0.76rem',
          }}
        >
          Accept
        </button>
        <button
          onClick={() => handleRespondDraw(false)}
          className="eos-pill-btn"
          style={{ padding: '5px 10px', fontSize: '0.76rem' }}
        >
          Decline
        </button>
      </div>
    </div>
  ) : canRespondUndo ? (
    <div
      className="eos-glass"
      style={{
        borderRadius: '11px',
        padding: '9px 12px',
        borderColor: 'var(--emerald-bright)',
        background: 'var(--emerald-soft)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '8px',
        flexWrap: 'wrap',
        fontSize: '0.82rem',
      }}
    >
      <span>
        <strong>
          {mode === 'local'
            ? `${pendingUndoRequest!.from === 'red' ? skin.firstSide.label : skin.secondSide.label} requests Undo`
            : `${activeTournamentMatch?.opponentName ?? 'Opponent'} requests Undo`}
        </strong>
      </span>
      <div style={{ display: 'flex', gap: '6px' }}>
        <button
          onClick={() => handleRespondUndo(true)}
          style={{
            background: 'var(--accent)',
            color: '#fff',
            border: 'none',
            borderRadius: '8px',
            padding: '5px 11px',
            fontWeight: 700,
            fontSize: '0.76rem',
          }}
        >
          Accept
        </button>
        <button
          onClick={() => handleRespondUndo(false)}
          className="eos-pill-btn"
          style={{ padding: '5px 10px', fontSize: '0.76rem' }}
        >
          Decline
        </button>
      </div>
    </div>
  ) : null;

  const focusedPiece = useMemo(() => {
    if (gameState.selectedPieceId) {
      const sel = displayedSnapshot.pieces.find((p) => p.id === gameState.selectedPieceId);
      if (sel) return sel;
    }
    if (inspectedPiece) {
      return displayedSnapshot.pieces.find((p) => p.id === inspectedPiece.id) ?? inspectedPiece;
    }
    return null;
  }, [gameState.selectedPieceId, inspectedPiece, displayedSnapshot.pieces]);

  const previewMeta = useMemo(() => {
    if (focusedPiece) {
      const def = PIECE_DEFS[focusedPiece.type];
      const spot = SPOT_BY_KEY.get(focusedPiece.spotKey);
      return {
        type: focusedPiece.type,
        side: focusedPiece.side,
        def,
        coord: spot?.coord ?? null,
      };
    }
    if (highlightType) {
      return {
        type: highlightType,
        side: gameState.turn,
        def: PIECE_DEFS[highlightType],
        coord: null,
      };
    }
    return null;
  }, [focusedPiece, highlightType, gameState.turn]);

  const handleDeselect = useCallback(() => {
    setFocusedSpotKey(null);
    setInspectedPiece(null);
    setHighlightType(null);
    if (boardInteractive && gameState.phase === 'IDLE') {
      setGameState((prev) => selectPiece(prev, null));
    }
  }, [boardInteractive, gameState.phase]);

  const winnerLabel =
    gameState.result?.winner === 'draw'
      ? 'Draw'
      : gameState.result?.winner === 'red'
        ? `${skin.firstSide.label} wins!`
        : `${skin.secondSide.label} wins!`;

  return (
    <div className={`eos-play-shell${theaterLandscape ? ' eos-theater-landscape' : ''}`}>
      {activeTournamentMatch && (
        <div
          className="eos-glass"
          style={{
            borderRadius: '12px',
            padding: '7px 12px',
            marginBottom: '8px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '8px',
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.82rem' }}>
            {isSpectator ? <Eye size={15} color="var(--emerald-bright)" /> : <Trophy size={15} color="var(--gold)" />}
            <span>
              <strong>{activeTournamentMatch.tournamentTitle}</strong>
              {!activeTournamentMatch.isDirectOnlineRoom && ` · Rd ${activeTournamentMatch.round}`}
              {isSpectator && ' · Spectator'}
            </span>
          </div>
          <div style={{ display: 'flex', gap: '6px' }}>
            {isOnlineHumanMatch && !isSpectator && !gameState.result && opponentAwaySec >= 90 && (
              <button
                onClick={handleClaimAbandonWin}
                style={{
                  background: '#e11d48',
                  color: '#fff',
                  border: 'none',
                  borderRadius: '8px',
                  padding: '5px 10px',
                  fontSize: '0.74rem',
                  fontWeight: 800,
                }}
              >
                Claim Win (90s Away)
              </button>
            )}
            <button
              onClick={onReturnToTournament}
              className="eos-pill-btn"
              style={{ padding: '5px 10px', fontSize: '0.75rem' }}
            >
              {activeTournamentMatch.isDirectOnlineRoom ? 'Lobby' : 'Bracket'}
            </button>
          </div>
        </div>
      )}

      <div className="eos-arena-grid">
        {/* Board Stage */}
        <div className="eos-board-stage">
          <div className="eos-portrait-hud">{renderHudBar(topSide)}</div>

          {/* Accurate Engine Evaluation Bar */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div style={{ flex: 1, height: '5px', borderRadius: '999px', overflow: 'hidden', background: skin.evalBlueBar, display: 'flex' }}>
              <div style={{ width: `${tacticalEval.redPct}%`, background: skin.evalRedBar, transition: 'width 260ms ease' }} />
            </div>
            <span className="mono" style={{ fontSize: '0.67rem', fontWeight: 800, color: 'var(--text-muted)', minWidth: '42px', textAlign: 'right' }}>
              {tacticalEval.label}
            </span>
          </div>

          <div className="eos-glass eos-board-frame">
            <div className="eos-board-scroll">
              <div style={boardZoomed ? { minWidth: '580px' } : { width: '100%' }}>
                <EosBoard
                  pieces={displayedSnapshot.pieces}
                  selectedPieceId={isReviewingHistory ? null : gameState.selectedPieceId}
                  lastMove={displayedSnapshot.lastMove}
                  attackKeys={activeOptions.attackKeys}
                  advanceKeys={activeOptions.advanceKeys}
                  capturableTargetIds={activeOptions.capturableTargetIds}
                  threatenedSupremoIds={threatenedSupremoIds}
                  captureEffects={captureEffects}
                  focusedSpotKey={boardInteractive ? focusedSpotKey : null}
                  hint={isReviewingHistory ? null : hint}
                  pieceStyle={pieceStyle}
                  boardSkin={boardSkin}
                  showLabels={showPieceLabels}
                  highlightType={highlightType}
                  flipped={flipped}
                  interactive={boardInteractive}
                  turnSide={gameState.turn}
                  onSelectPiece={handleSelectPiece}
                  onInspectPiece={setInspectedPiece}
                  onMoveToSpot={handleMoveToSpot}
                  onCaptureTarget={handleCaptureTarget}
                  onDeselect={handleDeselect}
                  blurred={Boolean(gameState.result) && !overlayDismissed}
                />
              </div>
            </div>

            {gameState.result &&
              gameState.result.winner !== 'draw' &&
              !isSpectator &&
              (mode === 'local' || gameState.result.winner === humanSide) && (
                <div
                  aria-hidden="true"
                  style={{ position: 'absolute', inset: 0, pointerEvents: 'none', overflow: 'hidden' }}
                >
                  {Array.from({ length: 18 }).map((_, i) => (
                    <span
                      key={i}
                      className="eos-confetti-piece"
                      style={{
                        position: 'absolute',
                        top: 0,
                        left: `${5 + ((i * 5.2) % 90)}%`,
                        width: i % 2 === 0 ? '8px' : '6px',
                        height: i % 2 === 0 ? '14px' : '10px',
                        borderRadius: '2px',
                        background: ['#38bdf8', '#fde047', '#f43f5e', '#4ade80'][i % 4],
                        animationDelay: `${(i % 6) * 90}ms`,
                      }}
                    />
                  ))}
                </div>
              )}

            {gameState.result && !overlayDismissed && (
              <div
                role="dialog"
                aria-modal="true"
                aria-label="Game result"
                style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', padding: '16px' }}
              >
                <div
                  className="eos-glass"
                  style={{
                    borderRadius: '18px',
                    padding: '22px',
                    maxWidth: '370px',
                    width: '100%',
                    textAlign: 'center',
                    border: '1.5px solid var(--gold)',
                    boxShadow: 'var(--shadow)',
                  }}
                >
                  <div className="mono" style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--gold)', marginBottom: '4px' }}>
                    {gameState.result.reason.toUpperCase()}
                  </div>
                  <h2 style={{ margin: '0 0 8px', fontSize: '1.4rem', fontWeight: 900 }}>
                    {winnerLabel}
                  </h2>
                  <p style={{ margin: '0 0 16px', color: 'var(--text-muted)', fontSize: '0.88rem' }}>
                    {gameState.result.detail}
                  </p>
                  <div style={{ display: 'flex', gap: '8px', justifyContent: 'center', flexWrap: 'wrap' }}>
                    {activeTournamentMatch ? (
                      <>
                        {activeTournamentMatch.isDirectOnlineRoom && !isSpectator && (
                          <button
                            onClick={handleOfferRematch}
                            className="eos-cta-primary"
                            style={{ borderRadius: '10px', padding: '10px 16px', fontWeight: 800, fontSize: '0.84rem' }}
                          >
                            {pendingRematch && pendingRematch.from !== humanSide
                              ? 'Accept Rematch'
                              : pendingRematch?.from === humanSide
                                ? 'Rematch Sent…'
                                : 'Rematch (Swap Sides)'}
                          </button>
                        )}
                        <button
                          onClick={onReturnToTournament}
                          className="eos-pill-btn"
                          style={{ padding: '10px 16px', fontWeight: 700, fontSize: '0.84rem' }}
                        >
                          {activeTournamentMatch.isDirectOnlineRoom ? 'Lobby' : 'Bracket'}
                        </button>
                      </>
                    ) : (
                      <button
                        onClick={() => startNewGame()}
                        className="eos-cta-primary"
                        style={{ borderRadius: '10px', padding: '10px 18px', fontWeight: 800 }}
                      >
                        Rematch
                      </button>
                    )}
                    <button
                      onClick={() =>
                        onOpenReview(
                          `${mode === 'online' ? activeTournamentMatch?.opponentName ?? 'Online' : activeBot.name} Match`,
                          [...gameState.history, cloneSnapshot(gameState)]
                        )
                      }
                      className="eos-pill-btn"
                      style={{ padding: '10px 14px', fontSize: '0.84rem', color: 'var(--emerald-bright)' }}
                    >
                      <Sparkles size={13} /> Review
                    </button>
                    <button
                      onClick={() => setOverlayDismissed(true)}
                      className="eos-pill-btn"
                      style={{ padding: '10px 14px', fontSize: '0.84rem' }}
                    >
                      Inspect
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="eos-portrait-hud">{renderHudBar(bottomSide)}</div>

          {/* Collapsible Piece Finder & Magnifier Drawer */}
          {spotlightOpen && (
            <div
              className="eos-glass eos-spotlight-bar"
              style={{
                borderRadius: '12px',
                padding: '8px 10px',
                display: 'flex',
                flexDirection: 'column',
                gap: '7px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexWrap: 'wrap' }}>
                  <span className="mono" style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--text-muted)', marginRight: '2px' }}>
                    FIND:
                  </span>
                  {PIECE_ORDER.map((code) => {
                    const active = highlightType === code;
                    return (
                      <button
                        key={code}
                        onClick={() => setHighlightType((cur) => (cur === code ? null : code))}
                        title={`Highlight all ${PIECE_DEFS[code].name}s`}
                        className="mono"
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          padding: '4px 7px',
                          borderRadius: '8px',
                          border: active ? '1.5px solid var(--emerald-bright)' : '1px solid var(--border)',
                          background: active ? 'var(--emerald-soft)' : 'var(--bg-elev)',
                          color: active ? 'var(--emerald-bright)' : 'var(--text)',
                          fontSize: '0.7rem',
                          fontWeight: 800,
                        }}
                      >
                        <MiniPieceToken
                          type={code}
                          side={gameState.turn}
                          pieceStyle={pieceStyle}
                          boardSkin={boardSkin}
                          size={15}
                        />
                        {code}
                      </button>
                    );
                  })}
                  {highlightType && (
                    <button
                      onClick={() => setHighlightType(null)}
                      className="eos-pill-btn mono"
                      style={{ padding: '4px 7px', fontSize: '0.68rem' }}
                    >
                      Clear
                    </button>
                  )}
                </div>

                {previewMeta && (
                  <div
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '9px',
                      padding: '3px 9px',
                      borderRadius: '10px',
                      background: 'var(--bg-elev)',
                      border: '1px solid var(--border-strong)',
                    }}
                  >
                    <PieceIcon
                      type={previewMeta.type}
                      side={previewMeta.side}
                      pieceStyle={pieceStyle}
                      boardSkin={boardSkin}
                      size={36}
                    />
                    <div style={{ lineHeight: 1.25 }}>
                      <div style={{ fontSize: '0.79rem', fontWeight: 800 }}>
                        {previewMeta.def.code} · {previewMeta.def.name}
                        {previewMeta.coord ? ` (${previewMeta.coord})` : ''}
                      </div>
                      <div className="mono" style={{ fontSize: '0.67rem', color: 'var(--text-muted)' }}>
                        {previewMeta.def.points} pts · Step {previewMeta.def.stepLabel} · Rng {previewMeta.def.captureRange}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {agreementBanner}

          {/* Clear 44px+ Phone Action Bar directly under the board */}
          <div className="eos-mobile-only-bar" style={{ gap: '8px' }}>
            <button
              onClick={handleEndTurnClick}
              disabled={!boardInteractive || !canEndTurn(gameState)}
              className={boardInteractive && canEndTurn(gameState) ? 'eos-cta-primary' : 'eos-pill-btn'}
              style={{
                flex: 1.4,
                minHeight: '44px',
                padding: '10px 12px',
                borderRadius: '12px',
                fontWeight: 800,
                fontSize: '0.88rem',
                opacity: boardInteractive && canEndTurn(gameState) ? 1 : 0.55,
              }}
            >
              End Turn
            </button>
            <button
              onClick={handleUndo}
              disabled={isSpectator || isBotAnimating || gameState.history.length === 0 || Boolean(gameState.result) || Boolean(pendingUndoRequest)}
              className="eos-pill-btn"
              style={{
                minHeight: '44px',
                padding: '9px 13px',
                fontSize: '0.84rem',
                opacity:
                  isSpectator || isBotAnimating || gameState.history.length === 0 || Boolean(gameState.result) || Boolean(pendingUndoRequest)
                    ? 0.45
                    : 1,
              }}
            >
              <Undo2 size={16} />
              <span>Undo</span>
            </button>
            <button
              onClick={handleToggleLandscape}
              className="eos-pill-btn"
              style={{
                minHeight: '44px',
                padding: '9px 13px',
                fontSize: '0.84rem',
                color: landscapeMode ? 'var(--emerald-bright)' : 'var(--accent-bright)',
                borderColor: landscapeMode ? 'var(--emerald-bright)' : 'rgba(59,130,246,0.4)',
              }}
            >
              <RotateCw size={15} />
              <span>Wide</span>
            </button>
            <button
              onClick={() => setMobileMoreOpen((v) => !v)}
              className="eos-pill-btn"
              aria-expanded={mobileMoreOpen}
              style={{
                minHeight: '44px',
                padding: '9px 12px',
                fontSize: '0.84rem',
                color: mobileMoreOpen ? 'var(--emerald-bright)' : undefined,
                borderColor: mobileMoreOpen ? 'var(--emerald-bright)' : undefined,
              }}
            >
              {mobileMoreOpen ? <ChevronDown size={16} /> : <MoreHorizontal size={16} />}
              <span>More</span>
            </button>
          </div>

          {/* Spacious Expandable Phone Tools Drawer */}
          {mobileMoreOpen && (
            <div
              className="eos-glass eos-fade-up"
              style={{
                borderRadius: '14px',
                padding: '10px',
                display: 'grid',
                gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                gap: '8px',
              }}
            >
              <button
                onClick={() => {
                  setFlipped((f) => !f);
                  setMobileMoreOpen(false);
                }}
                className="eos-pill-btn"
                style={{ minHeight: '42px', fontSize: '0.8rem', padding: '8px 6px' }}
              >
                <ArrowLeftRight size={15} /> Flip
              </button>
              <button
                onClick={() => {
                  setSpotlightOpen((v) => !v);
                  setMobileMoreOpen(false);
                }}
                className="eos-pill-btn"
                style={{
                  minHeight: '42px',
                  fontSize: '0.8rem',
                  padding: '8px 6px',
                  color: spotlightOpen || highlightType ? 'var(--emerald-bright)' : undefined,
                }}
              >
                <Search size={15} /> Find Piece
              </button>
              <button
                onClick={() => {
                  handleCoachHint();
                  setMobileMoreOpen(false);
                }}
                disabled={!boardInteractive || gameState.phase !== 'IDLE' || Boolean(activeTournamentMatch)}
                className="eos-pill-btn"
                style={{
                  minHeight: '42px',
                  fontSize: '0.8rem',
                  padding: '8px 6px',
                  opacity: !boardInteractive || gameState.phase !== 'IDLE' || Boolean(activeTournamentMatch) ? 0.45 : 1,
                }}
              >
                <Lightbulb size={15} color="var(--gold)" /> Hint
              </button>
              <button
                onClick={() => {
                  onOpenBoardSkins();
                  setMobileMoreOpen(false);
                }}
                className="eos-pill-btn"
                style={{ minHeight: '42px', fontSize: '0.8rem', padding: '8px 6px', color: 'var(--emerald-bright)' }}
              >
                <Palette size={15} /> Colors
              </button>
              <button
                onClick={handleDeclareDraw}
                disabled={isSpectator || !gameStarted || Boolean(gameState.result)}
                className="eos-pill-btn"
                style={{
                  minHeight: '42px',
                  fontSize: '0.8rem',
                  padding: '8px 6px',
                  color: pendingDrawOffer ? 'var(--gold)' : undefined,
                  opacity: isSpectator || !gameStarted || Boolean(gameState.result) ? 0.45 : 1,
                }}
              >
                <Handshake size={15} /> Draw
              </button>
              <button
                onClick={handleResign}
                disabled={isSpectator || !gameStarted || Boolean(gameState.result)}
                className="eos-pill-btn"
                style={{
                  minHeight: '42px',
                  fontSize: '0.8rem',
                  padding: '8px 6px',
                  color: confirmResign ? '#fca5a5' : undefined,
                  opacity: isSpectator || !gameStarted || Boolean(gameState.result) ? 0.45 : 1,
                }}
              >
                <Flag size={15} /> {confirmResign ? 'Confirm' : 'Resign'}
              </button>
              <button
                onClick={() => {
                  onToggleFocusMode();
                  setMobileMoreOpen(false);
                }}
                className="eos-pill-btn"
                style={{
                  gridColumn: 'span 3',
                  minHeight: '40px',
                  fontSize: '0.8rem',
                  color: focusMode ? 'var(--emerald-bright)' : undefined,
                }}
              >
                {focusMode ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
                <span>{focusMode ? 'Show Bottom Navigation Bar' : 'Focus Mode (Hide Navigation Bars)'}</span>
              </button>
            </div>
          )}
        </div>

        {/* Calm Minimal Sidebar Dock */}
        <aside
          className="eos-glass eos-play-dock"
          style={{
            borderRadius: '16px',
            padding: '14px',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px',
          }}
        >
          {/* Compact Dual HUD Bars shown in Phone Landscape Mode so Board gets 100% height */}
          <div className="eos-landscape-huds">
            {renderHudBar(topSide)}
            {renderHudBar(bottomSide)}
          </div>
          {/* Top Utility Icons */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', gap: '5px' }}>
              {!activeTournamentMatch && (
                <>
                  <button
                    onClick={onOpenOnlineLobby}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                      padding: '6px 10px',
                      borderRadius: '8px',
                      border: '1px solid var(--border-strong)',
                      background: 'var(--gold-soft)',
                      color: 'var(--emerald-bright)',
                      fontSize: '0.76rem',
                      fontWeight: 700,
                    }}
                  >
                    <Globe size={13} /> Online
                  </button>
                  <button
                    onClick={() => {
                      setMode('bot');
                      startNewGame('bot', sideChoice, noClockPref);
                    }}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                      padding: '6px 10px',
                      borderRadius: '8px',
                      border: mode === 'bot' ? '1px solid var(--gold)' : '1px solid var(--border)',
                      background: mode === 'bot' ? 'var(--gold-soft)' : 'var(--bg-elev)',
                      color: 'var(--text)',
                      fontSize: '0.76rem',
                      fontWeight: 700,
                    }}
                  >
                    <Bot size={13} /> AI
                  </button>
                  <button
                    onClick={() => {
                      setMode('local');
                      startNewGame('local', 'red', noClockPref);
                    }}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                      padding: '6px 10px',
                      borderRadius: '8px',
                      border: mode === 'local' ? '1px solid var(--gold)' : '1px solid var(--border)',
                      background: mode === 'local' ? 'var(--gold-soft)' : 'var(--bg-elev)',
                      color: 'var(--text)',
                      fontSize: '0.76rem',
                      fontWeight: 700,
                    }}
                  >
                    <Users size={13} /> 2P
                  </button>
                </>
              )}
            </div>

            <div style={{ display: 'flex', gap: '5px' }}>
              <button
                onClick={() => setSpotlightOpen((v) => !v)}
                title="Piece Finder & Magnifier"
                className="eos-pill-btn"
                style={{
                  width: '34px',
                  height: '34px',
                  padding: 0,
                  color: spotlightOpen || highlightType ? 'var(--emerald-bright)' : undefined,
                  borderColor: spotlightOpen || highlightType ? 'var(--emerald-bright)' : undefined,
                }}
              >
                <Search size={15} />
              </button>
              <button
                onClick={handleToggleLandscape}
                title={landscapeMode ? 'Exit Landscape View' : 'Mobile Landscape View (Bigger Board)'}
                className="eos-pill-btn"
                style={{
                  padding: '0 9px',
                  height: '34px',
                  fontSize: '0.76rem',
                  color: landscapeMode ? 'var(--emerald-bright)' : undefined,
                  borderColor: landscapeMode ? 'var(--emerald-bright)' : undefined,
                }}
              >
                <RotateCw size={14} />
                <span className="eos-landscape-only-pill">{landscapeMode ? 'Portrait' : 'Wide'}</span>
              </button>
              <button
                onClick={onToggleFocusMode}
                title="Toggle Focus Mode (Hide Nav)"
                className="eos-pill-btn"
                style={{
                  width: '34px',
                  height: '34px',
                  padding: 0,
                  color: focusMode ? 'var(--emerald-bright)' : undefined,
                  borderColor: focusMode ? 'var(--emerald-bright)' : undefined,
                }}
              >
                {focusMode ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
              </button>
              <button
                onClick={onOpenBoardSkins}
                title="Board Skins & Sound"
                className="eos-pill-btn"
                style={{ width: '34px', height: '34px', padding: 0, color: 'var(--emerald-bright)' }}
              >
                <Palette size={15} />
              </button>
              <button
                onClick={() => setFlipped((f) => !f)}
                title="Flip board (F)"
                className="eos-pill-btn"
                style={{ width: '34px', height: '34px', padding: 0 }}
              >
                <ArrowLeftRight size={15} />
              </button>
              <button
                onClick={() => setMuted((m) => !m)}
                title="Toggle sound"
                className="eos-pill-btn"
                style={{ width: '34px', height: '34px', padding: 0 }}
              >
                {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
              </button>
              {!activeTournamentMatch && (
                <button
                  onClick={() => startNewGame()}
                  title="Restart"
                  className="eos-pill-btn"
                  style={{ width: '34px', height: '34px', padding: 0 }}
                >
                  <RotateCcw size={15} />
                </button>
              )}
            </div>
          </div>

          {/* Status Bar with compact live piece pill */}
          <div
            aria-live="polite"
            style={{
              background: 'var(--bg-elev)',
              borderRadius: '12px',
              padding: '11px 14px',
              fontSize: '0.88rem',
              fontWeight: 600,
              lineHeight: 1.4,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '8px',
            }}
          >
            <div style={{ minWidth: 0 }}>
              <div>{statusLine}</div>
              {previewMeta && !spotlightOpen && (
                <div className="mono" style={{ fontSize: '0.76rem', color: 'var(--emerald-bright)', marginTop: '3px' }}>
                  {previewMeta.def.code} · {previewMeta.def.name} ({previewMeta.def.stepLabel} step, {previewMeta.def.captureRange} rng)
                </div>
              )}
            </div>
            {isReviewingHistory && (
              <button
                onClick={() => setHistoryViewIndex(null)}
                style={{
                  background: 'var(--accent)',
                  color: '#fff',
                  border: 'none',
                  borderRadius: '6px',
                  padding: '3px 8px',
                  fontSize: '0.72rem',
                  fontWeight: 700,
                  flexShrink: 0,
                }}
              >
                Live
              </button>
            )}
          </div>

          {/* Controls */}
          {!isSpectator && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {agreementBanner}

              <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: '8px' }}>
                <button
                  onClick={handleEndTurnClick}
                  disabled={!boardInteractive || !canEndTurn(gameState)}
                  className={boardInteractive && canEndTurn(gameState) ? 'eos-cta-primary' : 'eos-pill-btn'}
                  style={{
                    minHeight: '44px',
                    padding: '10px 14px',
                    borderRadius: '11px',
                    fontWeight: 800,
                    fontSize: '0.9rem',
                    opacity: boardInteractive && canEndTurn(gameState) ? 1 : 0.52,
                  }}
                >
                  End Turn
                </button>
                <button
                  onClick={handleCoachHint}
                  disabled={!boardInteractive || gameState.phase !== 'IDLE' || Boolean(activeTournamentMatch)}
                  className="eos-pill-btn"
                  style={{
                    minHeight: '44px',
                    padding: '10px 14px',
                    fontSize: '0.84rem',
                    opacity:
                      !boardInteractive || gameState.phase !== 'IDLE' || Boolean(activeTournamentMatch)
                        ? 0.45
                        : 1,
                  }}
                >
                  <Lightbulb size={15} color="var(--gold)" /> Hint
                </button>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '7px' }}>
                <button
                  onClick={handleUndo}
                  disabled={isBotAnimating || gameState.history.length === 0 || Boolean(gameState.result) || Boolean(pendingUndoRequest)}
                  className="eos-pill-btn"
                  style={{
                    minHeight: '40px',
                    padding: '8px 6px',
                    fontSize: '0.82rem',
                    color: pendingUndoRequest ? 'var(--emerald-bright)' : undefined,
                    opacity:
                      isBotAnimating || gameState.history.length === 0 || Boolean(gameState.result) || Boolean(pendingUndoRequest)
                        ? 0.45
                        : 1,
                  }}
                >
                  <Undo2 size={14} /> {pendingUndoRequest ? 'Pending' : 'Undo'}
                </button>
                <button
                  onClick={handleDeclareDraw}
                  disabled={!gameStarted || Boolean(gameState.result)}
                  className="eos-pill-btn"
                  style={{
                    minHeight: '40px',
                    padding: '8px 6px',
                    fontSize: '0.82rem',
                    color: pendingDrawOffer ? 'var(--gold)' : undefined,
                    opacity: !gameStarted || Boolean(gameState.result) ? 0.45 : 1,
                  }}
                >
                  <Handshake size={14} /> {pendingDrawOffer ? 'Offered' : 'Draw'}
                </button>
                <button
                  onClick={handleResign}
                  disabled={!gameStarted || Boolean(gameState.result)}
                  className="eos-pill-btn"
                  style={{
                    minHeight: '40px',
                    padding: '8px 6px',
                    fontSize: '0.82rem',
                    color: confirmResign ? '#fca5a5' : undefined,
                    opacity: !gameStarted || Boolean(gameState.result) ? 0.45 : 1,
                  }}
                >
                  <Flag size={14} /> {confirmResign ? 'Confirm' : 'Resign'}
                </button>
              </div>
            </div>
          )}

          {/* Dock Tabs */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '4px', padding: '4px', borderRadius: '11px', background: 'var(--bg-elev)' }}>
            {(
              [
                { id: 'moves', label: `Moves` },
                { id: 'chat', label: `Chat${chatMessages.length > 0 ? ` (${chatMessages.length})` : ''}` },
                { id: 'match', label: 'Setup' },
                { id: 'rules', label: 'Rules' },
              ] as const
            ).map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  style={{
                    minHeight: '36px',
                    padding: '7px 4px',
                    borderRadius: '8px',
                    border: 'none',
                    background: active ? 'var(--bg-card-hover)' : 'transparent',
                    color: active ? 'var(--text)' : 'var(--text-muted)',
                    fontWeight: active ? 800 : 600,
                    fontSize: '0.82rem',
                  }}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <PlayViewDock
            activeTab={activeTab}
            moves={gameState.moves}
            historyCount={gameState.history.length}
            historyViewIndex={historyViewIndex}
            isReviewingHistory={isReviewingHistory}
            onSetHistoryViewIndex={setHistoryViewIndex}
            chatMessages={chatMessages}
            playerId={playerId}
            spectatorMode={isSpectator}
            canChat={isOnlineHumanMatch}
            onSendChat={handleSendMatchChat}
            mode={mode}
            hasActiveMatch={Boolean(activeTournamentMatch)}
            selectedBotId={selectedBotId}
            onChangeBotId={onChangeBotId}
            kristelLevel={kristelLevel}
            onChangeKristelLevel={onChangeKristelLevel}
            sideChoice={sideChoice}
            onChangeSideChoice={setSideChoice}
            presetId={presetId}
            onChangePresetId={setPresetId}
            customMin={customMin}
            onChangeCustomMin={setCustomMin}
            customInc={customInc}
            onChangeCustomInc={setCustomInc}
            noClockPref={noClockPref}
            onChangeNoClockPref={setNoClockPref}
            onStartNewGame={() => startNewGame(mode, sideChoice, noClockPref)}
            pieceStyle={pieceStyle}
            onChangePieceStyle={onChangePieceStyle}
            showPieceLabels={showPieceLabels}
            onTogglePieceLabels={togglePieceLabels}
            boardZoomed={boardZoomed}
            onToggleZoom={() => setBoardZoomed((z) => !z)}
            boardSkin={boardSkin}
            onOpenBoardSkins={onOpenBoardSkins}
          />
        </aside>
      </div>
    </div>
  );
};
