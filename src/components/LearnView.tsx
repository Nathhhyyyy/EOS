import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eraser,
  GraduationCap,
  Grid,
  Lightbulb,
  Play,
  Puzzle,
  RotateCcw,
} from 'lucide-react';
import { BoardSkinId } from '../engine/boardThemes';
import {
  buildOccupancyMap,
  canCaptureFirst,
  canEndTurn,
  captureTargetPiece,
  createInitialGameState,
  endCurrentTurn,
  GameState,
  getActivePieceOptions,
  getReachableMoves,
  getTargetsInRange,
  moveSelectedPiece,
  Piece,
  PIECE_DEFS,
  PIECE_ORDER,
  PieceType,
  selectPiece,
  Side,
  SPOT_BY_COORD,
} from '../engine/eos';
import { evaluateBoardAdvantage } from '../engine/kristel';
import {
  createPuzzleGameState,
  createSandboxInitial,
  EOS_PUZZLES,
  GUIDED_TUTORIAL_TASKS,
} from '../engine/puzzles';
import { EosBoard } from './EosBoard';
import { PieceStyle } from './PieceArt';
import { MiniPieceToken } from './RulesPanel';

type AcademyTab = 'tutorial' | 'puzzles' | 'sandbox' | 'pieces';

interface LessonStep {
  caption: string;
  pieces: Piece[];
  selectedId: string | null;
  lastMove: { fromKey: number; toKey: number } | null;
  showAttack?: boolean;
  showAdvance?: boolean;
  showTargets?: boolean;
}

interface Lesson {
  title: string;
  steps: LessonStep[];
}

function makePiece(
  id: string,
  side: 'red' | 'blue',
  type: PieceType,
  coord: string,
  hasMoved = true
): Piece {
  const spot = SPOT_BY_COORD.get(coord);
  if (!spot) throw new Error(`Bad lesson coord ${coord}`);
  return { id, side, type, spotKey: spot.key, hasMoved };
}

function buildLessonsForPiece(type: PieceType): Lesson[] {
  const def = PIECE_DEFS[type];
  const isTwoStep = def.attackSteps.includes(2) && !def.attackSteps.includes(1);
  const atkTargetCoord = isTwoStep ? 'K9' : 'J8';
  const range = def.captureRange;

  const originCoord = 'I7';
  const originSpot = SPOT_BY_COORD.get(originCoord)!;
  const colNames = 'ABCDEFGHIJKLMNOPQ';
  const diagCoord = (dc: number, dr: number, dist: number) =>
    `${colNames[originSpot.col + dc * dist]}${originSpot.row + dr * dist}`;

  const enemyInRangeCoord = diagCoord(1, 1, range);
  const blockedDirCoord = diagCoord(-1, 1, range);
  const blockerCoord = range > 1 ? diagCoord(-1, 1, 1) : null;
  const tooFarCoord = range < 3 ? diagCoord(1, -1, range + 1) : diagCoord(1, -1, 1);

  const l5Target2 = isTwoStep
    ? `${colNames[6 - 1 * range]}${5 - 1 * range}`
    : `${colNames[7 - 1 * range]}${8 + 1 * range}`;

  const lessons: Lesson[] = [
    {
      title: `1. Meet the ${def.name}`,
      steps: [
        {
          caption: `${def.tagline} Worth ${def.points} ${def.points === 1 ? 'point' : 'points'}; each side has ${def.count}. The badge shows attack steps (${def.stepLabel}); the base dots show capture range (${def.captureRange}).`,
          pieces: [makePiece('demo-main', 'red', type, 'I7', false)],
          selectedId: 'demo-main',
          lastMove: null,
        },
      ],
    },
    {
      title: '2. Attack move',
      steps: [
        {
          caption: `Gold dots: every circle the ${def.name} can reach with an attack move (${def.stepLabel} ${def.stepLabel === '1' ? 'step' : 'steps'} along the lines). A move goes one diagonal step at a time and may bend (zigzag or L-shape).`,
          pieces: [
            makePiece('demo-main', 'red', type, 'I7', true),
            makePiece('ally-st', 'red', 'ST', 'J8', true),
          ],
          selectedId: 'demo-main',
          lastMove: null,
          showAttack: true,
        },
        {
          caption: `The ${def.name} lands on ${atkTargetCoord}. ${
            isTwoStep || type === 'SU'
              ? 'Notice it passed over the Steward on J8: moves may jump over pieces, and always end on an empty circle.'
              : 'Moves always end on an empty circle.'
          }`,
          pieces: [
            makePiece('demo-main', 'red', type, atkTargetCoord, true),
            makePiece('ally-st', 'red', 'ST', 'J8', true),
          ],
          selectedId: 'demo-main',
          lastMove: {
            fromKey: SPOT_BY_COORD.get('I7')!.key,
            toKey: SPOT_BY_COORD.get(atkTargetCoord)!.key,
          },
        },
      ],
    },
    {
      title: '3. Move, then capture',
      steps: [
        {
          caption: `The Blue Steward on ${diagCoord(1, 1, range)} is out of reach from ${isTwoStep ? 'G5' : 'H6'}. The ${def.name} first makes an attack move toward I7…`,
          pieces: [
            makePiece('demo-main', 'red', type, isTwoStep ? 'G5' : 'H6', true),
            makePiece('foe-st', 'blue', 'ST', enemyInRangeCoord, true),
          ],
          selectedId: 'demo-main',
          lastMove: null,
          showAttack: true,
        },
        {
          caption: `…and from I7 the Blue Steward is exactly ${range} ${range === 1 ? 'circle' : 'circles'} away in a straight diagonal, with nothing in between. Red ring: it can be captured.`,
          pieces: [
            makePiece('demo-main', 'red', type, 'I7', true),
            makePiece('foe-st', 'blue', 'ST', enemyInRangeCoord, true),
          ],
          selectedId: 'demo-main',
          lastMove: {
            fromKey: SPOT_BY_COORD.get(isTwoStep ? 'G5' : 'H6')!.key,
            toKey: SPOT_BY_COORD.get('I7')!.key,
          },
          showTargets: true,
        },
        {
          caption: `Captured! After an attack move the ${def.name} takes any enemy in range—several at once when multiple diagonals align.`,
          pieces: [makePiece('demo-main', 'red', type, 'I7', true)],
          selectedId: 'demo-main',
          lastMove: {
            fromKey: SPOT_BY_COORD.get(isTwoStep ? 'G5' : 'H6')!.key,
            toKey: SPOT_BY_COORD.get('I7')!.key,
          },
        },
      ],
    },
    {
      title: '4. Exact range',
      steps: [
        {
          caption: `Which Blue pieces can the ${def.name} capture from I7? Its capture range is exactly ${range} ${range === 1 ? 'circle' : 'circles'} along a clear straight diagonal.`,
          pieces: [
            makePiece('demo-main', 'red', type, 'I7', true),
            makePiece('foe-hit', 'blue', 'ST', enemyInRangeCoord, true),
            makePiece('foe-miss', 'blue', 'DE', tooFarCoord, true),
            ...(blockerCoord
              ? [
                  makePiece('blocker', 'red', 'ST', blockerCoord, true),
                  makePiece('foe-blocked', 'blue', 'MI', blockedDirCoord, true),
                ]
              : [makePiece('foe-zigzag', 'blue', 'MI', 'I9', true)]),
          ],
          selectedId: 'demo-main',
          lastMove: null,
          showTargets: true,
        },
        {
          caption: blockerCoord
            ? `Only enemies exactly ${range} circles away with nothing in between! The piece behind the Steward on ${blockerCoord} is shielded, and ${tooFarCoord} is at the wrong distance.`
            : `Only enemies exactly 1 circle away on a straight diagonal! Notice I9 (zigzag distance 2) is safe.`,
          pieces: [
            makePiece('demo-main', 'red', type, 'I7', true),
            makePiece('foe-hit', 'blue', 'ST', enemyInRangeCoord, true),
            makePiece('foe-miss', 'blue', 'DE', tooFarCoord, true),
            ...(blockerCoord
              ? [
                  makePiece('blocker', 'red', 'ST', blockerCoord, true),
                  makePiece('foe-blocked', 'blue', 'MI', blockedDirCoord, true),
                ]
              : [makePiece('foe-zigzag', 'blue', 'MI', 'I9', true)]),
          ],
          selectedId: 'demo-main',
          lastMove: null,
          showTargets: true,
        },
      ],
    },
    {
      title: '5. Capture, then move',
      steps: [
        {
          caption: `An enemy is already in range on ${enemyInRangeCoord}. The ${def.name} may capture first, without moving.`,
          pieces: [
            makePiece('demo-main', 'red', type, 'I7', true),
            makePiece('foe-first', 'blue', 'ST', enemyInRangeCoord, true),
            makePiece('foe-second', 'blue', 'DE', l5Target2, true),
          ],
          selectedId: 'demo-main',
          lastMove: null,
          showTargets: true,
        },
        {
          caption: `After capturing first, it must make its compulsory attack move (gold dots only; advance moves are locked).`,
          pieces: [
            makePiece('demo-main', 'red', type, 'I7', true),
            makePiece('foe-second', 'blue', 'DE', l5Target2, true),
          ],
          selectedId: 'demo-main',
          lastMove: null,
          showAttack: true,
        },
        {
          caption: `It lands on ${isTwoStep ? 'G5' : 'H8'}, and the Blue Deacon is now in range—capture, move, capture: two pieces in one turn!`,
          pieces: [
            makePiece('demo-main', 'red', type, isTwoStep ? 'G5' : 'H8', true),
            makePiece('foe-second', 'blue', 'DE', l5Target2, true),
          ],
          selectedId: 'demo-main',
          lastMove: {
            fromKey: SPOT_BY_COORD.get('I7')!.key,
            toKey: SPOT_BY_COORD.get(isTwoStep ? 'G5' : 'H8')!.key,
          },
          showTargets: true,
        },
      ],
    },
    {
      title: '6. Advance move',
      steps: [
        {
          caption: `Dashed rings: the advance move, for distances that are not attack steps. On a piece's first move it can advance up to 4 steps (${[1, 2, 3, 4].filter((d) => !def.attackSteps.includes(d)).join(', ')}).`,
          pieces: [makePiece('demo-main', 'red', type, 'I5', false)],
          selectedId: 'demo-main',
          lastMove: null,
          showAdvance: true,
        },
        {
          caption: `After its first move, it can advance up to 3 steps (${[1, 2, 3].filter((d) => !def.attackSteps.includes(d)).join(', ')}). An advance move never captures—use it to get into position quickly.`,
          pieces: [makePiece('demo-main', 'red', type, 'I9', true)],
          selectedId: 'demo-main',
          lastMove: {
            fromKey: SPOT_BY_COORD.get('I5')!.key,
            toKey: SPOT_BY_COORD.get('I9')!.key,
          },
          showAdvance: true,
        },
      ],
    },
  ];

  if (type === 'SU') {
    lessons.push({
      title: '7. Winning the game',
      steps: [
        {
          caption: `Capture the enemy Supremo and you win at once. Here Red's Supremo steps forward to H12…`,
          pieces: [
            makePiece('r-su', 'red', 'SU', 'G11', true),
            makePiece('b-su', 'blue', 'SU', 'I13', false),
            makePiece('b-st', 'blue', 'ST', 'B12', false),
          ],
          selectedId: 'r-su',
          lastMove: null,
          showAttack: true,
        },
        {
          caption: `…and the Blue Supremo is right next to it (red ring). Supremo captured: the game is over!`,
          pieces: [
            makePiece('r-su', 'red', 'SU', 'H12', true),
            makePiece('b-su', 'blue', 'SU', 'I13', false),
            makePiece('b-st', 'blue', 'ST', 'B12', false),
          ],
          selectedId: 'r-su',
          lastMove: {
            fromKey: SPOT_BY_COORD.get('G11')!.key,
            toKey: SPOT_BY_COORD.get('H12')!.key,
          },
          showTargets: true,
        },
        {
          caption: `Solitude: a side left with only its Supremo loses too! Keep pieces around yours.`,
          pieces: [
            makePiece('r-su', 'red', 'SU', 'I5', true),
            makePiece('r-st', 'red', 'ST', 'H6', true),
            makePiece('b-su', 'blue', 'SU', 'I13', false),
          ],
          selectedId: null,
          lastMove: null,
        },
      ],
    });
  }

  return lessons;
}

export const LearnView: React.FC<{
  pieceStyle: PieceStyle;
  boardSkin?: BoardSkinId;
  onStartPlay: () => void;
}> = ({ pieceStyle, boardSkin = 'classic', onStartPlay }) => {
  const [academyTab, setAcademyTab] = useState<AcademyTab>('tutorial');

  // 1. Piece Guide state
  const [selectedPiece, setSelectedPiece] = useState<PieceType>('SU');
  const [lessonIdx, setLessonIdx] = useState(0);
  const [stepIdx, setStepIdx] = useState(0);

  // 2. Guided Interactive Tutorial state
  const [tutIdx, setTutIdx] = useState(0);
  const [tutState, setTutState] = useState<GameState>(() => ({
    ...createInitialGameState(),
    pieces: GUIDED_TUTORIAL_TASKS[0].pieces.map((x) => ({ ...x })),
    turn: GUIDED_TUTORIAL_TASKS[0].turn,
  }));
  const [tutHint, setTutHint] = useState(false);

  // 3. Tactical Puzzles state
  const [puzzleIdx, setPuzzleIdx] = useState(0);
  const [puzzleState, setPuzzleState] = useState<GameState>(() =>
    createPuzzleGameState(EOS_PUZZLES[0])
  );
  const [puzzleHint, setPuzzleHint] = useState(false);
  const [solvedIds, setSolvedIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('eos_solved_puzzles');
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  // 4. Sandbox Editor state
  const [sandboxMode, setSandboxMode] = useState<'edit' | 'play'>('edit');
  const [brushSide, setBrushSide] = useState<Side | 'erase'>('red');
  const [brushType, setBrushType] = useState<PieceType>('CH');
  const [sandboxState, setSandboxState] = useState<GameState>(() => ({
    ...createInitialGameState(),
    pieces: createSandboxInitial(),
  }));

  const lessons = useMemo(() => buildLessonsForPiece(selectedPiece), [selectedPiece]);
  const currentLesson = lessons[lessonIdx] ?? lessons[0];
  const currentStep = currentLesson.steps[stepIdx] ?? currentLesson.steps[0];

  const overlays = useMemo(() => {
    const attackKeys = new Set<number>();
    const advanceKeys = new Set<number>();
    const capturableTargetIds = new Set<string>();

    if (currentStep.selectedId) {
      const piece = currentStep.pieces.find((p) => p.id === currentStep.selectedId);
      if (piece) {
        const occ = buildOccupancyMap(currentStep.pieces);
        const reach = getReachableMoves(occ, piece);
        if (currentStep.showAttack) reach.attackKeys.forEach((k) => attackKeys.add(k));
        if (currentStep.showAdvance) reach.advanceKeys.forEach((k) => advanceKeys.add(k));
        if (currentStep.showTargets) {
          getTargetsInRange(occ, piece)
            .filter((t) => canCaptureFirst(currentStep.pieces, piece, t))
            .forEach((t) => capturableTargetIds.add(t.id));
        }
      }
    }
    return { attackKeys, advanceKeys, capturableTargetIds };
  }, [currentStep]);

  const handlePieceChange = (code: PieceType) => {
    setSelectedPiece(code);
    setLessonIdx(0);
    setStepIdx(0);
  };

  const handleLessonChange = (idx: number) => {
    setLessonIdx(idx);
    setStepIdx(0);
  };

  const goNextStep = () => {
    if (stepIdx < currentLesson.steps.length - 1) {
      setStepIdx(stepIdx + 1);
    } else if (lessonIdx < lessons.length - 1) {
      setLessonIdx(lessonIdx + 1);
      setStepIdx(0);
    }
  };

  const goPrevStep = () => {
    if (stepIdx > 0) {
      setStepIdx(stepIdx - 1);
    } else if (lessonIdx > 0) {
      const prevLesson = lessons[lessonIdx - 1];
      setLessonIdx(lessonIdx - 1);
      setStepIdx(prevLesson.steps.length - 1);
    }
  };

  const totalSteps = lessons.reduce((sum, l) => sum + l.steps.length, 0);
  const completedSteps =
    lessons.slice(0, lessonIdx).reduce((sum, l) => sum + l.steps.length, 0) + stepIdx + 1;
  const progressPct = Math.round((completedSteps / totalSteps) * 100);

  const atStart = lessonIdx === 0 && stepIdx === 0;
  const atEnd =
    lessonIdx === lessons.length - 1 && stepIdx === currentLesson.steps.length - 1;

  const activeTut = GUIDED_TUTORIAL_TASKS[tutIdx] ?? GUIDED_TUTORIAL_TASKS[0];
  const tutDone = activeTut.checkDone(tutState);
  const tutOptions = useMemo(() => getActivePieceOptions(tutState), [tutState]);

  const activePuzzle = EOS_PUZZLES[puzzleIdx] ?? EOS_PUZZLES[0];
  const puzzleSolved = activePuzzle.checkSolved(puzzleState);
  const puzzleOptions = useMemo(() => getActivePieceOptions(puzzleState), [puzzleState]);

  const sandboxOptions = useMemo(() => getActivePieceOptions(sandboxState), [sandboxState]);
  const sandboxEval = useMemo(
    () => evaluateBoardAdvantage(sandboxState.pieces, sandboxState.turn),
    [sandboxState.pieces, sandboxState.turn]
  );

  const loadTutorial = (idx: number) => {
    const t = GUIDED_TUTORIAL_TASKS[idx];
    setTutIdx(idx);
    setTutHint(false);
    setTutState({
      ...createInitialGameState(),
      pieces: t.pieces.map((x) => ({ ...x })),
      turn: t.turn,
    });
  };

  const loadPuzzle = (idx: number) => {
    const pz = EOS_PUZZLES[idx];
    setPuzzleIdx(idx);
    setPuzzleHint(false);
    setPuzzleState(createPuzzleGameState(pz));
  };

  const markPuzzleSolved = (id: string) => {
    setSolvedIds((prev) => {
      if (prev.includes(id)) return prev;
      const next = [...prev, id];
      try {
        localStorage.setItem('eos_solved_puzzles', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const handleSandboxSpotClick = (spotKey: number) => {
    if (sandboxMode !== 'edit') return;
    setSandboxState((prev) => {
      const existing = prev.pieces.find((x) => x.spotKey === spotKey);
      if (brushSide === 'erase' || existing) {
        return {
          ...prev,
          pieces: prev.pieces.filter((x) => x.spotKey !== spotKey),
          result: null,
        };
      }
      const nextPiece: Piece = {
        id: `sb-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        side: brushSide,
        type: brushType,
        spotKey,
        hasMoved: true,
      };
      return {
        ...prev,
        pieces: [...prev.pieces, nextPiece],
        result: null,
      };
    });
  };

  return (
    <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '14px 16px 40px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
      <div
        className="eos-glass"
        style={{
          borderRadius: '16px',
          padding: '12px 16px',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
        }}
      >
        <div>
          <div className="mono" style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--gold)', letterSpacing: '0.08em' }}>
            EOS ACADEMY
          </div>
          <h1 style={{ margin: '2px 0 0', fontSize: '1.18rem', fontWeight: 900 }}>
            Learn, Puzzles &amp; Sandbox
          </h1>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
          {(
            [
              { id: 'tutorial', label: 'Guided Tutorial', icon: <GraduationCap size={14} /> },
              { id: 'puzzles', label: `Puzzles (${solvedIds.length}/${EOS_PUZZLES.length})`, icon: <Puzzle size={14} /> },
              { id: 'sandbox', label: 'Board Sandbox', icon: <Grid size={14} /> },
              { id: 'pieces', label: 'Piece Guide', icon: <BookOpen size={14} /> },
            ] as const
          ).map((t) => {
            const active = academyTab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setAcademyTab(t.id)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '8px 12px',
                  borderRadius: '10px',
                  border: active ? '1.5px solid var(--emerald-bright)' : '1px solid var(--border)',
                  background: active ? 'var(--emerald-soft)' : 'var(--bg-elev)',
                  color: active ? 'var(--emerald-bright)' : 'var(--text)',
                  fontWeight: active ? 800 : 600,
                  fontSize: '0.82rem',
                }}
              >
                {t.icon} {t.label}
              </button>
            );
          })}
        </div>

        <button
          onClick={onStartPlay}
          className="eos-cta-primary"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '7px',
            borderRadius: '10px',
            padding: '9px 16px',
            fontWeight: 800,
            fontSize: '0.86rem',
          }}
        >
          <Play size={14} fill="currentColor" /> Play Online
        </button>
      </div>

      {/* TAB 1: INTERACTIVE GUIDED TUTORIAL */}
      {academyTab === 'tutorial' && (
        <div className="eos-learn-grid">
          <div className="eos-glass" style={{ borderRadius: '18px', padding: '12px' }}>
            <EosBoard
              pieces={tutState.pieces}
              selectedPieceId={tutState.selectedPieceId}
              lastMove={tutState.lastMove}
              attackKeys={tutOptions.attackKeys}
              advanceKeys={tutOptions.advanceKeys}
              capturableTargetIds={tutOptions.capturableTargetIds}
              pieceStyle={pieceStyle}
              boardSkin={boardSkin}
              interactive={!tutDone}
              turnSide={tutState.turn}
              onSelectPiece={(id) => setTutState((prev) => selectPiece(prev, id))}
              onMoveToSpot={(key) => setTutState((prev) => moveSelectedPiece(prev, key))}
              onCaptureTarget={(id) => setTutState((prev) => captureTargetPiece(prev, id))}
              onDeselect={() => setTutState((prev) => selectPiece(prev, null))}
            />
          </div>

          <div className="eos-glass" style={{ borderRadius: '18px', padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              {GUIDED_TUTORIAL_TASKS.map((t, i) => (
                <button
                  key={t.id}
                  onClick={() => loadTutorial(i)}
                  className="mono"
                  style={{
                    padding: '6px 10px',
                    borderRadius: '8px',
                    border: tutIdx === i ? '1.5px solid var(--emerald-bright)' : '1px solid var(--border)',
                    background: tutIdx === i ? 'var(--emerald-soft)' : 'var(--bg-elev)',
                    color: 'var(--text)',
                    fontSize: '0.75rem',
                    fontWeight: 700,
                  }}
                >
                  Step {i + 1}
                </button>
              ))}
            </div>

            <div style={{ fontWeight: 800, fontSize: '1rem' }}>{activeTut.title}</div>
            <p style={{ margin: 0, fontSize: '0.88rem', lineHeight: 1.55, color: 'var(--text-muted)' }}>
              {activeTut.instruction}
            </p>

            {tutDone && (
              <div style={{ padding: '10px 12px', borderRadius: '10px', background: 'var(--emerald-soft)', border: '1px solid var(--emerald-bright)', color: 'var(--emerald-bright)', fontWeight: 700, fontSize: '0.84rem', display: 'flex', alignItems: 'center', gap: '7px' }}>
                <CheckCircle2 size={16} /> Nice! Rule completed.
              </div>
            )}

            {tutHint && (
              <div style={{ padding: '10px 12px', borderRadius: '10px', background: 'var(--gold-soft)', fontSize: '0.8rem', color: 'var(--gold)' }}>
                {activeTut.hint}
              </div>
            )}

            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <button onClick={() => loadTutorial(tutIdx)} className="eos-pill-btn" style={{ padding: '8px 12px', fontSize: '0.8rem' }}>
                <RotateCcw size={13} /> Reset
              </button>
              <button onClick={() => setTutHint((v) => !v)} className="eos-pill-btn" style={{ padding: '8px 12px', fontSize: '0.8rem', color: 'var(--gold)' }}>
                <Lightbulb size={13} /> Hint
              </button>
              {canEndTurn(tutState) && (
                <button
                  onClick={() => setTutState((prev) => endCurrentTurn(prev))}
                  className="eos-cta-primary"
                  style={{ borderRadius: '9px', padding: '8px 14px', fontSize: '0.82rem', fontWeight: 700 }}
                >
                  End Turn
                </button>
              )}
              {tutDone && tutIdx < GUIDED_TUTORIAL_TASKS.length - 1 && (
                <button
                  onClick={() => loadTutorial(tutIdx + 1)}
                  className="eos-cta-primary"
                  style={{ borderRadius: '9px', padding: '8px 14px', fontSize: '0.82rem', fontWeight: 700 }}
                >
                  Next Step →
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: TACTICAL PUZZLES */}
      {academyTab === 'puzzles' && (
        <div className="eos-learn-grid">
          <div className="eos-glass" style={{ borderRadius: '18px', padding: '12px' }}>
            <EosBoard
              pieces={puzzleState.pieces}
              selectedPieceId={puzzleState.selectedPieceId}
              lastMove={puzzleState.lastMove}
              attackKeys={puzzleOptions.attackKeys}
              advanceKeys={puzzleOptions.advanceKeys}
              capturableTargetIds={puzzleOptions.capturableTargetIds}
              pieceStyle={pieceStyle}
              boardSkin={boardSkin}
              interactive={!puzzleSolved && !puzzleState.result}
              turnSide={puzzleState.turn}
              onSelectPiece={(id) => setPuzzleState((prev) => selectPiece(prev, id))}
              onMoveToSpot={(key) => {
                setPuzzleState((prev) => {
                  const next = moveSelectedPiece(prev, key);
                  if (activePuzzle.checkSolved(next)) markPuzzleSolved(activePuzzle.id);
                  return next;
                });
              }}
              onCaptureTarget={(id) => {
                setPuzzleState((prev) => {
                  const next = captureTargetPiece(prev, id);
                  if (activePuzzle.checkSolved(next)) markPuzzleSolved(activePuzzle.id);
                  return next;
                });
              }}
              onDeselect={() => setPuzzleState((prev) => selectPiece(prev, null))}
            />
          </div>

          <div className="eos-glass" style={{ borderRadius: '18px', padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {EOS_PUZZLES.map((pz, i) => {
                const isSolved = solvedIds.includes(pz.id);
                const active = puzzleIdx === i;
                return (
                  <button
                    key={pz.id}
                    onClick={() => loadPuzzle(i)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '8px 11px',
                      borderRadius: '10px',
                      border: active ? '1.5px solid var(--emerald-bright)' : '1px solid var(--border)',
                      background: active ? 'var(--emerald-soft)' : 'var(--bg-elev)',
                      color: 'var(--text)',
                      fontSize: '0.8rem',
                      fontWeight: active ? 800 : 600,
                      textAlign: 'left',
                    }}
                  >
                    <span>{pz.title}</span>
                    <span className="mono" style={{ fontSize: '0.68rem', color: isSolved ? 'var(--emerald-bright)' : 'var(--text-muted)' }}>
                      {isSolved ? 'SOLVED ✓' : pz.difficulty}
                    </span>
                  </button>
                );
              })}
            </div>

            <div style={{ padding: '12px', borderRadius: '12px', background: 'var(--bg-elev)', border: '1px solid var(--border)' }}>
              <div className="mono" style={{ fontSize: '0.7rem', color: 'var(--gold)', fontWeight: 700, marginBottom: '4px' }}>
                {activePuzzle.difficulty.toUpperCase()} · RED TO MOVE
              </div>
              <p style={{ margin: 0, fontSize: '0.86rem', lineHeight: 1.5 }}>{activePuzzle.objective}</p>
            </div>

            {puzzleSolved && (
              <div style={{ padding: '10px 12px', borderRadius: '10px', background: 'var(--emerald-soft)', border: '1px solid var(--emerald-bright)', color: 'var(--emerald-bright)', fontWeight: 800, fontSize: '0.84rem', display: 'flex', alignItems: 'center', gap: '7px' }}>
                <CheckCircle2 size={16} /> Puzzle Solved!
              </div>
            )}

            {!puzzleSolved && puzzleState.turn === 'blue' && (
              <div style={{ padding: '9px 12px', borderRadius: '10px', background: 'rgba(214, 56, 66, 0.16)', color: '#fecaca', fontSize: '0.8rem' }}>
                Not quite—reset and try another sequence!
              </div>
            )}

            {puzzleHint && (
              <div style={{ padding: '10px 12px', borderRadius: '10px', background: 'var(--gold-soft)', color: 'var(--gold)', fontSize: '0.8rem' }}>
                {activePuzzle.hint}
              </div>
            )}

            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <button onClick={() => loadPuzzle(puzzleIdx)} className="eos-pill-btn" style={{ padding: '8px 12px', fontSize: '0.8rem' }}>
                <RotateCcw size={13} /> Retry
              </button>
              <button onClick={() => setPuzzleHint((v) => !v)} className="eos-pill-btn" style={{ padding: '8px 12px', fontSize: '0.8rem', color: 'var(--gold)' }}>
                <Lightbulb size={13} /> Hint
              </button>
              {puzzleSolved && puzzleIdx < EOS_PUZZLES.length - 1 && (
                <button
                  onClick={() => loadPuzzle(puzzleIdx + 1)}
                  className="eos-cta-primary"
                  style={{ borderRadius: '9px', padding: '8px 14px', fontSize: '0.82rem', fontWeight: 700 }}
                >
                  Next Puzzle →
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: BOARD SANDBOX / POSITION EDITOR */}
      {academyTab === 'sandbox' && (
        <div className="eos-learn-grid">
          <div className="eos-glass" style={{ borderRadius: '18px', padding: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px', padding: '0 4px' }}>
              <span className="mono" style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                Tactical Eval: <strong style={{ color: 'var(--emerald-bright)' }}>{sandboxEval.label}</strong>
              </span>
              <span className="mono" style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                {sandboxState.turn.toUpperCase()} to move
              </span>
            </div>
            <div style={{ height: '5px', borderRadius: '999px', overflow: 'hidden', background: '#2c4fa8', display: 'flex', marginBottom: '8px' }}>
              <div style={{ width: `${sandboxEval.redPct}%`, background: '#b91c2c', transition: 'width 260ms ease' }} />
            </div>
            <EosBoard
              pieces={sandboxState.pieces}
              selectedPieceId={sandboxMode === 'play' ? sandboxState.selectedPieceId : null}
              lastMove={sandboxState.lastMove}
              attackKeys={sandboxMode === 'play' ? sandboxOptions.attackKeys : new Set()}
              advanceKeys={sandboxMode === 'play' ? sandboxOptions.advanceKeys : new Set()}
              capturableTargetIds={sandboxMode === 'play' ? sandboxOptions.capturableTargetIds : new Set()}
              pieceStyle={pieceStyle}
              boardSkin={boardSkin}
              interactive={true}
              turnSide={sandboxState.turn}
              onClickSpot={sandboxMode === 'edit' ? handleSandboxSpotClick : undefined}
              onSelectPiece={
                sandboxMode === 'play'
                  ? (id) => setSandboxState((prev) => selectPiece(prev, id))
                  : (id) => {
                      if (brushSide === 'erase') {
                        setSandboxState((prev) => ({
                          ...prev,
                          pieces: prev.pieces.filter((x) => x.id !== id),
                        }));
                      }
                    }
              }
              onMoveToSpot={(key) =>
                setSandboxState((prev) => moveSelectedPiece(prev, key))
              }
              onCaptureTarget={(id) =>
                setSandboxState((prev) => captureTargetPiece(prev, id))
              }
              onDeselect={() =>
                setSandboxState((prev) => selectPiece(prev, null))
              }
            />
          </div>

          <div className="eos-glass" style={{ borderRadius: '18px', padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
              <button
                onClick={() => setSandboxMode('edit')}
                style={{
                  padding: '9px',
                  borderRadius: '10px',
                  border: sandboxMode === 'edit' ? '1.5px solid var(--emerald-bright)' : '1px solid var(--border)',
                  background: sandboxMode === 'edit' ? 'var(--emerald-soft)' : 'var(--bg-elev)',
                  color: 'var(--text)',
                  fontWeight: 700,
                  fontSize: '0.82rem',
                }}
              >
                Place Pieces
              </button>
              <button
                onClick={() => setSandboxMode('play')}
                style={{
                  padding: '9px',
                  borderRadius: '10px',
                  border: sandboxMode === 'play' ? '1.5px solid var(--emerald-bright)' : '1px solid var(--border)',
                  background: sandboxMode === 'play' ? 'var(--emerald-soft)' : 'var(--bg-elev)',
                  color: 'var(--text)',
                  fontWeight: 700,
                  fontSize: '0.82rem',
                }}
              >
                Test Moves
              </button>
            </div>

            {sandboxMode === 'edit' ? (
              <>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '6px' }}>
                  {(
                    [
                      { id: 'red', label: '1st (Dark)' },
                      { id: 'blue', label: '2nd (Light)' },
                      { id: 'erase', label: 'Erase' },
                    ] as const
                  ).map((s) => (
                    <button
                      key={s.id}
                      onClick={() => setBrushSide(s.id)}
                      className="eos-pill-btn"
                      style={{
                        padding: '8px 6px',
                        fontSize: '0.76rem',
                        borderColor: brushSide === s.id ? 'var(--gold)' : undefined,
                        background: brushSide === s.id ? 'var(--gold-soft)' : undefined,
                      }}
                    >
                      {s.id === 'erase' && <Eraser size={13} />} {s.label}
                    </button>
                  ))}
                </div>

                {brushSide !== 'erase' && (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '6px' }}>
                    {PIECE_ORDER.map((code) => (
                      <button
                        key={code}
                        onClick={() => setBrushType(code)}
                        className="eos-pill-btn"
                        style={{
                          flexDirection: 'column',
                          padding: '6px 4px',
                          fontSize: '0.7rem',
                          borderColor: brushType === code ? 'var(--emerald-bright)' : undefined,
                          background: brushType === code ? 'var(--emerald-soft)' : undefined,
                        }}
                      >
                        <MiniPieceToken type={code} side={brushSide} pieceStyle={pieceStyle} boardSkin={boardSkin} size={24} />
                        {code}
                      </button>
                    ))}
                  </div>
                )}

                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                  Tap any empty circle to place a piece, or tap an existing piece / Erase to remove it.
                </div>
              </>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                  Play both sides freely to test lines, bends, and capture chains.
                </div>
                {canEndTurn(sandboxState) && (
                  <button
                    onClick={() => setSandboxState((prev) => endCurrentTurn(prev))}
                    className="eos-cta-primary"
                    style={{ borderRadius: '9px', padding: '9px', fontWeight: 700, fontSize: '0.84rem' }}
                  >
                    End Turn
                  </button>
                )}
              </div>
            )}

            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              <button
                onClick={() =>
                  setSandboxState((prev) => ({
                    ...prev,
                    turn: prev.turn === 'red' ? 'blue' : 'red',
                    selectedPieceId: null,
                    phase: 'IDLE',
                  }))
                }
                className="eos-pill-btn"
                style={{ padding: '7px 11px', fontSize: '0.76rem' }}
              >
                Turn: {sandboxState.turn === 'red' ? '1st (Dark)' : '2nd (Light)'}
              </button>
              <button
                onClick={() =>
                  setSandboxState({
                    ...createInitialGameState(),
                    pieces: createSandboxInitial(),
                  })
                }
                className="eos-pill-btn"
                style={{ padding: '7px 11px', fontSize: '0.76rem' }}
              >
                <RotateCcw size={12} /> Standard Setup
              </button>
              <button
                onClick={() =>
                  setSandboxState({
                    ...createInitialGameState(),
                    pieces: [],
                  })
                }
                className="eos-pill-btn"
                style={{ padding: '7px 11px', fontSize: '0.76rem' }}
              >
                Clear Board
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: PIECE GUIDE */}
      {academyTab === 'pieces' && (
        <>
          <div className="eos-glass" style={{ borderRadius: '14px', padding: '10px 12px', display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
            {PIECE_ORDER.map((code) => {
              const d = PIECE_DEFS[code];
              const active = code === selectedPiece;
              return (
                <button
                  key={code}
                  onClick={() => handlePieceChange(code)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '7px',
                    padding: '5px 11px 5px 7px',
                    borderRadius: '10px',
                    border: active ? '1.5px solid var(--gold)' : '1px solid var(--border)',
                    background: active ? 'var(--gold-soft)' : 'var(--bg-elev)',
                    color: 'var(--text)',
                    fontWeight: active ? 800 : 600,
                    fontSize: '0.82rem',
                  }}
                >
                  <MiniPieceToken type={code} pieceStyle={pieceStyle} boardSkin={boardSkin} size={26} />
                  <span>{d.name}</span>
                </button>
              );
            })}
          </div>

          <div className="eos-learn-grid">
            <div className="eos-glass" style={{ borderRadius: '18px', padding: '12px' }}>
              <EosBoard
                pieces={currentStep.pieces}
                selectedPieceId={currentStep.selectedId}
                lastMove={currentStep.lastMove}
                attackKeys={overlays.attackKeys}
                advanceKeys={overlays.advanceKeys}
                capturableTargetIds={overlays.capturableTargetIds}
                pieceStyle={pieceStyle}
                boardSkin={boardSkin}
                interactive={false}
              />
            </div>
        </div>

        <div
          className="eos-glass"
          style={{
            borderRadius: '18px',
            padding: '16px',
            display: 'flex',
            flexDirection: 'column',
            gap: '14px',
          }}
        >
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
              <span style={{ fontWeight: 800, fontSize: '0.96rem' }}>
                {PIECE_DEFS[selectedPiece].name} Lessons
              </span>
              <span className="mono" style={{ fontSize: '0.74rem', color: 'var(--gold)', fontWeight: 700 }}>
                {completedSteps}/{totalSteps}
              </span>
            </div>
            <div style={{ height: '6px', borderRadius: '999px', background: 'var(--bg-elev)', overflow: 'hidden' }}>
              <div
                style={{
                  width: `${progressPct}%`,
                  height: '100%',
                  background: 'linear-gradient(90deg, var(--accent), var(--gold))',
                  transition: 'width 200ms ease',
                }}
              />
            </div>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
            {lessons.map((l, idx) => (
              <button
                key={l.title}
                onClick={() => handleLessonChange(idx)}
                style={{
                  padding: '6px 10px',
                  borderRadius: '9px',
                  border: idx === lessonIdx ? '1.5px solid var(--gold)' : '1px solid var(--border)',
                  background: idx === lessonIdx ? 'var(--emerald-soft)' : 'var(--bg-elev)',
                  color: 'var(--text)',
                  fontSize: '0.76rem',
                  fontWeight: idx === lessonIdx ? 700 : 500,
                }}
              >
                {l.title}
              </button>
            ))}
          </div>

          <div
            style={{
              background: 'var(--bg-elev)',
              border: '1px solid var(--border)',
              borderRadius: '14px',
              padding: '15px',
              minHeight: '145px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: '14px',
            }}
          >
            <div>
              <div className="mono" style={{ fontSize: '0.72rem', color: 'var(--gold)', fontWeight: 700, marginBottom: '6px' }}>
                {currentLesson.title} · Step {stepIdx + 1} of {currentLesson.steps.length}
              </div>
              <p style={{ margin: 0, fontSize: '0.92rem', lineHeight: 1.56 }}>{currentStep.caption}</p>
            </div>

            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              <button
                onClick={goPrevStep}
                disabled={atStart}
                className="eos-pill-btn"
                style={{ padding: '8px 13px', fontSize: '0.82rem', opacity: atStart ? 0.45 : 1 }}
              >
                <ChevronLeft size={15} /> Back
              </button>
              <button
                onClick={goNextStep}
                disabled={atEnd}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  padding: '8px 16px',
                  borderRadius: '10px',
                  border: 'none',
                  background: atEnd ? 'var(--bg-card)' : 'var(--accent)',
                  color: '#fff',
                  fontWeight: 800,
                  fontSize: '0.84rem',
                  opacity: atEnd ? 0.45 : 1,
                }}
              >
                Next <ChevronRight size={15} />
              </button>
              <button
                onClick={() => {
                  setLessonIdx(0);
                  setStepIdx(0);
                }}
                title="Restart piece lessons"
                style={{
                  marginLeft: 'auto',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  padding: '7px 10px',
                  borderRadius: '9px',
                  border: '1px solid var(--border)',
                  background: 'transparent',
                  color: 'var(--text-muted)',
                  fontSize: '0.78rem',
                }}
              >
                <RotateCcw size={13} /> Reset
              </button>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px', fontSize: '0.74rem', color: 'var(--text-muted)' }}>
            <div style={{ padding: '8px', borderRadius: '10px', background: 'var(--bg-elev)', border: '1px solid var(--border)', textAlign: 'center' }}>
              <span style={{ display: 'inline-block', width: '10px', height: '10px', borderRadius: '999px', background: '#d9a21b', marginBottom: '4px' }} />
              <div style={{ fontWeight: 700, color: 'var(--text)' }}>Attack</div>
              <div>Exact steps</div>
            </div>
            <div style={{ padding: '8px', borderRadius: '10px', background: 'var(--bg-elev)', border: '1px solid var(--border)', textAlign: 'center' }}>
              <span style={{ display: 'inline-block', width: '10px', height: '10px', borderRadius: '999px', border: '2px dashed #0f6a3b', marginBottom: '4px' }} />
              <div style={{ fontWeight: 700, color: 'var(--text)' }}>Advance</div>
              <div>No capture</div>
            </div>
            <div style={{ padding: '8px', borderRadius: '10px', background: 'var(--bg-elev)', border: '1px solid var(--border)', textAlign: 'center' }}>
              <span style={{ display: 'inline-block', width: '10px', height: '10px', borderRadius: '999px', border: '2px solid #ff2e3a', marginBottom: '4px' }} />
              <div style={{ fontWeight: 700, color: 'var(--text)' }}>Capture</div>
              <div>Clear line</div>
            </div>
          </div>
        </div>
        </>
      )}
    </div>
  );
};
