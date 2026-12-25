import { useCallback, useEffect, useRef, useState } from 'react';
import { GameState, Side } from '../engine/eos';

interface UseMatchClockOptions {
  active: boolean;
  untimed: boolean;
  hasStartedMoves: boolean;
  hasResult: boolean;
  activeTurn: Side;
  mode: 'bot' | 'local' | 'online';
  incrementSec: number;
  initialMinutes: number;
  onFlagged: (flaggedSide: Side, finalClocks: { red: number; blue: number }) => void;
}

export function useMatchClock({
  active,
  untimed,
  hasStartedMoves,
  hasResult,
  activeTurn,
  mode,
  incrementSec,
  initialMinutes,
  onFlagged,
}: UseMatchClockOptions) {
  const initMs = initialMinutes * 60 * 1000;
  const [clocksMs, setClocksMs] = useState<{ red: number; blue: number }>({
    red: initMs,
    blue: initMs,
  });

  // Timestamp-anchored reference so phones sleeping / tab-switching never drift
  const anchorRef = useRef<{
    turnStartedAt: number | null;
    clocksAtTurnStart: { red: number; blue: number };
  }>({
    turnStartedAt: null,
    clocksAtTurnStart: { red: initMs, blue: initMs },
  });

  const clocksRef = useRef(clocksMs);
  clocksRef.current = clocksMs;
  const lastTurnRef = useRef<Side>('red');
  const onFlaggedRef = useRef(onFlagged);
  onFlaggedRef.current = onFlagged;

  const resetClocks = useCallback((minutes: number) => {
    const baseMs = minutes * 60 * 1000;
    const next = { red: baseMs, blue: baseMs };
    setClocksMs(next);
    clocksRef.current = next;
    lastTurnRef.current = 'red';
    anchorRef.current = { turnStartedAt: null, clocksAtTurnStart: next };
  }, []);

  const syncFromRemote = useCallback(
    (payload: {
      clocksMs: { red: number; blue: number };
      clocksAtTurnStart?: { red: number; blue: number };
      turnStartedAt?: number | null;
      turn: Side;
      movesCount: number;
    }) => {
      lastTurnRef.current = payload.turn;
      const baseClocks = payload.clocksAtTurnStart ?? payload.clocksMs;
      const ts = payload.turnStartedAt ?? null;
      anchorRef.current = {
        turnStartedAt: payload.movesCount > 0 ? ts : null,
        clocksAtTurnStart: baseClocks,
      };
      if (payload.movesCount > 0 && ts !== null && !untimed) {
        const elapsed = Math.max(0, Date.now() - ts);
        const liveRemaining = Math.max(0, baseClocks[payload.turn] - elapsed);
        const computed = { ...baseClocks, [payload.turn]: liveRemaining };
        setClocksMs(computed);
        clocksRef.current = computed;
      } else {
        setClocksMs(payload.clocksMs);
        clocksRef.current = payload.clocksMs;
      }
    },
    [untimed]
  );

  const computeTurnTransition = useCallback(
    (prev: GameState, next: GameState) => {
      const now = Date.now();
      let baseClocks = clocksRef.current;

      // Apply current live elapsed onto active side before turn swap
      if (
        anchorRef.current.turnStartedAt !== null &&
        prev.moves.length > 0 &&
        !untimed
      ) {
        const elapsed = Math.max(0, now - anchorRef.current.turnStartedAt);
        baseClocks = {
          ...anchorRef.current.clocksAtTurnStart,
          [prev.turn]: Math.max(0, anchorRef.current.clocksAtTurnStart[prev.turn] - elapsed),
        };
      }

      if (prev.turn !== next.turn && !untimed && !next.result && incrementSec > 0) {
        baseClocks = {
          ...baseClocks,
          [prev.turn]: baseClocks[prev.turn] + incrementSec * 1000,
        };
      }

      const nextTurnStartedAt =
        next.moves.length > 0 && !next.result && !untimed ? now : null;

      anchorRef.current = {
        turnStartedAt: nextTurnStartedAt,
        clocksAtTurnStart: baseClocks,
      };
      setClocksMs(baseClocks);
      clocksRef.current = baseClocks;
      lastTurnRef.current = next.turn;

      return {
        clocksMs: baseClocks,
        clocksAtTurnStart: baseClocks,
        turnStartedAt: nextTurnStartedAt,
      };
    },
    [untimed, incrementSec]
  );

  // Local/bot increment on turn swap & initial anchor on Move 1
  useEffect(() => {
    if (!active || untimed || hasResult) return;

    if (hasStartedMoves && anchorRef.current.turnStartedAt === null) {
      anchorRef.current = {
        turnStartedAt: Date.now(),
        clocksAtTurnStart: clocksRef.current,
      };
    }

    if (mode !== 'online' && lastTurnRef.current !== activeTurn) {
      const prevTurn = lastTurnRef.current;
      let next = clocksRef.current;
      if (hasStartedMoves && incrementSec > 0) {
        next = { ...next, [prevTurn]: next[prevTurn] + incrementSec * 1000 };
      }
      anchorRef.current = {
        turnStartedAt: hasStartedMoves ? Date.now() : null,
        clocksAtTurnStart: next,
      };
      setClocksMs(next);
      clocksRef.current = next;
      lastTurnRef.current = activeTurn;
    }
  }, [active, untimed, hasResult, hasStartedMoves, activeTurn, mode, incrementSec]);

  // Wall-clock elapsed ticker (stays accurate across mobile backgrounding!)
  useEffect(() => {
    if (!active || untimed || hasResult || !hasStartedMoves) return;

    if (anchorRef.current.turnStartedAt === null) {
      anchorRef.current = {
        turnStartedAt: Date.now(),
        clocksAtTurnStart: clocksRef.current,
      };
    }

    const tick = () => {
      const anchor = anchorRef.current;
      if (anchor.turnStartedAt === null) return;
      const elapsed = Math.max(0, Date.now() - anchor.turnStartedAt);
      const remaining = anchor.clocksAtTurnStart[activeTurn] - elapsed;

      if (remaining <= 0) {
        const finalClocks = { ...anchor.clocksAtTurnStart, [activeTurn]: 0 };
        setClocksMs(finalClocks);
        clocksRef.current = finalClocks;
        onFlaggedRef.current(activeTurn, finalClocks);
        return;
      }

      const next = { ...anchor.clocksAtTurnStart, [activeTurn]: remaining };
      setClocksMs(next);
      clocksRef.current = next;
    };

    const interval = window.setInterval(tick, 120);
    window.addEventListener('focus', tick);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', tick);
    };
  }, [active, untimed, hasResult, hasStartedMoves, activeTurn]);

  return {
    clocksMs,
    clocksRef,
    anchorRef,
    resetClocks,
    syncFromRemote,
    computeTurnTransition,
  };
}
