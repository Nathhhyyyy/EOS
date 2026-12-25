import { describe, expect, it } from 'vitest';
import {
  buildOccupancyMap,
  canEndTurn,
  captureTargetPiece,
  createInitialGameState,
  createInitialPieces,
  endCurrentTurn,
  evaluateBoardEndCondition,
  getActivePieceOptions,
  getReachableMoves,
  getTargetsInRange,
  moveSelectedPiece,
  Piece,
  selectPiece,
  SPOT_BY_COORD,
  SPOTS,
} from './eos';
import { applyBotTurnPlan, chooseKristelPlan, evaluateBoardAdvantage, KristelLevel } from './kristel';
import { BOT_ROSTER, chooseBotPlan } from './bots';
import { computeEloDelta, getRankForRating } from './auth';
import { BOARD_SKINS, getBoardSkin } from './boardThemes';
import { createPuzzleGameState, EOS_PUZZLES, GUIDED_TUTORIAL_TASKS } from './puzzles';
import {
  addTournamentChatMessage,
  computeBuchholzStandings,
  createCustomTournament,
  joinTournament,
  recordPairingResult,
  removeTournamentParticipant,
  startTournament,
  togglePlayerReady,
} from './tournaments';

describe('EOS Philippine Chess Engine', () => {
  it('has exactly 111 valid checkerboard spots and exact keys', () => {
    expect(SPOTS).toHaveLength(111);
    expect(SPOT_BY_COORD.get('A1')?.key).toBe(1);
    expect(SPOT_BY_COORD.get('B2')?.key).toBe(16);
    expect(SPOT_BY_COORD.get('I1')?.key).toBe(113);
    expect(SPOT_BY_COORD.get('I13')?.key).toBe(125);
    expect(SPOT_BY_COORD.get('Q13')?.key).toBe(237);
    expect(SPOT_BY_COORD.get('A2')).toBeUndefined();
  });

  it('sets up 17 pieces per side with 180-degree rotational symmetry', () => {
    const pieces = createInitialPieces();
    const red = pieces.filter((p) => p.side === 'red');
    const blue = pieces.filter((p) => p.side === 'blue');
    expect(red).toHaveLength(17);
    expect(blue).toHaveLength(17);

    const occ = buildOccupancyMap(pieces);
    expect(occ.get(SPOT_BY_COORD.get('G1')!.key)?.type).toBe('VR');
    expect(occ.get(SPOT_BY_COORD.get('K1')!.key)?.type).toBe('CH');
    expect(occ.get(SPOT_BY_COORD.get('G13')!.key)?.type).toBe('CH');
    expect(occ.get(SPOT_BY_COORD.get('K13')!.key)?.type).toBe('VR');
    expect(occ.get(SPOT_BY_COORD.get('I1')!.key)?.type).toBe('SU');
    expect(occ.get(SPOT_BY_COORD.get('I13')!.key)?.type).toBe('SU');
  });

  it('allows jumping over friendly pieces and bending moves with BFS distance', () => {
    const pieces = createInitialPieces();
    const occ = buildOccupancyMap(pieces);
    const blueCh = occ.get(SPOT_BY_COORD.get('G13')!.key)!;
    const moves = getReachableMoves(occ, blueCh);

    // G13 jumps over F12/H12 Stewards to reach E11, G11, I11 in 2 steps (attack move)
    expect(moves.attackKeys).toContain(SPOT_BY_COORD.get('E11')!.key);
    expect(moves.attackKeys).toContain(SPOT_BY_COORD.get('G11')!.key);
    expect(moves.attackKeys).toContain(SPOT_BY_COORD.get('I11')!.key);

    // Unmoved Supremo on I1 has 1-step? H2 & J2 are occupied by Stewards!
    // Can reach G3, I3, K3 in 2 steps (attack) and 3-4 steps (advance)
    const redSu = occ.get(SPOT_BY_COORD.get('I1')!.key)!;
    const suMoves = getReachableMoves(occ, redSu);
    expect(suMoves.attackKeys).toContain(SPOT_BY_COORD.get('I3')!.key);
    expect(suMoves.advanceKeys).toContain(SPOT_BY_COORD.get('I5')!.key); // 4 steps on 1st move
  });

  it('enforces straight-diagonal exact range and clear line of sight', () => {
    // Red VR (range 2) at G7 vs Blue VR at G9 (zigzag dist 2, NOT straight diagonal)
    const pieces: Piece[] = [
      { id: 'r-su', side: 'red', type: 'SU', spotKey: SPOT_BY_COORD.get('I1')!.key, hasMoved: false },
      { id: 'b-su', side: 'blue', type: 'SU', spotKey: SPOT_BY_COORD.get('I13')!.key, hasMoved: false },
      { id: 'r-vr', side: 'red', type: 'VR', spotKey: SPOT_BY_COORD.get('G7')!.key, hasMoved: true },
      { id: 'b-vr', side: 'blue', type: 'VR', spotKey: SPOT_BY_COORD.get('G9')!.key, hasMoved: true },
    ];
    let occ = buildOccupancyMap(pieces);
    expect(getTargetsInRange(occ, pieces[2])).toHaveLength(0);

    // Blue CH (range 3) at G13 blocked by Blue ST at I11 cannot hit Red VR at J10
    const losPieces: Piece[] = [
      { id: 'r-su', side: 'red', type: 'SU', spotKey: SPOT_BY_COORD.get('I1')!.key, hasMoved: false },
      { id: 'b-su', side: 'blue', type: 'SU', spotKey: SPOT_BY_COORD.get('I13')!.key, hasMoved: false },
      { id: 'b-ch', side: 'blue', type: 'CH', spotKey: SPOT_BY_COORD.get('G13')!.key, hasMoved: false },
      { id: 'b-st', side: 'blue', type: 'ST', spotKey: SPOT_BY_COORD.get('I11')!.key, hasMoved: false },
      { id: 'r-vr', side: 'red', type: 'VR', spotKey: SPOT_BY_COORD.get('J10')!.key, hasMoved: true },
    ];
    occ = buildOccupancyMap(losPieces);
    expect(getTargetsInRange(occ, losPieces[2])).toHaveLength(0);

    // Once I11 clears, G13 CH captures J10 VR
    const unblocked = losPieces.filter((p) => p.id !== 'b-st');
    occ = buildOccupancyMap(unblocked);
    const targets = getTargetsInRange(occ, unblocked[2]);
    expect(targets.map((t) => t.id)).toEqual(['r-vr']);
  });

  it('supports capture-first -> compulsory attack move -> optional post-attack capture', () => {
    let state = createInitialGameState();
    state = {
      ...state,
      pieces: [
        { id: 'r-su', side: 'red', type: 'SU', spotKey: SPOT_BY_COORD.get('I7')!.key, hasMoved: true },
        { id: 'r-st', side: 'red', type: 'ST', spotKey: SPOT_BY_COORD.get('A1')!.key, hasMoved: false },
        { id: 'b-su', side: 'blue', type: 'SU', spotKey: SPOT_BY_COORD.get('I13')!.key, hasMoved: false },
        { id: 'b-st2', side: 'blue', type: 'ST', spotKey: SPOT_BY_COORD.get('B12')!.key, hasMoved: false },
        { id: 'b-st1', side: 'blue', type: 'ST', spotKey: SPOT_BY_COORD.get('J8')!.key, hasMoved: true },
        { id: 'b-de1', side: 'blue', type: 'DE', spotKey: SPOT_BY_COORD.get('G9')!.key, hasMoved: true },
      ],
    };

    state = selectPiece(state, 'r-su');
    // J8 is 1 step away from I7 -> capturable first!
    state = captureTargetPiece(state, 'b-st1');
    expect(state.phase).toBe('CAPTURED_FIRST');
    expect(state.turn).toBe('red');
    expect(canEndTurn(state)).toBe(false);

    // Advance moves must be disabled during CAPTURED_FIRST
    const opts = getActivePieceOptions(state);
    expect(opts.advanceKeys.size).toBe(0);
    expect(opts.attackKeys.has(SPOT_BY_COORD.get('H8')!.key)).toBe(true);

    // Compulsory attack move to H8 puts G9 Deacon in range
    state = moveSelectedPiece(state, SPOT_BY_COORD.get('H8')!.key);
    expect(state.phase).toBe('POST_ATTACK_CAPTURE');
    expect(state.turn).toBe('red');
    expect(canEndTurn(state)).toBe(true);

    // Capturing the last enemy in range (G9) auto-ends the turn
    state = captureTargetPiece(state, 'b-de1');
    expect(state.turn).toBe('blue');
    expect(state.phase).toBe('IDLE');
    expect(state.scores.red).toBe(1 + 3);
  });

  it('detects Solitude and Supremo capture immediately', () => {
    const solitudeBoard: Piece[] = [
      { id: 'r-su', side: 'red', type: 'SU', spotKey: SPOT_BY_COORD.get('I1')!.key, hasMoved: false },
      { id: 'r-st', side: 'red', type: 'ST', spotKey: SPOT_BY_COORD.get('B2')!.key, hasMoved: false },
      { id: 'b-su', side: 'blue', type: 'SU', spotKey: SPOT_BY_COORD.get('I13')!.key, hasMoved: false },
    ];
    const res = evaluateBoardEndCondition(solitudeBoard);
    expect(res?.winner).toBe('red');
    expect(res?.reason).toBe('Solitude');

    let state = createInitialGameState();
    state = {
      ...state,
      pieces: [
        { id: 'r-su', side: 'red', type: 'SU', spotKey: SPOT_BY_COORD.get('I1')!.key, hasMoved: false },
        { id: 'r-st', side: 'red', type: 'ST', spotKey: SPOT_BY_COORD.get('H12')!.key, hasMoved: true },
        { id: 'b-su', side: 'blue', type: 'SU', spotKey: SPOT_BY_COORD.get('I13')!.key, hasMoved: false },
        { id: 'b-st', side: 'blue', type: 'ST', spotKey: SPOT_BY_COORD.get('B12')!.key, hasMoved: false },
      ],
    };
    state = selectPiece(state, 'r-st');
    state = captureTargetPiece(state, 'b-su');
    expect(state.result?.winner).toBe('red');
    expect(state.result?.reason).toBe('Supremo captured');
  });

  it('allows ending turn during POST_ATTACK_CAPTURE when declining capture', () => {
    let state = createInitialGameState();
    state = {
      ...state,
      pieces: [
        { id: 'r-su', side: 'red', type: 'SU', spotKey: SPOT_BY_COORD.get('I1')!.key, hasMoved: false },
        { id: 'r-st', side: 'red', type: 'ST', spotKey: SPOT_BY_COORD.get('G11')!.key, hasMoved: true },
        { id: 'b-su', side: 'blue', type: 'SU', spotKey: SPOT_BY_COORD.get('I13')!.key, hasMoved: false },
        { id: 'b-st', side: 'blue', type: 'ST', spotKey: SPOT_BY_COORD.get('I11')!.key, hasMoved: true },
      ],
    };
    state = selectPiece(state, 'r-st');
    // Move to H12 (attack move, 1 step) puts I13 SU and I11 ST in range
    state = moveSelectedPiece(state, SPOT_BY_COORD.get('H12')!.key);
    expect(state.phase).toBe('POST_ATTACK_CAPTURE');
    state = endCurrentTurn(state);
    expect(state.turn).toBe('blue');
    expect(state.phase).toBe('IDLE');
  });

  it('Kristel AI generates valid moves for all 5 levels and finds 1-move Supremo wins', () => {
    const levels: KristelLevel[] = [1, 2, 3, 4, 5];
    for (const level of levels) {
      const state = createInitialGameState();
      const plan = chooseKristelPlan(state.pieces, 'red', level);
      expect(plan).not.toBeNull();
      const next = applyBotTurnPlan(state, plan!);
      expect(next.turn).toBe('blue');
    }

    // Immediate win detection
    let tacticalState = createInitialGameState();
    tacticalState = {
      ...tacticalState,
      turn: 'blue',
      pieces: [
        { id: 'b-su', side: 'blue', type: 'SU', spotKey: SPOT_BY_COORD.get('I13')!.key, hasMoved: false },
        { id: 'b-ch', side: 'blue', type: 'CH', spotKey: SPOT_BY_COORD.get('D6')!.key, hasMoved: true },
        { id: 'r-su', side: 'red', type: 'SU', spotKey: SPOT_BY_COORD.get('I1')!.key, hasMoved: false },
        { id: 'r-st', side: 'red', type: 'ST', spotKey: SPOT_BY_COORD.get('B2')!.key, hasMoved: false },
      ],
    };
    // D6 CH moves 2 steps to F4, which is range 3 from I1 SU (F4 -> G3 -> H2 -> I1)
    const winPlan = chooseKristelPlan(tacticalState.pieces, 'blue', 3);
    expect(winPlan).not.toBeNull();
    const afterWin = applyBotTurnPlan(tacticalState, winPlan!);
    expect(afterWin.result?.winner).toBe('blue');
    expect(afterWin.result?.reason).toBe('Supremo captured');
  });

  it('generates valid moves across all 6 AI personalities', () => {
    const state = createInitialGameState();
    for (const bot of BOT_ROSTER) {
      const plan = chooseBotPlan(state.pieces, 'red', bot.id);
      expect(plan).not.toBeNull();
      const next = applyBotTurnPlan(state, plan!);
      expect(next.turn).toBe('blue');
    }
  });

  it('computes EOS ranks, Elo updates, and tournament progression', () => {
    expect(getRankForRating(650).title).toBe('Steward');
    expect(getRankForRating(1200).title).toBe('Archer');
    expect(getRankForRating(1750).title).toBe('Supremo');
    expect(computeEloDelta(1200, 1200, 'win')).toBe(16);

    const event = createCustomTournament({
      title: 'Test Open',
      format: 'Swiss',
      minutes: 5,
      increment: 3,
      totalRounds: 3,
    });
    const withP1 = joinTournament(event, 'u1', 'Juan', 1200, 0);
    const withP2 = joinTournament(withP1, 'u2', 'Maria', 1220, 1);
    const started = startTournament(withP2);
    expect(started.status).toBe('active');
    expect(started.currentRound).toBe(1);
    expect(started.pairings.length).toBe(1);

    const pairing = started.pairings[0];
    const afterR1 = recordPairingResult(started, pairing.id, 'red', 'Supremo captured');
    const winner = afterR1.participants.find((p) => p.id === pairing.redId);
    expect(winner?.points).toBe(1);
    expect(afterR1.currentRound).toBe(2);
  });

  it('evaluates board advantage accurately for symmetric and tactical positions', () => {
    const initial = createInitialGameState();
    const startEval = evaluateBoardAdvantage(initial.pieces, 'red');
    expect(startEval.redPct).toBeGreaterThanOrEqual(40);
    expect(startEval.redPct).toBeLessThanOrEqual(65);

    const redWinningPieces: Piece[] = [
      { id: 'r-su', side: 'red', type: 'SU', spotKey: SPOT_BY_COORD.get('I1')!.key, hasMoved: false },
      { id: 'r-ch', side: 'red', type: 'CH', spotKey: SPOT_BY_COORD.get('G5')!.key, hasMoved: true },
      { id: 'r-vr', side: 'red', type: 'VR', spotKey: SPOT_BY_COORD.get('E3')!.key, hasMoved: true },
      { id: 'b-su', side: 'blue', type: 'SU', spotKey: SPOT_BY_COORD.get('I13')!.key, hasMoved: false },
    ];
    const redAhead = evaluateBoardAdvantage(redWinningPieces, 'red');
    expect(redAhead.redScore).toBeGreaterThan(2.5);
    expect(redAhead.redPct).toBeGreaterThan(68);
  });

  it('handles Swiss odd-player Byes, Buchholz tiebreakers, Knockout elimination, Ready Check & Chat', () => {
    let ev = createCustomTournament({
      title: '3-Player Swiss',
      format: 'Swiss',
      minutes: 5,
      increment: 3,
      totalRounds: 2,
    });
    ev = joinTournament(ev, 'p1', 'Rizal', 1400, 0);
    ev = joinTournament(ev, 'p2', 'Bonifacio', 1300, 1);
    ev = joinTournament(ev, 'p3', 'Luna', 1200, 2);

    ev = togglePlayerReady(ev, 'p1');
    expect(ev.readyPlayerIds).toContain('p1');

    ev = addTournamentChatMessage(ev, 'p1', 'Rizal', 'Good luck!');
    expect(ev.chat?.length).toBe(1);

    ev = removeTournamentParticipant(ev, 'p3');
    expect(ev.participants).toHaveLength(2);
    ev = joinTournament(ev, 'p3', 'Luna', 1200, 2);

    const started = startTournament(ev);
    expect(started.pairings).toHaveLength(1);
    const byePlayer = started.participants.find((p) => p.hadBye);
    expect(byePlayer?.points).toBe(1);

    const p1Id = started.pairings[0].redId;
    const afterR1 = recordPairingResult(started, started.pairings[0].id, 'red', 'Checkmate');
    const standings = computeBuchholzStandings(afterR1.participants, afterR1.pairings);
    expect(standings[0].buchholz).toBeTypeOf('number');
    expect(standings.some((s) => s.id === p1Id && s.wins === 1)).toBe(true);

    // Knockout format eliminates losers after Round 1
    let ko = createCustomTournament({
      title: '4-Player Knockout',
      format: 'Knockout',
      minutes: 3,
      increment: 2,
      totalRounds: 2,
    });
    ko = joinTournament(ko, 'a', 'A', 1400, 0);
    ko = joinTournament(ko, 'b', 'B', 1300, 1);
    ko = joinTournament(ko, 'c', 'C', 1200, 2);
    ko = joinTournament(ko, 'd', 'D', 1100, 3);
    let koStarted = startTournament(ko);
    expect(koStarted.pairings).toHaveLength(2);
    koStarted = recordPairingResult(koStarted, koStarted.pairings[0].id, 'red', 'Resign');
    koStarted = recordPairingResult(koStarted, koStarted.pairings[1].id, 'blue', 'Timeout');
    expect(koStarted.currentRound).toBe(2);
    const finals = koStarted.pairings.filter((p) => p.round === 2);
    expect(finals).toHaveLength(1);
  });

  it('ships at least 5 board+piece themes with darker-side first and valid puzzles/tutorials', () => {
    expect(BOARD_SKINS.length).toBeGreaterThanOrEqual(5);
    expect(getBoardSkin('emerald-ivory').firstSide.top).toBeTruthy();

    expect(EOS_PUZZLES.length).toBeGreaterThanOrEqual(5);
    for (const puz of EOS_PUZZLES) {
      const st = createPuzzleGameState(puz);
      expect(st.pieces.length).toBeGreaterThan(2);
      expect(puz.checkSolved(st)).toBe(false);
    }

    expect(GUIDED_TUTORIAL_TASKS.length).toBeGreaterThanOrEqual(4);
    for (const task of GUIDED_TUTORIAL_TASKS) {
      expect(task.pieces.length).toBeGreaterThan(2);
    }
  });
});
