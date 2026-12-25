import {
  createInitialPieces,
  GameState,
  Piece,
  PieceType,
  Side,
  SPOT_BY_COORD,
} from './eos';

export interface EosPuzzle {
  id: string;
  title: string;
  difficulty: 'Beginner' | 'Tactical' | 'Master';
  objective: string;
  hint: string;
  turn: Side;
  pieces: Piece[];
  /** Pass condition evaluated on resulting GameState */
  checkSolved: (state: GameState) => boolean;
}

function p(
  id: string,
  side: Side,
  type: PieceType,
  coord: string,
  hasMoved = true
): Piece {
  const spot = SPOT_BY_COORD.get(coord);
  if (!spot) throw new Error(`Invalid puzzle coordinate: ${coord}`);
  return { id, side, type, spotKey: spot.key, hasMoved };
}

export function createPuzzleGameState(puzzle: EosPuzzle): GameState {
  return {
    pieces: puzzle.pieces.map((x) => ({ ...x })),
    turn: puzzle.turn,
    turnNumber: 1,
    phase: 'IDLE',
    selectedPieceId: null,
    lockedPieceId: null,
    lastMove: null,
    capturedByRed: [],
    capturedByBlue: [],
    scores: { red: 0, blue: 0 },
    moves: [],
    result: null,
    history: [],
  };
}

export const EOS_PUZZLES: EosPuzzle[] = [
  {
    id: 'p1-sniper',
    title: '1. 3-Circle Chancellor Shot',
    difficulty: 'Beginner',
    objective: 'Blue Supremo sits on K9. Move your Chancellor to land an unobstructed 3-circle diagonal sniper shot!',
    hint: 'Move your Chancellor from F4 to H6 (2 diagonal steps), then capture the Blue Supremo 3 clear circles away on K9!',
    turn: 'red',
    pieces: [
      p('r-su', 'red', 'SU', 'I1', false),
      p('r-ch', 'red', 'CH', 'F4', true),
      p('r-st', 'red', 'ST', 'C3', true),
      p('b-su', 'blue', 'SU', 'K9', true),
      p('b-st1', 'blue', 'ST', 'E11', true),
      p('b-st2', 'blue', 'ST', 'M11', true),
    ],
    checkSolved: (st) => st.result?.winner === 'red' && st.result.reason === 'Supremo captured',
  },
  {
    id: 'p2-jump-mate',
    title: '2. Leap Over the Shield',
    difficulty: 'Beginner',
    objective: 'A Blue Minister blocks the path, but jumping is legal in EOS! Capture the Blue Supremo in 1 turn.',
    hint: 'Select your Minister on G7. Jump 2 diagonal steps over F8 onto E9 or jump via H8 to I9 — from I9 you sit right next to Blue Supremo on J10 (range 1)!',
    turn: 'red',
    pieces: [
      p('r-su', 'red', 'SU', 'I1', false),
      p('r-mi', 'red', 'MI', 'G7', true),
      p('r-st', 'red', 'ST', 'D4', true),
      p('b-su', 'blue', 'SU', 'J10', true),
      p('b-mi', 'blue', 'MI', 'H8', true),
      p('b-st1', 'blue', 'ST', 'A11', true),
    ],
    checkSolved: (st) => st.result?.winner === 'red',
  },
  {
    id: 'p3-capture-first',
    title: '3. Capture-First Double Strike',
    difficulty: 'Tactical',
    objective: 'Capture the guarding Blue Steward first to clear the diagonal, then move and finish the Blue Supremo!',
    hint: 'Your Archer on G5 has Blue Steward on J8 in range 3 (H6, I7 clear!). Tap J8 to capture first, then make your compulsory 1-step attack move to H6 (putting K9 in 3-circle range)!',
    turn: 'red',
    pieces: [
      p('r-su', 'red', 'SU', 'I1', false),
      p('r-ar', 'red', 'AR', 'G5', true),
      p('r-st', 'red', 'ST', 'B2', true),
      p('b-st-guard', 'blue', 'ST', 'J8', true),
      p('b-su', 'blue', 'SU', 'K9', true),
      p('b-de', 'blue', 'DE', 'D12', true),
    ],
    checkSolved: (st) => st.result?.winner === 'red',
  },
  {
    id: 'p4-solitude',
    title: '4. Trigger Solitude',
    difficulty: 'Tactical',
    objective: 'Blue only has 2 pieces left besides its Supremo. Capture ONE enemy piece to reduce Blue to Solitude and win!',
    hint: 'Use your Viceroy on E5 (2 steps, 2-circle range). Jump to G7 and capture Blue Steward on I9 (H8 is clear!).',
    turn: 'red',
    pieces: [
      p('r-su', 'red', 'SU', 'I1', true),
      p('r-vr', 'red', 'VR', 'E5', true),
      p('r-st', 'red', 'ST', 'K3', true),
      p('b-su', 'blue', 'SU', 'M11', true),
      p('b-st1', 'blue', 'ST', 'I9', true),
      p('b-st2', 'blue', 'ST', 'O11', true),
    ],
    checkSolved: (st) => st.result?.winner === 'red' && st.result.reason === 'Solitude',
  },
  {
    id: 'p5-bend-strike',
    title: '5. Bend & Strike',
    difficulty: 'Tactical',
    objective: 'A straight path is unavailable, so bend your 2-step Viceroy move around to catch Blue Supremo 2 circles away.',
    hint: 'Select Viceroy on H6. Bend 2 steps (H6 -> G7 -> H8 or I7 -> H8) to reach H8, then shoot 2 circles NE (I9 clear!) to J10!',
    turn: 'red',
    pieces: [
      p('r-su', 'red', 'SU', 'I1', true),
      p('r-vr', 'red', 'VR', 'H6', true),
      p('r-st', 'red', 'ST', 'C3', true),
      p('b-su', 'blue', 'SU', 'J10', true),
      p('b-st1', 'blue', 'ST', 'F12', true),
      p('b-st2', 'blue', 'ST', 'N12', true),
    ],
    checkSolved: (st) => st.result?.winner === 'red',
  },
  {
    id: 'p6-opening-adv',
    title: '6. First-Move 4-Step Blitz',
    difficulty: 'Master',
    objective: 'Every unmoved piece can advance up to 4 steps! March your unmoved Supremo or capture the Blue Steward for Solitude.',
    hint: 'Your unmoved Steward on G5 can advance up to 4 steps, OR your unmoved Minister on E5 (2 steps attack) can hop to G7 and take the Steward on H8 for Solitude!',
    turn: 'red',
    pieces: [
      p('r-su', 'red', 'SU', 'I1', false),
      p('r-mi', 'red', 'MI', 'E5', false),
      p('r-st', 'red', 'ST', 'K3', true),
      p('b-su', 'blue', 'SU', 'M13', true),
      p('b-st1', 'blue', 'ST', 'H8', true),
      p('b-st2', 'blue', 'ST', 'D12', true),
    ],
    checkSolved: (st) => st.result?.winner === 'red',
  },
];

export interface GuidedTutorialTask {
  id: string;
  title: string;
  instruction: string;
  hint: string;
  pieces: Piece[];
  turn: Side;
  checkDone: (st: GameState) => boolean;
}

export const GUIDED_TUTORIAL_TASKS: GuidedTutorialTask[] = [
  {
    id: 'tut-1-advance',
    title: 'Step 1 · First-Move 4-Step Advance (Green Dashed)',
    instruction:
      'Unmoved pieces can take up to 4 diagonal steps using an Advance move (dashed green rings). Select the Steward on G3 and advance 4 steps to I7!',
    hint: 'Tap Steward (G3), then tap I7 (or drag G3 -> I7). Remember Advance moves bend diagonally and end turns immediately.',
    turn: 'red',
    pieces: [
      p('r-su', 'red', 'SU', 'I1', false),
      p('r-st', 'red', 'ST', 'G3', false),
      p('b-su', 'blue', 'SU', 'I13', false),
      p('b-st', 'blue', 'ST', 'A11', false),
      p('b-st2', 'blue', 'ST', 'Q11', false),
    ],
    checkDone: (st) => {
      const stPiece = st.pieces.find((x) => x.id === 'r-st');
      return stPiece?.spotKey === SPOT_BY_COORD.get('I7')!.key;
    },
  },
  {
    id: 'tut-2-jump',
    title: 'Step 2 · Bend & Jump Over Pieces',
    instruction:
      'EOS movement can bend and jump over pieces in the way! Tap your Chancellor on G5 and jump over the Blue Steward on H6 to land on I7 (gold dot).',
    hint: 'Chancellor always moves 2 steps for Attack moves. Tap G5, then tap I7.',
    turn: 'red',
    pieces: [
      p('r-su', 'red', 'SU', 'I1', true),
      p('r-ch', 'red', 'CH', 'G5', true),
      p('b-su', 'blue', 'SU', 'I13', true),
      p('b-block', 'blue', 'ST', 'H6', true),
      p('b-st2', 'blue', 'ST', 'Q11', true),
    ],
    checkDone: (st) => {
      const ch = st.pieces.find((x) => x.id === 'r-ch');
      return ch?.spotKey === SPOT_BY_COORD.get('I7')!.key;
    },
  },
  {
    id: 'tut-3-ranged-cap',
    title: 'Step 3 · Ranged Straight-Diagonal Capture',
    instruction:
      'You never capture by landing on an enemy! Move your Deacon (1 step, range 2) from G5 to H6, then tap the highlighted Blue Steward 2 clear circles away on J8.',
    hint: 'Move Deacon G5 -> H6 (gold dot), then tap the pulsing red crosshair on J8 to capture!',
    turn: 'red',
    pieces: [
      p('r-su', 'red', 'SU', 'I1', true),
      p('r-de', 'red', 'DE', 'G5', true),
      p('b-su', 'blue', 'SU', 'I13', true),
      p('b-tgt', 'blue', 'ST', 'J8', true),
      p('b-st2', 'blue', 'ST', 'D12', true),
      p('b-st3', 'blue', 'ST', 'N12', true),
    ],
    checkDone: (st) => !st.pieces.some((x) => x.id === 'b-tgt'),
  },
  {
    id: 'tut-4-cap-first',
    title: 'Step 4 · Capture First, Compulsory Attack Move',
    instruction:
      'An enemy Steward on J8 is already 2 circles away from your Viceroy on H6! Tap J8 to capture FIRST, then make your compulsory 2-step attack move.',
    hint: 'Tap Viceroy (H6) -> tap pulsing target (J8) -> then tap any gold dot to finish your move!',
    turn: 'red',
    pieces: [
      p('r-su', 'red', 'SU', 'I1', true),
      p('r-vr', 'red', 'VR', 'H6', true),
      p('b-su', 'blue', 'SU', 'I13', true),
      p('b-tgt', 'blue', 'ST', 'J8', true),
      p('b-st2', 'blue', 'ST', 'D12', true),
      p('b-st3', 'blue', 'ST', 'N12', true),
    ],
    checkDone: (st) =>
      !st.pieces.some((x) => x.id === 'b-tgt') && st.turn === 'blue',
  },
];

export function createSandboxInitial(): Piece[] {
  return createInitialPieces();
}
