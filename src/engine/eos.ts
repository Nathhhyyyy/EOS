export type Side = 'red' | 'blue';

export type PieceType = 'SU' | 'CH' | 'VR' | 'AR' | 'DE' | 'MI' | 'ST';

export interface PieceDef {
  code: PieceType;
  name: string;
  points: number;
  count: number;
  attackSteps: readonly number[];
  captureRange: number;
  stepLabel: string;
  tagline: string;
}

export const PIECE_DEFS: Record<PieceType, PieceDef> = {
  SU: {
    code: 'SU',
    name: 'Supremo',
    points: 7,
    count: 1,
    attackSteps: [1, 2],
    captureRange: 1,
    stepLabel: '1·2',
    tagline:
      'The piece the whole game is about: capture the enemy Supremo to win, and never lose yours.',
  },
  CH: {
    code: 'CH',
    name: 'Chancellor',
    points: 6,
    count: 1,
    attackSteps: [2],
    captureRange: 3,
    stepLabel: '2',
    tagline: 'The strongest attacker: it strikes from three circles away.',
  },
  VR: {
    code: 'VR',
    name: 'Viceroy',
    points: 5,
    count: 1,
    attackSteps: [2],
    captureRange: 2,
    stepLabel: '2',
    tagline: 'A long-stepping attacker that captures two circles away.',
  },
  AR: {
    code: 'AR',
    name: 'Archer',
    points: 4,
    count: 2,
    attackSteps: [1],
    captureRange: 3,
    stepLabel: '1',
    tagline: 'Slow on its feet but shoots far: it captures three circles away.',
  },
  DE: {
    code: 'DE',
    name: 'Deacon',
    points: 3,
    count: 2,
    attackSteps: [1],
    captureRange: 2,
    stepLabel: '1',
    tagline: 'A steady mid-range piece: one step, captures two circles away.',
  },
  MI: {
    code: 'MI',
    name: 'Minister',
    points: 2,
    count: 2,
    attackSteps: [2],
    captureRange: 1,
    stepLabel: '2',
    tagline: 'Jumps two steps and captures right next to where it lands.',
  },
  ST: {
    code: 'ST',
    name: 'Steward',
    points: 1,
    count: 8,
    attackSteps: [1],
    captureRange: 1,
    stepLabel: '1',
    tagline: 'The front line: one step, captures the circle right next to it.',
  },
};

export const PIECE_ORDER: PieceType[] = ['SU', 'CH', 'VR', 'AR', 'DE', 'MI', 'ST'];

export const COLS = 'ABCDEFGHIJKLMNOPQ';
export const NUM_COLS = 17;
export const NUM_ROWS = 13;

export interface Spot {
  col: number; // 0..16
  row: number; // 1..13
  key: number; // col * 14 + row
  coord: string; // e.g. "A1", "I13"
  x: number; // unflipped SVG center x
  y: number; // unflipped SVG center y
}

export function isValidSpot(col: number, row: number): boolean {
  return (
    col >= 0 &&
    col < NUM_COLS &&
    row >= 1 &&
    row <= NUM_ROWS &&
    (col + row) % 2 === 1
  );
}

export function keyOf(col: number, row: number): number {
  return col * 14 + row;
}

export function coordOf(col: number, row: number): string {
  return `${COLS[col]}${row}`;
}

export const SPOTS: Spot[] = [];
export const SPOT_BY_KEY = new Map<number, Spot>();
export const SPOT_BY_COORD = new Map<string, Spot>();
export const NEIGHBORS = new Map<number, number[]>();
export const DIAGONAL_DIRS: readonly [number, number][] = [
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
];

for (let col = 0; col < NUM_COLS; col++) {
  for (let row = 1; row <= NUM_ROWS; row++) {
    if (!isValidSpot(col, row)) continue;
    const key = keyOf(col, row);
    const coord = coordOf(col, row);
    const spot: Spot = {
      col,
      row,
      key,
      coord,
      x: 34 + col * 40,
      y: 34 + (NUM_ROWS - row) * 40,
    };
    SPOTS.push(spot);
    SPOT_BY_KEY.set(key, spot);
    SPOT_BY_COORD.set(coord, spot);
  }
}

for (const spot of SPOTS) {
  const nbs: number[] = [];
  for (const [dc, dr] of DIAGONAL_DIRS) {
    const nc = spot.col + dc;
    const nr = spot.row + dr;
    if (isValidSpot(nc, nr)) {
      nbs.push(keyOf(nc, nr));
    }
  }
  NEIGHBORS.set(spot.key, nbs);
}

export function spotSvgCoords(spot: Spot, flipped: boolean): { x: number; y: number } {
  if (!flipped) {
    return { x: spot.x, y: spot.y };
  }
  return {
    x: 34 + (NUM_COLS - 1 - spot.col) * 40,
    y: 34 + (spot.row - 1) * 40,
  };
}

export interface Piece {
  id: string;
  side: Side;
  type: PieceType;
  spotKey: number;
  hasMoved: boolean;
}

export function opponentOf(side: Side): Side {
  return side === 'red' ? 'blue' : 'red';
}

export function createInitialPieces(): Piece[] {
  const pieces: Piece[] = [];
  const add = (side: Side, type: PieceType, coord: string, idx: number) => {
    const spot = SPOT_BY_COORD.get(coord);
    if (!spot) throw new Error(`Invalid initial coord: ${coord}`);
    pieces.push({
      id: `${side}-${type}-${idx}`,
      side,
      type,
      spotKey: spot.key,
      hasMoved: false,
    });
  };

  // Red (bottom, Row 1 & Row 2)
  const redBack: [PieceType, string, number][] = [
    ['MI', 'A1', 1],
    ['DE', 'C1', 1],
    ['AR', 'E1', 1],
    ['VR', 'G1', 1],
    ['SU', 'I1', 1],
    ['CH', 'K1', 1],
    ['AR', 'M1', 2],
    ['DE', 'O1', 2],
    ['MI', 'Q1', 2],
  ];
  for (const [t, c, i] of redBack) add('red', t, c, i);

  const redStewards = ['B2', 'D2', 'F2', 'H2', 'J2', 'L2', 'N2', 'P2'];
  redStewards.forEach((c, i) => add('red', 'ST', c, i + 1));

  // Blue (top, Row 13 & Row 12 - 180 deg rotational symmetry)
  const blueBack: [PieceType, string, number][] = [
    ['MI', 'A13', 1],
    ['DE', 'C13', 1],
    ['AR', 'E13', 1],
    ['CH', 'G13', 1],
    ['SU', 'I13', 1],
    ['VR', 'K13', 1],
    ['AR', 'M13', 2],
    ['DE', 'O13', 2],
    ['MI', 'Q13', 2],
  ];
  for (const [t, c, i] of blueBack) add('blue', t, c, i);

  const blueStewards = ['B12', 'D12', 'F12', 'H12', 'J12', 'L12', 'N12', 'P12'];
  blueStewards.forEach((c, i) => add('blue', 'ST', c, i + 1));

  return pieces;
}

export function buildOccupancyMap(pieces: readonly Piece[]): Map<number, Piece> {
  const map = new Map<number, Piece>();
  for (const p of pieces) {
    map.set(p.spotKey, p);
  }
  return map;
}

export interface ReachableMoves {
  attackKeys: number[];
  advanceKeys: number[];
  distanceByKey: Map<number, number>;
}

/**
 * Computes all legal attack and advance destinations for a piece using BFS
 * along the 4 diagonal neighbors. Intermediate occupied circles may be passed over,
 * while destination circles must be empty.
 */
export function getReachableMoves(
  occupancy: Map<number, Piece>,
  piece: Piece
): ReachableMoves {
  const def = PIECE_DEFS[piece.type];
  const maxSteps = piece.hasMoved ? 3 : 4;
  const visitedDist = new Map<number, number>();
  visitedDist.set(piece.spotKey, 0);

  const queue: number[] = [piece.spotKey];
  let head = 0;

  const attackKeys: number[] = [];
  const advanceKeys: number[] = [];

  while (head < queue.length) {
    const cur = queue[head++];
    const d = visitedDist.get(cur)!;
    if (d >= maxSteps) continue;

    const nbs = NEIGHBORS.get(cur) || [];
    for (const nb of nbs) {
      if (visitedDist.has(nb)) continue;
      const nd = d + 1;
      visitedDist.set(nb, nd);
      queue.push(nb);

      if (!occupancy.has(nb)) {
        if (def.attackSteps.includes(nd)) {
          attackKeys.push(nb);
        } else {
          advanceKeys.push(nb);
        }
      }
    }
  }

  return { attackKeys, advanceKeys, distanceByKey: visitedDist };
}

/**
 * Returns enemy pieces sitting at exact captureRange along any of the 4 straight
 * diagonals with an unobstructed line of sight.
 */
export function getTargetsInRange(
  occupancy: Map<number, Piece>,
  piece: Piece,
  overrideSpotKey?: number
): Piece[] {
  const originKey = overrideSpotKey ?? piece.spotKey;
  const origin = SPOT_BY_KEY.get(originKey);
  if (!origin) return [];

  const range = PIECE_DEFS[piece.type].captureRange;
  const targets: Piece[] = [];

  for (const [dc, dr] of DIAGONAL_DIRS) {
    let blocked = false;
    for (let step = 1; step < range; step++) {
      const sc = origin.col + dc * step;
      const sr = origin.row + dr * step;
      if (!isValidSpot(sc, sr)) {
        blocked = true;
        break;
      }
      const midPiece = occupancy.get(keyOf(sc, sr));
      if (midPiece && midPiece.id !== piece.id) {
        blocked = true;
        break;
      }
    }
    if (blocked) continue;

    const tc = origin.col + dc * range;
    const tr = origin.row + dr * range;
    if (!isValidSpot(tc, tr)) continue;

    const target = occupancy.get(keyOf(tc, tr));
    if (target && target.side !== piece.side) {
      targets.push(target);
    }
  }

  return targets;
}

export type TurnPhase = 'IDLE' | 'CAPTURED_FIRST' | 'POST_ATTACK_CAPTURE';

export type GameEndReason =
  | 'Supremo captured'
  | 'Solitude'
  | 'Resignation'
  | 'Time'
  | 'Draw';

export interface GameResult {
  winner: Side | 'draw';
  reason: GameEndReason;
  detail: string;
}

export interface MoveLogEntry {
  id: string;
  moveNumber: number;
  side: Side;
  pieceType: PieceType;
  kind: 'move' | 'advance' | 'capture';
  fromCoord?: string;
  toCoord?: string;
  capturedType?: PieceType;
  capturedCoord?: string;
  text: string;
}

export interface GameSnapshot {
  pieces: Piece[];
  turn: Side;
  phase: TurnPhase;
  selectedPieceId: string | null;
  lockedPieceId: string | null;
  lastMove: { fromKey: number; toKey: number } | null;
  turnNumber: number;
  moves: MoveLogEntry[];
  capturedByRed: PieceType[];
  capturedByBlue: PieceType[];
  scores: { red: number; blue: number };
  result: GameResult | null;
}

export interface GameState extends GameSnapshot {
  history: GameSnapshot[];
}

export function createInitialGameState(): GameState {
  return {
    pieces: createInitialPieces(),
    turn: 'red',
    phase: 'IDLE',
    selectedPieceId: null,
    lockedPieceId: null,
    lastMove: null,
    turnNumber: 1,
    moves: [],
    capturedByRed: [],
    capturedByBlue: [],
    scores: { red: 0, blue: 0 },
    result: null,
    history: [],
  };
}

export function cloneSnapshot(state: GameSnapshot): GameSnapshot {
  return {
    pieces: state.pieces.map((p) => ({ ...p })),
    turn: state.turn,
    phase: state.phase,
    selectedPieceId: state.selectedPieceId,
    lockedPieceId: state.lockedPieceId,
    lastMove: state.lastMove ? { ...state.lastMove } : null,
    turnNumber: state.turnNumber,
    moves: [...state.moves],
    capturedByRed: [...state.capturedByRed],
    capturedByBlue: [...state.capturedByBlue],
    scores: { ...state.scores },
    result: state.result ? { ...state.result } : null,
  };
}

export function evaluateBoardEndCondition(pieces: readonly Piece[]): GameResult | null {
  const redPieces = pieces.filter((p) => p.side === 'red');
  const bluePieces = pieces.filter((p) => p.side === 'blue');

  const redHasSu = redPieces.some((p) => p.type === 'SU');
  const blueHasSu = bluePieces.some((p) => p.type === 'SU');

  if (!blueHasSu) {
    return {
      winner: 'red',
      reason: 'Supremo captured',
      detail: 'Red captured the Blue Supremo.',
    };
  }
  if (!redHasSu) {
    return {
      winner: 'blue',
      reason: 'Supremo captured',
      detail: 'Blue captured the Red Supremo.',
    };
  }

  if (bluePieces.length === 1 && blueHasSu) {
    return {
      winner: 'red',
      reason: 'Solitude',
      detail: 'Blue is left with only its Supremo on the board.',
    };
  }
  if (redPieces.length === 1 && redHasSu) {
    return {
      winner: 'blue',
      reason: 'Solitude',
      detail: 'Red is left with only its Supremo on the board.',
    };
  }

  return null;
}

function formatMovePrefix(turnNumber: number, side: Side): string {
  return side === 'red' ? `${turnNumber}. Red` : `${turnNumber}… Blue`;
}

function advanceTurnState(state: GameState): GameState {
  const nextTurn = opponentOf(state.turn);
  const nextTurnNumber = nextTurn === 'red' ? state.turnNumber + 1 : state.turnNumber;
  return {
    ...state,
    turn: nextTurn,
    phase: 'IDLE',
    selectedPieceId: null,
    lockedPieceId: null,
    turnNumber: nextTurnNumber,
  };
}

export function selectPiece(state: GameState, pieceId: string | null): GameState {
  if (state.result) return state;
  if (state.phase !== 'IDLE') {
    // Locked to active piece during capture sequences
    return state;
  }
  if (!pieceId) {
    return { ...state, selectedPieceId: null };
  }
  const piece = state.pieces.find((p) => p.id === pieceId);
  if (!piece || piece.side !== state.turn) return state;
  return { ...state, selectedPieceId: piece.id };
}

/**
 * Checks whether a piece in IDLE phase can initiate a capture-first on targetId.
 * Allowed if capturing wins immediately, OR if after removing targetId the piece has
 * at least one legal gold-dot attack move.
 */
export function canCaptureFirst(
  pieces: readonly Piece[],
  piece: Piece,
  target: Piece
): boolean {
  const afterRemoval = pieces.filter((p) => p.id !== target.id);
  if (evaluateBoardEndCondition(afterRemoval)) return true;
  const occAfter = buildOccupancyMap(afterRemoval);
  const moves = getReachableMoves(occAfter, piece);
  return moves.attackKeys.length > 0;
}

export function getActivePieceOptions(state: GameState): {
  activePiece: Piece | null;
  attackKeys: Set<number>;
  advanceKeys: Set<number>;
  capturableTargetIds: Set<string>;
} {
  const empty = {
    activePiece: null,
    attackKeys: new Set<number>(),
    advanceKeys: new Set<number>(),
    capturableTargetIds: new Set<string>(),
  };
  if (state.result) return empty;

  const pieceId = state.lockedPieceId ?? state.selectedPieceId;
  if (!pieceId) return empty;

  const piece = state.pieces.find((p) => p.id === pieceId);
  if (!piece || piece.side !== state.turn) return empty;

  const occ = buildOccupancyMap(state.pieces);
  const targets = getTargetsInRange(occ, piece);

  if (state.phase === 'POST_ATTACK_CAPTURE') {
    return {
      activePiece: piece,
      attackKeys: new Set(),
      advanceKeys: new Set(),
      capturableTargetIds: new Set(targets.map((t) => t.id)),
    };
  }

  const reachable = getReachableMoves(occ, piece);
  if (state.phase === 'CAPTURED_FIRST') {
    return {
      activePiece: piece,
      attackKeys: new Set(reachable.attackKeys),
      advanceKeys: new Set(),
      capturableTargetIds: new Set(
        targets.filter((t) => canCaptureFirst(state.pieces, piece, t)).map((t) => t.id)
      ),
    };
  }

  // IDLE phase
  return {
    activePiece: piece,
    attackKeys: new Set(reachable.attackKeys),
    advanceKeys: new Set(reachable.advanceKeys),
    capturableTargetIds: new Set(
      targets.filter((t) => canCaptureFirst(state.pieces, piece, t)).map((t) => t.id)
    ),
  };
}

/**
 * Executes a move of the currently selected/locked piece to destination `destKey`.
 * Save history at the start of a turn (when phase === 'IDLE').
 */
export function moveSelectedPiece(state: GameState, destKey: number): GameState {
  if (state.result) return state;
  const { activePiece, attackKeys, advanceKeys } = getActivePieceOptions(state);
  if (!activePiece) return state;

  const isAttack = attackKeys.has(destKey);
  const isAdvance = advanceKeys.has(destKey);
  if (!isAttack && !isAdvance) return state;

  const fromSpot = SPOT_BY_KEY.get(activePiece.spotKey)!;
  const toSpot = SPOT_BY_KEY.get(destKey)!;
  const def = PIECE_DEFS[activePiece.type];

  const history =
    state.phase === 'IDLE' ? [...state.history, cloneSnapshot(state)] : state.history;

  const nextPieces = state.pieces.map((p) =>
    p.id === activePiece.id ? { ...p, spotKey: destKey, hasMoved: true } : p
  );
  const movedPiece = nextPieces.find((p) => p.id === activePiece.id)!;

  const logEntry: MoveLogEntry = {
    id: `${state.turnNumber}-${state.turn}-${state.moves.length}`,
    moveNumber: state.turnNumber,
    side: state.turn,
    pieceType: activePiece.type,
    kind: isAdvance ? 'advance' : 'move',
    fromCoord: fromSpot.coord,
    toCoord: toSpot.coord,
    text: `${formatMovePrefix(state.turnNumber, state.turn)} ${def.name} ${fromSpot.coord}→${toSpot.coord}${
      isAdvance ? ' (advance)' : ''
    }`,
  };

  let nextState: GameState = {
    ...state,
    pieces: nextPieces,
    lastMove: { fromKey: activePiece.spotKey, toKey: destKey },
    moves: [logEntry, ...state.moves],
    history,
  };

  if (isAdvance) {
    return advanceTurnState(nextState);
  }

  // Attack move: check if enemies are in range from the landing spot
  const occAfter = buildOccupancyMap(nextPieces);
  const postTargets = getTargetsInRange(occAfter, movedPiece);
  if (postTargets.length === 0) {
    return advanceTurnState(nextState);
  }

  return {
    ...nextState,
    phase: 'POST_ATTACK_CAPTURE',
    selectedPieceId: movedPiece.id,
    lockedPieceId: movedPiece.id,
  };
}

/**
 * Captures an enemy piece in range of the currently selected/locked piece.
 */
export function captureTargetPiece(state: GameState, targetId: string): GameState {
  if (state.result) return state;
  const { activePiece, capturableTargetIds } = getActivePieceOptions(state);
  if (!activePiece || !capturableTargetIds.has(targetId)) return state;

  const target = state.pieces.find((p) => p.id === targetId);
  if (!target) return state;

  const history =
    state.phase === 'IDLE' ? [...state.history, cloneSnapshot(state)] : state.history;

  const targetSpot = SPOT_BY_KEY.get(target.spotKey)!;
  const attackerDef = PIECE_DEFS[activePiece.type];
  const targetDef = PIECE_DEFS[target.type];

  const nextPieces = state.pieces.filter((p) => p.id !== target.id);
  const nextCapturedByRed =
    state.turn === 'red'
      ? [...state.capturedByRed, target.type]
      : state.capturedByRed;
  const nextCapturedByBlue =
    state.turn === 'blue'
      ? [...state.capturedByBlue, target.type]
      : state.capturedByBlue;
  const nextScores = {
    red: state.turn === 'red' ? state.scores.red + targetDef.points : state.scores.red,
    blue: state.turn === 'blue' ? state.scores.blue + targetDef.points : state.scores.blue,
  };

  const logEntry: MoveLogEntry = {
    id: `${state.turnNumber}-${state.turn}-${state.moves.length}`,
    moveNumber: state.turnNumber,
    side: state.turn,
    pieceType: activePiece.type,
    kind: 'capture',
    capturedType: target.type,
    capturedCoord: targetSpot.coord,
    text: `${formatMovePrefix(state.turnNumber, state.turn)} ${attackerDef.name} ✕ ${targetDef.name} at ${targetSpot.coord}`,
  };

  let nextState: GameState = {
    ...state,
    pieces: nextPieces,
    capturedByRed: nextCapturedByRed,
    capturedByBlue: nextCapturedByBlue,
    scores: nextScores,
    moves: [logEntry, ...state.moves],
    history,
  };

  const endResult = evaluateBoardEndCondition(nextPieces);
  if (endResult) {
    return {
      ...nextState,
      phase: 'IDLE',
      selectedPieceId: null,
      lockedPieceId: null,
      result: endResult,
    };
  }

  if (state.phase === 'IDLE' || state.phase === 'CAPTURED_FIRST') {
    return {
      ...nextState,
      phase: 'CAPTURED_FIRST',
      selectedPieceId: activePiece.id,
      lockedPieceId: activePiece.id,
    };
  }

  // POST_ATTACK_CAPTURE
  const occAfter = buildOccupancyMap(nextPieces);
  const remaining = getTargetsInRange(occAfter, activePiece);
  if (remaining.length === 0) {
    return advanceTurnState(nextState);
  }

  return {
    ...nextState,
    phase: 'POST_ATTACK_CAPTURE',
    selectedPieceId: activePiece.id,
    lockedPieceId: activePiece.id,
  };
}

export function canEndTurn(state: GameState): boolean {
  if (state.result) return false;
  if (state.phase === 'POST_ATTACK_CAPTURE') return true;
  if (state.phase === 'CAPTURED_FIRST') {
    // Fallback safeguard: only allow ending turn if no attack moves exist
    const { attackKeys } = getActivePieceOptions(state);
    return attackKeys.size === 0;
  }
  return false;
}

export function endCurrentTurn(state: GameState): GameState {
  if (!canEndTurn(state)) return state;
  return advanceTurnState(state);
}

export function undoTurns(state: GameState, count = 1): GameState {
  if (state.history.length === 0) return state;
  const targetIdx = Math.max(0, state.history.length - count);
  const snap = state.history[targetIdx];
  return {
    ...cloneSnapshot(snap),
    history: state.history.slice(0, targetIdx),
  };
}

export function getStatusMessage(state: GameState, isBotTurn: boolean, botName = 'Kristel'): string {
  if (state.result) {
    if (state.result.winner === 'draw') return `Draw · ${state.result.reason}`;
    const who = state.result.winner === 'red' ? 'Red' : 'Blue';
    return `${who} wins · ${state.result.reason}`;
  }
  if (isBotTurn) {
    return `${botName} is thinking…`;
  }
  if (state.phase === 'CAPTURED_FIRST') {
    return 'Captured first. Take more in range, then make the compulsory move to a gold dot.';
  }
  if (state.phase === 'POST_ATTACK_CAPTURE') {
    return 'Capture any enemy in range (red rings), or end the turn.';
  }
  const sideLabel = state.turn === 'red' ? 'Red' : 'Blue';
  if (state.selectedPieceId) {
    const piece = state.pieces.find((p) => p.id === state.selectedPieceId);
    if (piece) {
      const def = PIECE_DEFS[piece.type];
      const spot = SPOT_BY_KEY.get(piece.spotKey)!;
      return `${sideLabel} selected ${def.name} (${spot.coord}). Gold dot = attack, dashed = advance, red ring = capture first.`;
    }
  }
  return `${sideLabel} to move. Select a piece.`;
}
