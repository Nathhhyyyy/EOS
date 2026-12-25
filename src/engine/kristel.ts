import {
  buildOccupancyMap,
  canCaptureFirst,
  captureTargetPiece,
  DIAGONAL_DIRS,
  endCurrentTurn,
  evaluateBoardEndCondition,
  GameState,
  getReachableMoves,
  getTargetsInRange,
  isValidSpot,
  keyOf,
  moveSelectedPiece,
  opponentOf,
  Piece,
  PIECE_DEFS,
  PieceType,
  selectPiece,
  Side,
  SPOT_BY_KEY,
} from './eos';

export type KristelLevel = 1 | 2 | 3 | 4 | 5;

export interface KristelTierInfo {
  level: KristelLevel;
  rank: PieceType;
  label: string;
  eloEstimate: string;
  description: string;
}

export const KRISTEL_TIERS: KristelTierInfo[] = [
  {
    level: 1,
    rank: 'MI',
    label: 'Minister',
    eloEstimate: '~750',
    description: 'Relaxed and forgiving. Great for learning diagonal ranges and bends.',
  },
  {
    level: 2,
    rank: 'DE',
    label: 'Deacon',
    eloEstimate: '~1000',
    description: 'Spots immediate captures and advances aggressively toward the center.',
  },
  {
    level: 3,
    rank: 'AR',
    label: 'Archer',
    eloEstimate: '~1250',
    description: 'Balanced tactical play. Calculates replies and guards against forks.',
  },
  {
    level: 4,
    rank: 'VR',
    label: 'Viceroy',
    eloEstimate: '~1450',
    description: 'Sharp tactician. Sets up capture-first traps and hunts exposed pieces.',
  },
  {
    level: 5,
    rank: 'SU',
    label: 'Supremo',
    eloEstimate: '1700+',
    description: 'Maximum strength. Deep lookahead, strict Supremo safety, and Solitude pressure.',
  },
];

export interface BotTurnPlan {
  pieceId: string;
  preCaptureIds: string[];
  moveToKey: number | null;
  moveKind: 'attack' | 'advance' | null;
  postCaptureIds: string[];
}

const PIECE_VALUE: Record<PieceType, number> = {
  SU: 700,
  CH: 650,
  VR: 520,
  AR: 430,
  DE: 330,
  MI: 240,
  ST: 110,
};

interface SimOutcome {
  pieces: Piece[];
  capturedValue: number;
  winsImmediately: boolean;
}

/**
 * Simulates executing a complete atomic BotTurnPlan on a piece array.
 */
function simulatePlan(pieces: readonly Piece[], plan: BotTurnPlan): SimOutcome {
  let next = pieces.map((p) => ({ ...p }));
  let capturedValue = 0;

  for (const capId of plan.preCaptureIds) {
    const idx = next.findIndex((p) => p.id === capId);
    if (idx !== -1) {
      capturedValue += PIECE_VALUE[next[idx].type];
      next.splice(idx, 1);
      if (evaluateBoardEndCondition(next)) {
        return { pieces: next, capturedValue, winsImmediately: true };
      }
    }
  }

  if (plan.moveToKey !== null) {
    const mover = next.find((p) => p.id === plan.pieceId);
    if (mover) {
      mover.spotKey = plan.moveToKey;
      mover.hasMoved = true;
    }
  }

  for (const capId of plan.postCaptureIds) {
    const idx = next.findIndex((p) => p.id === capId);
    if (idx !== -1) {
      capturedValue += PIECE_VALUE[next[idx].type];
      next.splice(idx, 1);
      if (evaluateBoardEndCondition(next)) {
        return { pieces: next, capturedValue, winsImmediately: true };
      }
    }
  }

  return { pieces: next, capturedValue, winsImmediately: false };
}

/**
 * Generates all legal atomic turn plans for `side`.
 * Orders promising captures and advances first to improve alpha-beta pruning.
 */
export function generateTurnPlans(pieces: readonly Piece[], side: Side): BotTurnPlan[] {
  const plans: { plan: BotTurnPlan; orderScore: number }[] = [];
  const occ = buildOccupancyMap(pieces);
  const myPieces = pieces.filter((p) => p.side === side);

  for (const piece of myPieces) {
    const initialTargets = getTargetsInRange(occ, piece).filter((t) =>
      canCaptureFirst(pieces, piece, t)
    );

    // 1) If we have targets in range at start of turn, generate capture-first plans
    if (initialTargets.length > 0) {
      // Check if a single capture immediately wins (SU or Solitude)
      const winningTarget = initialTargets.find((t) => {
        const after = pieces.filter((p) => p.id !== t.id);
        return evaluateBoardEndCondition(after) !== null;
      });
      if (winningTarget) {
        return [
          {
            pieceId: piece.id,
            preCaptureIds: [winningTarget.id],
            moveToKey: null,
            moveKind: null,
            postCaptureIds: [],
          },
        ];
      }

      // Take all legal pre-captures, then make a compulsory attack move, then take all post-captures
      const preIds = initialTargets.map((t) => t.id);
      const afterPrePieces = pieces.filter((p) => !preIds.includes(p.id));
      const occAfterPre = buildOccupancyMap(afterPrePieces);
      const reachableAfterPre = getReachableMoves(occAfterPre, piece);
      const preGain = initialTargets.reduce((s, t) => s + PIECE_VALUE[t.type], 0);

      for (const destKey of reachableAfterPre.attackKeys) {
        const movedPiece: Piece = { ...piece, spotKey: destKey, hasMoved: true };
        const afterMovePieces = afterPrePieces.map((p) =>
          p.id === piece.id ? movedPiece : p
        );
        const occAfterMove = buildOccupancyMap(afterMovePieces);
        const postTargets = getTargetsInRange(occAfterMove, movedPiece);
        const postGain = postTargets.reduce((s, t) => s + PIECE_VALUE[t.type], 0);

        plans.push({
          plan: {
            pieceId: piece.id,
            preCaptureIds: preIds,
            moveToKey: destKey,
            moveKind: 'attack',
            postCaptureIds: postTargets.map((t) => t.id),
          },
          orderScore: 5000 + preGain + postGain,
        });
      }
    }

    // 2) Normal attack moves (without pre-capture)
    const reachable = getReachableMoves(occ, piece);
    for (const destKey of reachable.attackKeys) {
      const movedPiece: Piece = { ...piece, spotKey: destKey, hasMoved: true };
      const afterMovePieces = pieces.map((p) => (p.id === piece.id ? movedPiece : p));
      const occAfterMove = buildOccupancyMap(afterMovePieces);
      const postTargets = getTargetsInRange(occAfterMove, movedPiece);
      const postGain = postTargets.reduce((s, t) => s + PIECE_VALUE[t.type], 0);

      // Immediate win check
      if (
        postTargets.some((t) => t.type === 'SU') ||
        (postTargets.length > 0 &&
          evaluateBoardEndCondition(
            afterMovePieces.filter((p) => !postTargets.some((t) => t.id === p.id))
          ) !== null)
      ) {
        return [
          {
            pieceId: piece.id,
            preCaptureIds: [],
            moveToKey: destKey,
            moveKind: 'attack',
            postCaptureIds: postTargets.map((t) => t.id),
          },
        ];
      }

      const destSpot = SPOT_BY_KEY.get(destKey)!;
      const centerBonus = 16 - (Math.abs(destSpot.col - 8) + Math.abs(destSpot.row - 7));

      plans.push({
        plan: {
          pieceId: piece.id,
          preCaptureIds: [],
          moveToKey: destKey,
          moveKind: 'attack',
          postCaptureIds: postTargets.map((t) => t.id),
        },
        orderScore: postGain > 0 ? 3000 + postGain : 100 + centerBonus,
      });
    }

    // 3) Advance moves
    for (const destKey of reachable.advanceKeys) {
      const destSpot = SPOT_BY_KEY.get(destKey)!;
      const forwardRow = side === 'red' ? destSpot.row : 14 - destSpot.row;
      const centerBonus = 16 - (Math.abs(destSpot.col - 8) + Math.abs(destSpot.row - 7));
      plans.push({
        plan: {
          pieceId: piece.id,
          preCaptureIds: [],
          moveToKey: destKey,
          moveKind: 'advance',
          postCaptureIds: [],
        },
        orderScore: 50 + centerBonus + forwardRow * 2,
      });
    }
  }

  plans.sort((a, b) => b.orderScore - a.orderScore);
  return plans.map((x) => x.plan);
}

/**
 * Counts how many enemy pieces currently have `targetPiece` in immediate capture range.
 */
function isDirectlyThreatened(
  occ: Map<number, Piece>,
  targetPiece: Piece,
  enemySide: Side
): boolean {
  const spot = SPOT_BY_KEY.get(targetPiece.spotKey);
  if (!spot) return false;

  // Check if any enemy at straight diagonal distance 1..3 has captureRange == d and clear LOS
  for (const [dc, dr] of DIAGONAL_DIRS) {
    for (let d = 1; d <= 3; d++) {
      const c = spot.col + dc * d;
      const r = spot.row + dr * d;
      if (!isValidSpot(c, r)) break;
      const p = occ.get(keyOf(c, r));
      if (!p) continue;
      if (p.side === enemySide && PIECE_DEFS[p.type].captureRange === d) {
        return true;
      }
      // Line of sight is blocked beyond the first piece encountered
      break;
    }
  }
  return false;
}

/**
 * Static board evaluation from `aiSide`'s perspective.
 * `sideToMove` indicates whose turn it currently is at this node.
 */
function evaluatePosition(
  pieces: readonly Piece[],
  aiSide: Side,
  sideToMove: Side,
  depthRemaining: number
): number {
  const end = evaluateBoardEndCondition(pieces);
  if (end) {
    if (end.winner === aiSide) return 100000 + depthRemaining * 100;
    if (end.winner !== 'draw') return -100000 - depthRemaining * 100;
    return 0;
  }

  const occ = buildOccupancyMap(pieces);
  let score = 0;

  let aiCount = 0;
  let oppCount = 0;
  let aiSuSpot: { col: number; row: number } | null = null;
  let oppSuSpot: { col: number; row: number } | null = null;

  for (const p of pieces) {
    const sign = p.side === aiSide ? 1 : -1;
    if (p.side === aiSide) aiCount++;
    else oppCount++;

    const val = PIECE_VALUE[p.type];
    score += sign * val;

    const spot = SPOT_BY_KEY.get(p.spotKey)!;
    if (p.type === 'SU') {
      if (p.side === aiSide) aiSuSpot = spot;
      else oppSuSpot = spot;
    }

    // Center & advancement positional value (do not push Supremo blindly to center)
    const centerDist = Math.abs(spot.col - 8) + Math.abs(spot.row - 7);
    if (p.type !== 'SU') {
      score += sign * Math.max(0, 14 - centerDist) * 2.2;
      const advanceProgress = p.side === 'red' ? spot.row - 1 : 13 - spot.row;
      score += sign * advanceProgress * (p.type === 'ST' ? 2.5 : 1.5);
    } else {
      // Supremo prefers staying reasonably sheltered away from extreme flanks unless endgame
      const edgePenalty = Math.abs(spot.col - 8) * 1.5;
      score -= sign * edgePenalty;
    }

    // Immediate capture vulnerability
    const threatened = isDirectlyThreatened(occ, p, opponentOf(p.side));
    if (threatened) {
      const threatWeight = p.side === sideToMove ? 0.18 : 0.62;
      if (p.type === 'SU') {
        score -= sign * (p.side === sideToMove ? 180 : 1200);
      } else {
        score -= sign * val * threatWeight;
      }
    }
  }

  // Solitude danger awareness
  if (aiCount === 2) score -= 320;
  else if (aiCount === 3) score -= 110;
  if (oppCount === 2) score += 320;
  else if (oppCount === 3) score += 110;

  // Aggressive proximity toward enemy Supremo (weighted by own material)
  if (oppSuSpot && aiSuSpot) {
    for (const p of pieces) {
      if (p.type === 'SU') continue;
      const spot = SPOT_BY_KEY.get(p.spotKey)!;
      if (p.side === aiSide) {
        const d = Math.abs(spot.col - oppSuSpot.col) + Math.abs(spot.row - oppSuSpot.row);
        score += Math.max(0, 14 - d) * 1.2;
      } else {
        const d = Math.abs(spot.col - aiSuSpot.col) + Math.abs(spot.row - aiSuSpot.row);
        score -= Math.max(0, 14 - d) * 1.2;
      }
    }
  }

  return score;
}

interface SearchContext {
  aiSide: Side;
  deadline: number;
  nodes: number;
  aborted: boolean;
}

function alphaBeta(
  pieces: readonly Piece[],
  sideToMove: Side,
  depth: number,
  alpha: number,
  beta: number,
  ctx: SearchContext
): number {
  ctx.nodes++;
  if ((ctx.nodes & 63) === 0 && performance.now() > ctx.deadline) {
    ctx.aborted = true;
    return evaluatePosition(pieces, ctx.aiSide, sideToMove, depth);
  }

  const end = evaluateBoardEndCondition(pieces);
  if (end || depth <= 0) {
    return evaluatePosition(pieces, ctx.aiSide, sideToMove, depth);
  }

  const plans = generateTurnPlans(pieces, sideToMove);
  if (plans.length === 0) {
    return evaluatePosition(pieces, ctx.aiSide, sideToMove, depth);
  }

  const isMax = sideToMove === ctx.aiSide;
  const maxBranch = depth >= 2 ? Math.min(plans.length, 32) : Math.min(plans.length, 42);

  if (isMax) {
    let best = -Infinity;
    for (let i = 0; i < maxBranch; i++) {
      const out = simulatePlan(pieces, plans[i]);
      const val = out.winsImmediately
        ? 100000 + depth * 100
        : alphaBeta(out.pieces, opponentOf(sideToMove), depth - 1, alpha, beta, ctx);
      if (val > best) best = val;
      if (best > alpha) alpha = best;
      if (alpha >= beta || ctx.aborted) break;
    }
    return best;
  } else {
    let best = Infinity;
    for (let i = 0; i < maxBranch; i++) {
      const out = simulatePlan(pieces, plans[i]);
      const val = out.winsImmediately
        ? -100000 - depth * 100
        : alphaBeta(out.pieces, opponentOf(sideToMove), depth - 1, alpha, beta, ctx);
      if (val < best) best = val;
      if (best < beta) beta = best;
      if (alpha >= beta || ctx.aborted) break;
    }
    return best;
  }
}

/**
 * Selects a turn plan for Kristel at the requested difficulty tier.
 */
export function chooseKristelPlan(
  pieces: readonly Piece[],
  aiSide: Side,
  level: KristelLevel
): BotTurnPlan | null {
  const plans = generateTurnPlans(pieces, aiSide);
  if (plans.length === 0) return null;

  // Check for immediate 1-turn win
  for (const plan of plans) {
    const out = simulatePlan(pieces, plan);
    if (out.winsImmediately) return plan;
  }

  // Level 1 (Minister): 1-ply with noise among top candidates
  if (level === 1) {
    const scored = plans.slice(0, 35).map((plan) => {
      const out = simulatePlan(pieces, plan);
      const base = evaluatePosition(out.pieces, aiSide, opponentOf(aiSide), 0);
      const jitter = (Math.random() - 0.5) * 140;
      return { plan, score: base + jitter };
    });
    scored.sort((a, b) => b.score - a.score);
    const pool = scored.slice(0, Math.min(3, scored.length));
    return pool[Math.floor(Math.random() * pool.length)].plan;
  }

  // Level 2 (Deacon): clean 1-ply + slight randomness on ties
  if (level === 2) {
    let bestScore = -Infinity;
    let bestPlans: BotTurnPlan[] = [];
    for (const plan of plans.slice(0, 48)) {
      const out = simulatePlan(pieces, plan);
      const s =
        evaluatePosition(out.pieces, aiSide, opponentOf(aiSide), 0) +
        (Math.random() - 0.5) * 18;
      if (s > bestScore) {
        bestScore = s;
        bestPlans = [plan];
      } else if (Math.abs(s - bestScore) < 12) {
        bestPlans.push(plan);
      }
    }
    return bestPlans[Math.floor(Math.random() * bestPlans.length)] ?? plans[0];
  }

  // Level 3 (Archer): 2-ply alpha-beta
  if (level === 3) {
    const ctx: SearchContext = {
      aiSide,
      deadline: performance.now() + 350,
      nodes: 0,
      aborted: false,
    };
    let bestScore = -Infinity;
    let bestPlan = plans[0];
    let alpha = -Infinity;
    const candidates = plans.slice(0, 38);

    for (const plan of candidates) {
      const out = simulatePlan(pieces, plan);
      const score = alphaBeta(out.pieces, opponentOf(aiSide), 1, alpha, Infinity, ctx);
      if (score > bestScore) {
        bestScore = score;
        bestPlan = plan;
      }
      if (score > alpha) alpha = score;
      if (ctx.aborted) break;
    }
    return bestPlan;
  }

  // Level 4 (Viceroy) & Level 5 (Supremo): Iterative deepening 2 -> 3 ply
  const maxDepth = level === 4 ? 2 : 3;
  const timeBudgetMs = level === 4 ? 500 : 750;
  const deadline = performance.now() + timeBudgetMs;

  let bestPlan = plans[0];
  let orderedPlans = plans.slice(0, 40);

  for (let depth = 1; depth <= maxDepth; depth++) {
    const ctx: SearchContext = {
      aiSide,
      deadline,
      nodes: 0,
      aborted: false,
    };
    const scored: { plan: BotTurnPlan; score: number }[] = [];
    let alpha = -Infinity;
    let iterBestPlan = orderedPlans[0];
    let iterBestScore = -Infinity;

    for (const plan of orderedPlans) {
      const out = simulatePlan(pieces, plan);
      const score = out.winsImmediately
        ? 100000 + depth * 100
        : alphaBeta(out.pieces, opponentOf(aiSide), depth - 1, alpha, Infinity, ctx);
      if (ctx.aborted) break;
      scored.push({ plan, score });
      if (score > iterBestScore) {
        iterBestScore = score;
        iterBestPlan = plan;
      }
      if (score > alpha) alpha = score;
    }

    if (!ctx.aborted && scored.length > 0) {
      bestPlan = iterBestPlan;
      scored.sort((a, b) => b.score - a.score);
      orderedPlans = scored.map((x) => x.plan);
      if (iterBestScore >= 90000) break; // Found forced win
    } else {
      break;
    }
  }

  // Opening variety: when board is still fresh, diversify among top nearly-tied plans
  const movedCount = pieces.filter((p) => p.hasMoved).length;
  if (movedCount < 6 && orderedPlans.length > 1) {
    const topSlice = orderedPlans.slice(0, Math.min(4, orderedPlans.length));
    const pickIdx = Math.floor(Math.random() * topSlice.length);
    return topSlice[pickIdx];
  }

  return bestPlan;
}

/**
 * Evaluates board advantage from Red's perspective using full EOS tactical heuristics
 * (material, threats in capture range, Supremo safety, Solitude danger, and mobility).
 */
export function evaluateBoardAdvantage(
  pieces: readonly Piece[],
  sideToMove: Side
): { redScore: number; redPct: number; label: string } {
  const end = evaluateBoardEndCondition(pieces);
  if (end) {
    if (end.winner === 'red') return { redScore: 100, redPct: 97, label: 'Red Win' };
    if (end.winner === 'blue') return { redScore: -100, redPct: 3, label: 'Blue Win' };
    return { redScore: 0, redPct: 50, label: '0.0' };
  }

  // Run fast 1-ply check so hanging tactical captures on the next turn reflect immediately
  const plans = generateTurnPlans(pieces, sideToMove).slice(0, 18);
  let bestVal: number;
  if (plans.length > 0) {
    bestVal = sideToMove === 'red' ? -Infinity : Infinity;
    for (const plan of plans) {
      const out = simulatePlan(pieces, plan);
      const v = out.winsImmediately
        ? sideToMove === 'red'
          ? 50000
          : -50000
        : evaluatePosition(out.pieces, 'red', opponentOf(sideToMove), 0);
      if (sideToMove === 'red' ? v > bestVal : v < bestVal) {
        bestVal = v;
      }
    }
  } else {
    bestVal = evaluatePosition(pieces, 'red', sideToMove, 0);
  }

  if (Math.abs(bestVal) >= 40000) {
    const redAhead = bestVal > 0;
    return {
      redScore: redAhead ? 99 : -99,
      redPct: redAhead ? 95 : 5,
      label: redAhead ? 'Red +' : 'Blue +',
    };
  }

  // Scale ~100 internal pts ≈ +1.0 pawn unit
  const units = Number((bestVal / 110).toFixed(1));
  const redPct = Math.round(50 + 44 * Math.tanh(bestVal / 520));
  const clampedPct = Math.max(5, Math.min(95, redPct));
  const label =
    Math.abs(units) < 0.2
      ? '0.0'
      : units > 0
        ? `+${units.toFixed(1)}`
        : units.toFixed(1);

  return { redScore: units, redPct: clampedPct, label };
}

/**
 * Applies a full BotTurnPlan immediately to a GameState (useful for tests & instant apply).
 */
export function applyBotTurnPlan(state: GameState, plan: BotTurnPlan): GameState {
  let next = selectPiece(state, plan.pieceId);

  for (const capId of plan.preCaptureIds) {
    next = captureTargetPiece(next, capId);
    if (next.result) return next;
  }

  if (plan.moveToKey !== null) {
    next = moveSelectedPiece(next, plan.moveToKey);
    if (next.result) return next;
  }

  for (const capId of plan.postCaptureIds) {
    next = captureTargetPiece(next, capId);
    if (next.result) return next;
  }

  if (next.turn === state.turn && !next.result) {
    next = endCurrentTurn(next);
  }
  return next;
}

export function getKristelRemark(
  event: 'start' | 'capture' | 'multi-capture' | 'danger' | 'win' | 'loss' | 'draw',
  level: KristelLevel
): string {
  const tier = KRISTEL_TIERS.find((t) => t.level === level)?.label ?? 'Archer';
  switch (event) {
    case 'start':
      return `Hi! I'm Kristel (${tier}). Watch the straight diagonals and keep your Supremo guarded!`;
    case 'capture':
      return 'Clean shot along the diagonal.';
    case 'multi-capture':
      return 'Capture, move, capture — chaining strikes in one turn!';
    case 'danger':
      return 'Careful — your Supremo is feeling the pressure.';
    case 'win':
      return 'Good game! Want a rematch, or try stepping up my difficulty?';
    case 'loss':
      return 'Well played! You outmaneuvered me on the diagonals.';
    case 'draw':
      return 'A balanced tactical battle — draw agreed!';
  }
}
