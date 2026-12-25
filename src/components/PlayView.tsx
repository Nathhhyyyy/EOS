import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Bot,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Flag,
  Globe,
  Handshake,
  Lightbulb,
  Play,
  RotateCcw,
  Sliders,
  Tags,
  Trophy,
  Undo2,
  Users,
  Volume2,
  VolumeX,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { BOT_ROSTER, BotId, chooseBotPlan, getBotById } from '../engine/bots';
import {
  buildOccupancyMap,
  canEndTurn,
  captureTargetPiece,
  cloneSnapshot,
  createInitialGameState,
  DIAGONAL_DIRS,
  endCurrentTurn,
  GameState,
  getActivePieceOptions,
  getStatusMessage,
  isValidSpot,
  keyOf,
  moveSelectedPiece,
  MoveLogEntry,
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
import {
  chooseKristelPlan,
  KRISTEL_TIERS,
  KristelLevel,
} from '../engine/kristel';
import { LiveMatchAction, publishMatchState, subscribeToMatch } from '../lib/realtimeMatch';
import {
  playCaptureSound,
  playDangerSound,
  playEndSound,
  playMoveSound,
  playSelectSound,
} from '../utils/sound';
import { BotAvatar, UserAvatarBadge } from './BotAvatar';
import { CaptureEffect, EosBoard, HintHighlight } from './EosBoard';
import { PieceIcon, PieceStyle } from './PieceArt';
import { MiniPieceToken, RulesPanel } from './RulesPanel';
import { MatchRecord } from './StatsView';

export type OpponentMode = 'bot' | 'local' | 'online';
export type SideChoice = 'red' | 'blue' | 'random';

export interface ActiveTournamentMatch {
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
  isDirectOnlineRoom?: boolean;
  redPlayerId?: string;
  bluePlayerId?: string;
}

export interface TimeControlPreset {
  id: string;
  label: string;
  sublabel: string;
  minutes: number;
  increment: number;
}

export const TIME_PRESETS: TimeControlPreset[] = [
  { id: 'bullet', label: 'Bullet', sublabel: '1 min', minutes: 1, increment: 0 },
  { id: 'blitz', label: 'Blitz', sublabel: '3 | 2', minutes: 3, increment: 2 },
  { id: 'rapid', label: 'Rapid', sublabel: '10 min', minutes: 10, increment: 0 },
  { id: 'standard', label: 'Standard', sublabel: '15 | 10', minutes: 15, increment: 10 },
  { id: 'classical', label: 'Classical', sublabel: '30 min', minutes: 30, increment: 0 },
  { id: 'custom', label: 'Custom', sublabel: '5 | 3', minutes: 5, increment: 3 },
];

interface PlayViewProps {
  playerId: string;
  playerName: string;
  playerRating: number;
  isGuest: boolean;
  avatarId: number;
  selectedBotId: BotId;
  onChangeBotId: (botId: BotId) => void;
  kristelLevel: KristelLevel;
  onChangeKristelLevel: (level: KristelLevel) => void;
  pieceStyle: PieceStyle;
  onChangePieceStyle: (style: PieceStyle) => void;
  initialMode: OpponentMode;
  quickLaunchConfig?: { presetId: string; untimed: boolean; seq: number } | null;
  activeTournamentMatch: ActiveTournamentMatch | null;
  onOpenOnlineLobby: () => void;
  onReturnToTournament: () => void;
  onRecordResult: (
    record: Omit<MatchRecord, 'id' | 'dateIso'>,
    opponentRating: number,
    tournamentMeta?: { tournamentId: string; pairingId: string; winnerSide: 'red' | 'blue' | 'draw' }
  ) => void;
}

function formatClock(ms: number): string {
  const clamped = Math.max(0, Math.ceil(ms / 1000));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function groupMovesByTurn(moves: readonly MoveLogEntry[]) {
  const chrono = [...moves].reverse();
  const rows: { num: number; red: MoveLogEntry[]; blue: MoveLogEntry[] }[] = [];
  const byNum = new Map<number, { num: number; red: MoveLogEntry[]; blue: MoveLogEntry[] }>();

  for (const m of chrono) {
    let row = byNum.get(m.moveNumber);
    if (!row) {
      row = { num: m.moveNumber, red: [], blue: [] };
      byNum.set(m.moveNumber, row);
      rows.push(row);
    }
    if (m.side === 'red') row.red.push(m);
    else row.blue.push(m);
  }
  return rows.reverse();
}

function formatShortMove(m: MoveLogEntry): string {
  const abbr = PIECE_DEFS[m.pieceType].code;
  if (m.kind === 'capture') {
    return `${abbr} ×${m.capturedCoord ?? ''}`;
  }
  return `${abbr} ${m.fromCoord}→${m.toCoord}${m.kind === 'advance' ? '~' : ''}`;
}

export const PlayView: React.FC<PlayViewProps> = ({
  playerId,
  playerName,
  playerRating,
  isGuest,
  avatarId,
  selectedBotId,
  onChangeBotId,
  kristelLevel,
  onChangeKristelLevel,
  pieceStyle,
  onChangePieceStyle,
  initialMode,
  quickLaunchConfig = null,
  activeTournamentMatch,
  onOpenOnlineLobby,
  onReturnToTournament,
  onRecordResult,
}) => {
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
    activeTournamentMatch ? activeTournamentMatch.humanSide === 'blue' : false
  );
  const [muted, setMuted] = useState<boolean>(false);
  const [untimed, setUntimed] = useState<boolean>(false);
  const [gameStarted, setGameStarted] = useState<boolean>(true);
  const [boardZoomed, setBoardZoomed] = useState<boolean>(false);
  const [showPieceLabels, setShowPieceLabels] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('eos_piece_labels');
      return saved === null ? true : saved === '1';
    } catch {
      return true;
    }
  });
  const [highlightType, setHighlightType] = useState<PieceType | null>(null);
  const [inspectedPiece, setInspectedPiece] = useState<Piece | null>(null);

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
  const [clocksMs, setClocksMs] = useState<{ red: number; blue: number }>({
    red: (activeTournamentMatch?.minutes ?? 10) * 60 * 1000,
    blue: (activeTournamentMatch?.minutes ?? 10) * 60 * 1000,
  });
  const [activeTab, setActiveTab] = useState<'moves' | 'match' | 'rules'>('moves');
  const [pendingDrawOffer, setPendingDrawOffer] = useState<{ from: Side } | null>(null);
  const [pendingUndoRequest, setPendingUndoRequest] = useState<{ from: Side } | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [confirmResign, setConfirmResign] = useState<boolean>(false);
  const [overlayDismissed, setOverlayDismissed] = useState<boolean>(false);
  const [isBotAnimating, setIsBotAnimating] = useState<boolean>(false);
  const [captureEffects, setCaptureEffects] = useState<CaptureEffect[]>([]);
  const [focusedSpotKey, setFocusedSpotKey] = useState<number | null>(null);
  const prevThreatenedRef = useRef<string>('');
  const noticeTimerRef = useRef<number | null>(null);

  const showNotice = useCallback((msg: string) => {
    setStatusNotice(msg);
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current);
    }
    noticeTimerRef.current = window.setTimeout(() => {
      setStatusNotice(null);
      noticeTimerRef.current = null;
    }, 4000);
  }, []);

  const triggerCaptureFx = useCallback(
    (spotKey: number, points: number, side: Side) => {
      const id = `fx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setCaptureEffects((prev) => [...prev, { id, spotKey, points, side }]);
      window.setTimeout(() => {
        setCaptureEffects((prev) => prev.filter((item) => item.id !== id));
      }, 900);
    },
    []
  );

  const sessionRef = useRef<number>(1);
  const recordedSessionRef = useRef<number>(0);
  const botTimersRef = useRef<number[]>([]);
  const actionTimersRef = useRef<number[]>([]);
  const lastTurnRef = useRef<Side>('red');
  const clientIdRef = useRef<string>(`${playerId}-${Math.random().toString(36).slice(2, 8)}`);
  const gameStateRef = useRef<GameState>(gameState);
  gameStateRef.current = gameState;
  const clocksRef = useRef(clocksMs);
  clocksRef.current = clocksMs;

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

  const clearBotTimers = useCallback(() => {
    for (const id of botTimersRef.current) {
      window.clearTimeout(id);
    }
    botTimersRef.current = [];
    for (const id of actionTimersRef.current) {
      window.clearTimeout(id);
    }
    actionTimersRef.current = [];
    setIsBotAnimating(false);
  }, []);

  const clearHint = useCallback(() => {
    setHint(null);
    setHintText(null);
  }, []);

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
        (nextMode === 'bot' || nextMode === 'online') && resolvedSide === 'blue'
      );
      setGameState(createInitialGameState());
      setHistoryViewIndex(null);
      lastTurnRef.current = 'red';
      setPendingDrawOffer(null);
      setPendingUndoRequest(null);
      setStatusNotice(null);
      setConfirmResign(false);
      setOverlayDismissed(false);

      const mins = customMinutes ?? activeTimeSpec.minutes;
      const baseMs = mins * 60 * 1000;
      const nextClocks = { red: baseMs, blue: baseMs };
      setClocksMs(nextClocks);
      clocksRef.current = nextClocks;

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
      activeTimeSpec.minutes,
      clearBotTimers,
      clearHint,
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
      startNewGame(
        initialMode,
        initialMode === 'local' ? 'red' : sideChoice,
        noClockPref
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTournamentMatch?.matchId, quickLaunchConfig?.seq, initialMode]);

  useEffect(() => clearBotTimers, [clearBotTimers]);

  const broadcastState = useCallback(
    (
      nextState: GameState,
      nextClocks = clocksRef.current,
      action: LiveMatchAction = { type: 'sync' }
    ) => {
      if (!isOnlineHumanMatch || !activeTournamentMatch) return;
      publishMatchState(
        {
          matchId: activeTournamentMatch.matchId,
          snapshot: cloneSnapshot(nextState),
          clocksMs: nextClocks,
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

  // Real-time 1v1 human online sync
  useEffect(() => {
    if (!isOnlineHumanMatch || !activeTournamentMatch) return;
    return subscribeToMatch(
      activeTournamentMatch.matchId,
      clientIdRef.current,
      (payload) => {
        setGameStarted(true);

        if (payload.action?.type === 'draw_offer') {
          setPendingDrawOffer({ from: payload.action.from });
          showNotice(`${activeTournamentMatch.opponentName} offered a Draw.`);
          return;
        }
        if (payload.action?.type === 'draw_response') {
          setPendingDrawOffer(null);
          if (payload.action.accepted) {
            setClocksMs(payload.clocksMs);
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
            lastTurnRef.current = payload.snapshot.turn;
            setClocksMs(payload.clocksMs);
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

        setClocksMs(payload.clocksMs);
        lastTurnRef.current = payload.snapshot.turn;
        setGameState((prev) => {
          const isNewRemoteAction =
            payload.snapshot.moves.length > prev.moves.length;
          if (isNewRemoteAction) {
            setPendingDrawOffer(null);
            setPendingUndoRequest(null);
          }
          const shouldPushHistory =
            prev.phase === 'IDLE' && isNewRemoteAction;
          return {
            ...payload.snapshot,
            history: shouldPushHistory
              ? [...prev.history, cloneSnapshot(prev)]
              : prev.history,
          };
        });
      }
    );
  }, [isOnlineHumanMatch, activeTournamentMatch, showNotice, clearHint]);

  useEffect(() => {
    if (!gameState.result) return;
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
    gameState.result,
    gameState.moves.length,
    mode,
    humanSide,
    muted,
    onRecordResult,
    activeBot,
    kristelLevel,
    activeTournamentMatch,
  ]);

  useEffect(() => {
    const prevTurn = lastTurnRef.current;
    if (prevTurn !== gameState.turn) {
      if (
        mode !== 'online' &&
        gameStarted &&
        !untimed &&
        !gameState.result &&
        activeTimeSpec.increment > 0 &&
        gameState.moves.length > 0
      ) {
        const incMs = activeTimeSpec.increment * 1000;
        setClocksMs((prev) => ({
          ...prev,
          [prevTurn]: prev[prevTurn] + incMs,
        }));
      }
      lastTurnRef.current = gameState.turn;
    }
  }, [mode, gameState.turn, gameState.moves.length, gameStarted, untimed, gameState.result, activeTimeSpec.increment]);

  useEffect(() => {
    // Clocks hold at full starting time until Move 1 is played
    if (!gameStarted || untimed || gameState.result || gameState.moves.length === 0) return;
    let lastTick = performance.now();

    const interval = window.setInterval(() => {
      const now = performance.now();
      const delta = now - lastTick;
      lastTick = now;

      setClocksMs((prev) => {
        const activeSide = gameState.turn;
        const remaining = prev[activeSide] - delta;
        if (remaining <= 0) {
          const winner = opponentOf(activeSide);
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
                detail: `${activeSide === 'red' ? 'Red' : 'Blue'} ran out of time.`,
              },
            };
            if (mode === 'online') {
              broadcastState(timedOut, { ...prev, [activeSide]: 0 });
            }
            return timedOut;
          });
          return { ...prev, [activeSide]: 0 };
        }
        return { ...prev, [activeSide]: remaining };
      });
    }, 100);

    return () => window.clearInterval(interval);
  }, [gameStarted, untimed, gameState.result, gameState.turn, gameState.moves.length, mode, broadcastState]);

  const botSide: Side | null = mode === 'bot' ? opponentOf(humanSide) : null;
  const isBotTurn =
    mode === 'bot' &&
    botSide !== null &&
    gameState.turn === botSide &&
    !gameState.result &&
    gameStarted;
  const isWaitingForRemote =
    mode === 'online' && gameState.turn !== humanSide && !gameState.result && gameStarted;

  useEffect(() => {
    if (!isBotTurn || !botSide || isBotAnimating) return;

    const currentSession = sessionRef.current;
    setIsBotAnimating(true);
    clearHint();

    const thinkTimer = window.setTimeout(() => {
      if (sessionRef.current !== currentSession) return;

      const plan = chooseBotPlan(
        gameState.pieces,
        botSide,
        activeBot.id,
        activeBot.id === 'kristel' ? kristelLevel : undefined
      );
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
    }, 240);

    botTimersRef.current.push(thinkTimer);
  }, [isBotTurn, botSide, isBotAnimating, gameState.pieces, activeBot, kristelLevel, muted, clearHint]);

  const isReviewingHistory =
    historyViewIndex !== null && historyViewIndex < gameState.history.length;
  const displayedSnapshot = isReviewingHistory
    ? gameState.history[historyViewIndex]
    : gameState;

  const activeOptions = useMemo(() => {
    if (isReviewingHistory) {
      return {
        activePiece: null,
        attackKeys: new Set<number>(),
        advanceKeys: new Set<number>(),
        capturableTargetIds: new Set<string>(),
      };
    }
    return getActivePieceOptions(gameState);
  }, [gameState, isReviewingHistory]);

  const boardInteractive =
    gameStarted &&
    !gameState.result &&
    !isBotTurn &&
    !isBotAnimating &&
    !isWaitingForRemote &&
    !isReviewingHistory;
  const moveRows = useMemo(() => groupMovesByTurn(gameState.moves), [gameState.moves]);

  const materialEval = useMemo(() => {
    let redMat = 0;
    let blueMat = 0;
    for (const p of displayedSnapshot.pieces) {
      if (p.type === 'SU') continue;
      if (p.side === 'red') redMat += PIECE_DEFS[p.type].points;
      else blueMat += PIECE_DEFS[p.type].points;
    }
    const diff = redMat - blueMat;
    return Math.max(12, Math.min(88, 50 + diff * 2.5));
  }, [displayedSnapshot.pieces]);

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
      !isReviewingHistory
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
        let nextClocks = clocksRef.current;
        if (
          prev.turn !== next.turn &&
          !untimed &&
          !next.result &&
          activeTimeSpec.increment > 0
        ) {
          const incMs = activeTimeSpec.increment * 1000;
          nextClocks = {
            ...nextClocks,
            [prev.turn]: nextClocks[prev.turn] + incMs,
          };
          setClocksMs(nextClocks);
          clocksRef.current = nextClocks;
        }
        lastTurnRef.current = next.turn;
        broadcastState(next, nextClocks, { type: 'sync' });
      }
    },
    [mode, untimed, activeTimeSpec.increment, broadcastState]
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
      lastTurnRef.current = rewound.turn;
      setGameState(rewound);
      return rewound;
    },
    [clearBotTimers, clearHint, computeUndoSteps]
  );

  const handleUndo = useCallback(() => {
    const gs = gameStateRef.current;
    if (isBotAnimating || gs.history.length === 0 || gs.result || pendingUndoRequest) return;

    if (mode === 'bot') {
      setPendingUndoRequest({ from: humanSide });
      showNotice(`Asking ${activeBot.name} to accept Undo…`);
      const tid = window.setTimeout(() => {
        const rewound = applyUndoRewind(humanSide);
        if (rewound) {
          showNotice(`${activeBot.name} agreed to Undo.`);
        }
      }, 260);
      actionTimersRef.current.push(tid);
      return;
    }

    if (mode === 'local') {
      const requester: Side = gs.phase !== 'IDLE' ? gs.turn : opponentOf(gs.turn);
      setPendingUndoRequest({ from: requester });
      return;
    }

    // mode === 'online'
    setPendingUndoRequest({ from: humanSide });
    broadcastState(gs, clocksRef.current, { type: 'undo_request', from: humanSide });
    showNotice(`Undo request sent to ${activeTournamentMatch?.opponentName ?? 'opponent'}.`);
  }, [
    isBotAnimating,
    pendingUndoRequest,
    mode,
    humanSide,
    activeBot.name,
    activeTournamentMatch?.opponentName,
    applyUndoRewind,
    broadcastState,
    showNotice,
  ]);

  const handleRespondUndo = useCallback(
    (accepted: boolean) => {
      const req = pendingUndoRequest;
      setPendingUndoRequest(null);
      if (!req) return;

      if (!accepted) {
        if (mode === 'online') {
          broadcastState(gameStateRef.current, clocksRef.current, {
            type: 'undo_response',
            from: humanSide,
            accepted: false,
          });
        }
        showNotice('Undo request declined.');
        return;
      }

      const rewound = applyUndoRewind(req.from);
      if (rewound && mode === 'online') {
        broadcastState(rewound, clocksRef.current, {
          type: 'undo_response',
          from: humanSide,
          accepted: true,
          history: rewound.history,
        });
      }
      showNotice('Undo agreed.');
    },
    [pendingUndoRequest, mode, humanSide, applyUndoRewind, broadcastState, showNotice]
  );

  const handleCoachHint = useCallback(() => {
    if (!boardInteractive || gameState.phase !== 'IDLE' || activeTournamentMatch) return;
    if (hint) {
      clearHint();
      return;
    }
    const plan = chooseKristelPlan(gameState.pieces, gameState.turn, 4);
    if (!plan) return;
    const piece = gameState.pieces.find((p) => p.id === plan.pieceId);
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

    if (destSpot) {
      setHintText(`Hint: ${def.name} ${fromSpot.coord}→${destSpot.coord}`);
    } else {
      setHintText(`Hint: Capture with ${def.name} (${fromSpot.coord})`);
    }
  }, [boardInteractive, gameState, activeTournamentMatch, hint, clearHint]);

  const handleDeclareDraw = () => {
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

    // mode === 'online'
    setPendingDrawOffer({ from: humanSide });
    broadcastState(gs, clocksRef.current, { type: 'draw_offer', from: humanSide });
    showNotice(`Draw offer sent to ${activeTournamentMatch?.opponentName ?? 'opponent'}.`);
  };

  const handleRespondDraw = useCallback(
    (accepted: boolean) => {
      setPendingDrawOffer(null);
      if (!accepted) {
        if (mode === 'online') {
          broadcastState(gameStateRef.current, clocksRef.current, {
            type: 'draw_response',
            from: humanSide,
            accepted: false,
          });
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
        broadcastState(next, clocksRef.current, {
          type: 'draw_response',
          from: humanSide,
          accepted: true,
        });
      }
    },
    [mode, humanSide, broadcastState, showNotice, clearBotTimers, clearHint]
  );

  const handleResign = () => {
    if (gameState.result || !gameStarted) return;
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
        detail: `${losingSide === 'red' ? 'Red' : 'Blue'} resigned.`,
      },
    };
    setGameState(next);
    if (mode === 'online') {
      broadcastState(next, clocksRef.current, { type: 'sync' });
    }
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

        // Find nearest valid parity spot in the chosen direction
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
    const isRemoteOpp = mode === 'online' && side !== humanSide;
    const isTurn = !gameState.result && gameStarted && gameState.turn === side && !isReviewingHistory;
    const captured = isRed ? displayedSnapshot.capturedByRed : displayedSnapshot.capturedByBlue;
    const myScore = isRed ? displayedSnapshot.scores.red : displayedSnapshot.scores.blue;
    const oppScore = isRed ? displayedSnapshot.scores.blue : displayedSnapshot.scores.red;
    const delta = myScore - oppScore;
    const clockMs = clocksMs[side];
    const lowClock = !untimed && clockMs < 20000;

    const displayName = isBot
      ? activeBot.name
      : isRemoteOpp
        ? activeTournamentMatch?.opponentName ?? 'Opponent'
        : mode === 'local'
          ? isRed
            ? 'Player 1'
            : 'Player 2'
          : playerName;

    const ratingBadge = isBot
      ? `${activeBot.rating}`
      : isRemoteOpp
        ? `${activeTournamentMatch?.opponentRating ?? 1200}`
        : mode === 'local'
          ? ''
          : isGuest
            ? 'Guest'
            : `${playerRating}`;

    return (
      <div
        className="eos-glass eos-hud-bar"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '10px',
          padding: '8px 12px',
          borderRadius: '12px',
          border: isTurn ? '1.5px solid var(--gold)' : '1px solid var(--border)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '9px', minWidth: 0, flex: 1 }}>
          {isBot ? (
            <BotAvatar botId={activeBot.id} size={32} />
          ) : (
            <UserAvatarBadge
              name={displayName}
              avatarId={isRemoteOpp ? 2 : avatarId}
              isGuest={mode === 'local' ? true : isGuest && !isRemoteOpp}
              size={32}
            />
          )}

          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
              <span style={{ fontWeight: 700, fontSize: '0.9rem' }}>{displayName}</span>
              {ratingBadge && (
                <span className="mono" style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                  ({ratingBadge})
                </span>
              )}
              {delta > 0 && (
                <span className="mono" style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--emerald-bright)' }}>
                  +{delta}
                </span>
              )}
            </div>

            {captured.length > 0 && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '2px', marginTop: '2px', flexWrap: 'wrap' }}>
                {captured.map((ct, idx) => (
                  <MiniPieceToken
                    key={idx}
                    type={ct}
                    side={isRed ? 'blue' : 'red'}
                    pieceStyle={pieceStyle}
                    size={16}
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
              padding: '5px 11px',
              borderRadius: '8px',
              background: 'var(--bg-elev)',
              border: isTurn ? '1px solid var(--gold)' : '1px solid var(--border)',
              fontSize: '1.02rem',
              fontWeight: 800,
              color: isTurn ? (lowClock ? '#fca5a5' : 'var(--text)') : 'var(--text-muted)',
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
      : gameState.moves.length === 0 && !gameState.result
        ? mode === 'online'
          ? humanSide === 'red'
            ? 'Match ready · Make your opening move (Red).'
            : `Match ready · Waiting for ${activeTournamentMatch?.opponentName ?? 'Red'} to open…`
          : mode === 'bot' && humanSide === 'blue'
            ? `Match ready · ${activeBot.name} opens as Red…`
            : 'Match ready · Red makes the opening move (clock starts on Move 1).'
        : isWaitingForRemote
          ? `Waiting for ${activeTournamentMatch?.opponentName ?? 'opponent'}…`
          : hintText ?? getStatusMessage(gameState, isBotTurn || isBotAnimating, activeBot.name);

  const canRespondDraw =
    Boolean(pendingDrawOffer) &&
    !gameState.result &&
    (mode === 'local' || (mode === 'online' && pendingDrawOffer?.from !== humanSide));

  const canRespondUndo =
    Boolean(pendingUndoRequest) &&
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
            ? `${pendingDrawOffer!.from === 'red' ? 'Red' : 'Blue'} offers Draw`
            : `${activeTournamentMatch?.opponentName ?? 'Opponent'} offers a Draw`}
        </strong>
        {mode === 'local' && ` · ${opponentOf(pendingDrawOffer!.from) === 'red' ? 'Red' : 'Blue'} to agree`}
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
            ? `${pendingUndoRequest!.from === 'red' ? 'Red' : 'Blue'} requests Undo`
            : `${activeTournamentMatch?.opponentName ?? 'Opponent'} requests Undo`}
        </strong>
        {mode === 'local' && ` · ${opponentOf(pendingUndoRequest!.from) === 'red' ? 'Red' : 'Blue'} to agree`}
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

  return (
    <div className="eos-play-shell">
      {activeTournamentMatch && (
        <div
          className="eos-glass"
          style={{
            borderRadius: '12px',
            padding: '8px 14px',
            marginBottom: '10px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '10px',
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.84rem' }}>
            <Trophy size={15} color="var(--gold)" />
            <span>
              <strong>{activeTournamentMatch.tournamentTitle}</strong> · Rd {activeTournamentMatch.round}
            </span>
          </div>
          <button
            onClick={onReturnToTournament}
            className="eos-pill-btn"
            style={{ padding: '5px 10px', fontSize: '0.75rem' }}
          >
            {activeTournamentMatch.isDirectOnlineRoom ? 'Lobby' : 'Bracket'}
          </button>
        </div>
      )}

      <div className="eos-arena-grid">
        {/* Board Stage */}
        <div className="eos-board-stage">
          {renderHudBar(topSide)}

          <div style={{ height: '4px', borderRadius: '999px', overflow: 'hidden', background: '#2c4fa8', display: 'flex' }}>
            <div style={{ width: `${materialEval}%`, background: '#c8323b', transition: 'width 260ms ease' }} />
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
                  showLabels={showPieceLabels}
                  highlightType={highlightType}
                  flipped={flipped}
                  interactive={boardInteractive}
                  turnSide={gameState.turn}
                  onSelectPiece={handleSelectPiece}
                  onInspectPiece={setInspectedPiece}
                  onMoveToSpot={handleMoveToSpot}
                  onCaptureTarget={handleCaptureTarget}
                  onDeselect={() => {
                    setFocusedSpotKey(null);
                    setInspectedPiece(null);
                    setHighlightType(null);
                    if (boardInteractive && gameState.phase === 'IDLE') {
                      setGameState((prev) => selectPiece(prev, null));
                    }
                  }}
                  blurred={Boolean(gameState.result) && !overlayDismissed}
                />
              </div>
            </div>

            {/* Subtle Victory Confetti on Human Win */}
            {gameState.result &&
              gameState.result.winner !== 'draw' &&
              (mode === 'local' || gameState.result.winner === humanSide) && (
                <div
                  aria-hidden="true"
                  style={{
                    position: 'absolute',
                    inset: 0,
                    pointerEvents: 'none',
                    overflow: 'hidden',
                  }}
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
                    padding: '24px',
                    maxWidth: '360px',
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
                    {gameState.result.winner === 'draw'
                      ? 'Draw'
                      : gameState.result.winner === 'red'
                        ? 'Red wins!'
                        : 'Blue wins!'}
                  </h2>
                  <p style={{ margin: '0 0 18px', color: 'var(--text-muted)', fontSize: '0.88rem' }}>
                    {gameState.result.detail}
                  </p>
                  <div style={{ display: 'flex', gap: '8px', justifyContent: 'center', flexWrap: 'wrap' }}>
                    {activeTournamentMatch ? (
                      <button
                        onClick={onReturnToTournament}
                        style={{
                          background: 'var(--accent)',
                          color: '#fff',
                          border: 'none',
                          borderRadius: '10px',
                          padding: '10px 18px',
                          fontWeight: 800,
                        }}
                      >
                        {activeTournamentMatch.isDirectOnlineRoom ? 'Back to Lobby' : 'Back to Bracket'}
                      </button>
                    ) : (
                      <button
                        onClick={() => startNewGame()}
                        style={{
                          background: 'var(--accent)',
                          color: '#fff',
                          border: 'none',
                          borderRadius: '10px',
                          padding: '10px 18px',
                          fontWeight: 800,
                        }}
                      >
                        Rematch
                      </button>
                    )}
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

          {renderHudBar(bottomSide)}

          {/* Piece Spotlight & Magnified Inspector Bar */}
          <div
            className="eos-glass"
            style={{
              borderRadius: '12px',
              padding: '7px 10px',
              display: 'flex',
              flexDirection: 'column',
              gap: '7px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexWrap: 'wrap' }}>
                <span className="mono" style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--text-muted)', marginRight: '2px' }}>
                  SPOTLIGHT:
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
                      <MiniPieceToken type={code} side={gameState.turn} pieceStyle={pieceStyle} size={15} />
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
                    All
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
                    size={38}
                  />
                  <div style={{ lineHeight: 1.25 }}>
                    <div style={{ fontSize: '0.8rem', fontWeight: 800 }}>
                      {previewMeta.def.code} · {previewMeta.def.name}
                      {previewMeta.coord ? ` (${previewMeta.coord})` : ''}
                    </div>
                    <div className="mono" style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                      {previewMeta.def.points} pts · Step {previewMeta.def.stepLabel} · Range {previewMeta.def.captureRange}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {agreementBanner}

          {/* Instant Phone Action Strip right under the board */}
          <div className="eos-mobile-only-bar">
            <button
              onClick={togglePieceLabels}
              className="eos-pill-btn"
              style={{
                padding: '7px 9px',
                fontSize: '0.74rem',
                color: showPieceLabels ? 'var(--emerald-bright)' : undefined,
                borderColor: showPieceLabels ? 'var(--emerald-bright)' : undefined,
              }}
            >
              <Tags size={13} /> Labels
            </button>
            <button
              onClick={() => setBoardZoomed((z) => !z)}
              className="eos-pill-btn"
              style={{
                padding: '7px 10px',
                fontSize: '0.74rem',
                color: boardZoomed ? 'var(--emerald-bright)' : undefined,
                borderColor: boardZoomed ? 'var(--emerald-bright)' : undefined,
              }}
            >
              {boardZoomed ? <ZoomOut size={14} /> : <ZoomIn size={14} />}
              {boardZoomed ? 'Fit' : 'Zoom'}
            </button>
            <button
              onClick={handleEndTurnClick}
              disabled={!boardInteractive || !canEndTurn(gameState)}
              style={{
                flex: 1,
                padding: '7px 10px',
                borderRadius: '10px',
                border: 'none',
                background:
                  boardInteractive && canEndTurn(gameState) ? 'var(--accent)' : 'var(--bg-elev)',
                color:
                  boardInteractive && canEndTurn(gameState) ? '#fff' : 'var(--text-muted)',
                fontWeight: 700,
                fontSize: '0.75rem',
                opacity: boardInteractive && canEndTurn(gameState) ? 1 : 0.5,
              }}
            >
              End Turn
            </button>
            <button
              onClick={handleUndo}
              disabled={isBotAnimating || gameState.history.length === 0 || Boolean(gameState.result) || Boolean(pendingUndoRequest)}
              className="eos-pill-btn"
              style={{
                padding: '7px 9px',
                fontSize: '0.74rem',
                opacity:
                  isBotAnimating || gameState.history.length === 0 || Boolean(gameState.result) || Boolean(pendingUndoRequest)
                    ? 0.45
                    : 1,
              }}
            >
              <Undo2 size={13} /> {pendingUndoRequest ? 'Sent' : 'Undo'}
            </button>
            <button
              onClick={handleDeclareDraw}
              disabled={!gameStarted || Boolean(gameState.result)}
              className="eos-pill-btn"
              style={{
                padding: '7px 9px',
                fontSize: '0.74rem',
                color: pendingDrawOffer ? 'var(--gold)' : undefined,
                opacity: !gameStarted || Boolean(gameState.result) ? 0.45 : 1,
              }}
            >
              <Handshake size={13} /> {pendingDrawOffer ? 'Offered' : 'Draw'}
            </button>
            <button
              onClick={handleResign}
              disabled={!gameStarted || Boolean(gameState.result)}
              className="eos-pill-btn"
              style={{
                padding: '7px 9px',
                fontSize: '0.74rem',
                color: confirmResign ? '#fca5a5' : undefined,
                opacity: !gameStarted || Boolean(gameState.result) ? 0.45 : 1,
              }}
            >
              <Flag size={13} /> {confirmResign ? 'Sure?' : 'Resign'}
            </button>
            <button
              onClick={() => setFlipped((f) => !f)}
              title="Flip board"
              className="eos-pill-btn"
              style={{ padding: '7px 9px', fontSize: '0.74rem' }}
            >
              <ArrowLeftRight size={13} />
            </button>
          </div>
        </div>

        {/* Calm Minimal Sidebar Dock */}
        <aside
          className="eos-glass"
          style={{
            borderRadius: '16px',
            padding: '14px',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px',
          }}
        >
          {/* Top Utility Icons */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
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

            <div style={{ display: 'flex', gap: '4px' }}>
              <button
                onClick={togglePieceLabels}
                title="Show or hide piece rank codes (SU, CH, VR...)"
                className="eos-pill-btn"
                style={{
                  padding: '0 8px',
                  height: '30px',
                  fontSize: '0.7rem',
                  color: showPieceLabels ? 'var(--emerald-bright)' : undefined,
                  borderColor: showPieceLabels ? 'var(--emerald-bright)' : undefined,
                }}
              >
                <Tags size={12} /> Labels
              </button>
              <button
                onClick={() => onChangePieceStyle(pieceStyle === 'figurine' ? 'disc' : 'figurine')}
                className="eos-pill-btn"
                style={{ padding: '0 8px', height: '30px', fontSize: '0.7rem' }}
              >
                {pieceStyle === 'figurine' ? 'Sculpted' : 'Disc'}
              </button>
              <button
                onClick={() => setFlipped((f) => !f)}
                title="Flip board (F)"
                className="eos-pill-btn"
                style={{ width: '30px', height: '30px', padding: 0 }}
              >
                <ArrowLeftRight size={13} />
              </button>
              <button
                onClick={() => setMuted((m) => !m)}
                title="Toggle sound"
                className="eos-pill-btn"
                style={{ width: '30px', height: '30px', padding: 0 }}
              >
                {muted ? <VolumeX size={13} /> : <Volume2 size={13} />}
              </button>
              {!activeTournamentMatch && (
                <button
                  onClick={() => startNewGame()}
                  title="Restart"
                  className="eos-pill-btn"
                  style={{ width: '30px', height: '30px', padding: 0 }}
                >
                  <RotateCcw size={13} />
                </button>
              )}
            </div>
          </div>

          {/* Crisp Single Status Bar with Screen Reader Announcement */}
          <div
            aria-live="polite"
            style={{
              background: 'var(--bg-elev)',
              borderRadius: '10px',
              padding: '10px 12px',
              fontSize: '0.84rem',
              fontWeight: 600,
              lineHeight: 1.4,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '8px',
            }}
          >
            <span>{statusLine}</span>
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
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            {agreementBanner}

            <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: '6px' }}>
              <button
                onClick={handleEndTurnClick}
                disabled={!boardInteractive || !canEndTurn(gameState)}
                style={{
                  padding: '9px 12px',
                  borderRadius: '10px',
                  border: 'none',
                  background:
                    boardInteractive && canEndTurn(gameState) ? 'var(--accent)' : 'var(--bg-elev)',
                  color:
                    boardInteractive && canEndTurn(gameState) ? '#fff' : 'var(--text-muted)',
                  fontWeight: 700,
                  fontSize: '0.85rem',
                  opacity: boardInteractive && canEndTurn(gameState) ? 1 : 0.5,
                }}
              >
                End Turn
              </button>
              <button
                onClick={handleCoachHint}
                disabled={!boardInteractive || gameState.phase !== 'IDLE' || Boolean(activeTournamentMatch)}
                className="eos-pill-btn"
                style={{
                  padding: '9px 12px',
                  fontSize: '0.8rem',
                  opacity:
                    !boardInteractive || gameState.phase !== 'IDLE' || Boolean(activeTournamentMatch)
                      ? 0.45
                      : 1,
                }}
              >
                <Lightbulb size={14} color="var(--gold)" /> Hint
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '6px' }}>
              <button
                onClick={handleUndo}
                disabled={isBotAnimating || gameState.history.length === 0 || Boolean(gameState.result) || Boolean(pendingUndoRequest)}
                className="eos-pill-btn"
                style={{
                  padding: '8px 6px',
                  fontSize: '0.78rem',
                  color: pendingUndoRequest ? 'var(--emerald-bright)' : undefined,
                  opacity:
                    isBotAnimating || gameState.history.length === 0 || Boolean(gameState.result) || Boolean(pendingUndoRequest)
                      ? 0.45
                      : 1,
                }}
              >
                <Undo2 size={13} /> {pendingUndoRequest ? 'Pending' : 'Undo'}
              </button>
              <button
                onClick={handleDeclareDraw}
                disabled={!gameStarted || Boolean(gameState.result)}
                className="eos-pill-btn"
                style={{
                  padding: '8px 6px',
                  fontSize: '0.76rem',
                  color: pendingDrawOffer ? 'var(--gold)' : undefined,
                  opacity: !gameStarted || Boolean(gameState.result) ? 0.45 : 1,
                }}
              >
                <Handshake size={13} /> {pendingDrawOffer ? 'Offered' : 'Draw'}
              </button>
              <button
                onClick={handleResign}
                disabled={!gameStarted || Boolean(gameState.result)}
                className="eos-pill-btn"
                style={{
                  padding: '8px 6px',
                  fontSize: '0.78rem',
                  color: confirmResign ? '#fca5a5' : undefined,
                  opacity: !gameStarted || Boolean(gameState.result) ? 0.45 : 1,
                }}
              >
                <Flag size={13} /> {confirmResign ? 'Confirm' : 'Resign'}
              </button>
            </div>
          </div>

          {/* Tabs */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '4px', padding: '4px', borderRadius: '10px', background: 'var(--bg-elev)' }}>
            {(
              [
                { id: 'moves', label: `Moves (${gameState.moves.length})` },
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
                    padding: '6px',
                    borderRadius: '8px',
                    border: 'none',
                    background: active ? 'var(--bg-card-hover)' : 'transparent',
                    color: active ? 'var(--text)' : 'var(--text-muted)',
                    fontWeight: active ? 700 : 500,
                    fontSize: '0.79rem',
                  }}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div style={{ maxHeight: '340px', overflowY: 'auto' }}>
            {activeTab === 'moves' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {gameState.history.length > 0 && (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '5px' }}>
                    <button onClick={() => setHistoryViewIndex(0)} disabled={historyViewIndex === 0} className="eos-pill-btn" style={{ padding: '5px', opacity: historyViewIndex === 0 ? 0.4 : 1 }}>
                      <ChevronsLeft size={14} />
                    </button>
                    <button
                      onClick={() => setHistoryViewIndex((idx) => (idx === null ? gameState.history.length - 1 : Math.max(0, idx - 1)))}
                      disabled={historyViewIndex === 0}
                      className="eos-pill-btn"
                      style={{ padding: '5px', opacity: historyViewIndex === 0 ? 0.4 : 1 }}
                    >
                      <ChevronLeft size={14} />
                    </button>
                    <button
                      onClick={() => setHistoryViewIndex((idx) => (idx === null || idx >= gameState.history.length - 1 ? null : idx + 1))}
                      disabled={!isReviewingHistory}
                      className="eos-pill-btn"
                      style={{ padding: '5px', opacity: !isReviewingHistory ? 0.4 : 1 }}
                    >
                      <ChevronRight size={14} />
                    </button>
                    <button onClick={() => setHistoryViewIndex(null)} disabled={!isReviewingHistory} className="eos-pill-btn" style={{ padding: '5px', opacity: !isReviewingHistory ? 0.4 : 1 }}>
                      <ChevronsRight size={14} />
                    </button>
                  </div>
                )}

                {moveRows.length === 0 ? (
                  <p style={{ margin: '18px 0', color: 'var(--text-muted)', fontSize: '0.84rem', textAlign: 'center' }}>
                    Red moves first.
                  </p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    {moveRows.map((row) => (
                      <div
                        key={row.num}
                        className="mono"
                        style={{
                          display: 'grid',
                          gridTemplateColumns: '28px 1fr 1fr',
                          gap: '6px',
                          padding: '6px 8px',
                          borderRadius: '8px',
                          background: 'var(--bg-elev)',
                          fontSize: '0.74rem',
                        }}
                      >
                        <span style={{ color: 'var(--text-muted)' }}>{row.num}.</span>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                          {row.red.map((m) => (
                            <span key={m.id} style={{ color: m.kind === 'capture' ? '#fca5a5' : 'var(--text)' }}>
                              {formatShortMove(m)}
                            </span>
                          ))}
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                          {row.blue.map((m) => (
                            <span key={m.id} style={{ color: m.kind === 'capture' ? '#93c5fd' : 'var(--text)' }}>
                              {formatShortMove(m)}
                            </span>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'match' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {mode === 'bot' && !activeTournamentMatch && (
                  <>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '5px' }}>
                      {BOT_ROSTER.map((b) => (
                        <button
                          key={b.id}
                          onClick={() => onChangeBotId(b.id)}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '6px',
                            padding: '6px 8px',
                            borderRadius: '8px',
                            border: selectedBotId === b.id ? '1px solid var(--gold)' : '1px solid var(--border)',
                            background: selectedBotId === b.id ? 'var(--gold-soft)' : 'var(--bg-elev)',
                            color: 'var(--text)',
                            fontSize: '0.76rem',
                          }}
                        >
                          <BotAvatar botId={b.id} size={22} />
                          <span>{b.name}</span>
                        </button>
                      ))}
                    </div>

                    {selectedBotId === 'kristel' && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                        {KRISTEL_TIERS.map((t) => (
                          <button
                            key={t.level}
                            onClick={() => onChangeKristelLevel(t.level)}
                            style={{
                              padding: '5px 8px',
                              borderRadius: '7px',
                              border: kristelLevel === t.level ? '1px solid var(--gold)' : '1px solid var(--border)',
                              background: kristelLevel === t.level ? 'var(--gold-soft)' : 'var(--bg-elev)',
                              color: 'var(--text)',
                              fontSize: '0.73rem',
                            }}
                          >
                            {t.label}
                          </button>
                        ))}
                      </div>
                    )}

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '5px' }}>
                      {(['red', 'blue', 'random'] as SideChoice[]).map((s) => (
                        <button
                          key={s}
                          onClick={() => setSideChoice(s)}
                          style={{
                            padding: '6px',
                            borderRadius: '8px',
                            border: sideChoice === s ? '1px solid var(--gold)' : '1px solid var(--border)',
                            background: sideChoice === s ? 'var(--gold-soft)' : 'var(--bg-elev)',
                            color: 'var(--text)',
                            fontSize: '0.76rem',
                            textTransform: 'capitalize',
                          }}
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  </>
                )}

                {!activeTournamentMatch && (
                  <>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '5px' }}>
                      {TIME_PRESETS.map((p) => (
                        <button
                          key={p.id}
                          onClick={() => setPresetId(p.id)}
                          style={{
                            padding: '7px 8px',
                            borderRadius: '8px',
                            border: presetId === p.id ? '1px solid var(--gold)' : '1px solid var(--border)',
                            background: presetId === p.id ? 'var(--gold-soft)' : 'var(--bg-elev)',
                            color: 'var(--text)',
                            fontSize: '0.76rem',
                            textAlign: 'left',
                          }}
                        >
                          <strong>{p.label}</strong>{' '}
                          <span className="mono" style={{ color: 'var(--text-muted)' }}>
                            {p.id === 'custom' ? `${customMin}|${customInc}` : p.sublabel}
                          </span>
                        </button>
                      ))}
                    </div>

                    {presetId === 'custom' && (
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <input
                          type="number"
                          min={1}
                          max={180}
                          value={customMin}
                          onChange={(e) => setCustomMin(Number(e.target.value) || 1)}
                          style={{ width: '100%', padding: '6px', borderRadius: '7px', border: '1px solid var(--border)', background: 'var(--bg-elev)', color: 'var(--text)' }}
                        />
                        <input
                          type="number"
                          min={0}
                          max={60}
                          value={customInc}
                          onChange={(e) => setCustomInc(Number(e.target.value) || 0)}
                          style={{ width: '100%', padding: '6px', borderRadius: '7px', border: '1px solid var(--border)', background: 'var(--bg-elev)', color: 'var(--text)' }}
                        />
                      </div>
                    )}

                    <label style={{ display: 'flex', alignItems: 'center', gap: '7px', fontSize: '0.8rem', cursor: 'pointer' }}>
                      <input type="checkbox" checked={noClockPref} onChange={(e) => setNoClockPref(e.target.checked)} />
                      Untimed game
                    </label>

                    <button
                      onClick={() => startNewGame(mode, sideChoice, noClockPref)}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '6px',
                        padding: '10px',
                        borderRadius: '10px',
                        border: 'none',
                        background: 'var(--accent)',
                        color: '#fff',
                        fontWeight: 700,
                        fontSize: '0.85rem',
                      }}
                    >
                      <Sliders size={14} /> <Play size={13} fill="currentColor" /> Start New Match
                    </button>
                  </>
                )}
              </div>
            )}

            {activeTab === 'rules' && <RulesPanel pieceStyle={pieceStyle} />}
          </div>
        </aside>
      </div>
    </div>
  );
};
