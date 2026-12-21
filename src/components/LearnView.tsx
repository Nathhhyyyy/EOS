import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Play, RotateCcw } from 'lucide-react';
import {
  buildOccupancyMap,
  canCaptureFirst,
  getReachableMoves,
  getTargetsInRange,
  Piece,
  PIECE_DEFS,
  PIECE_ORDER,
  PieceType,
  SPOT_BY_COORD,
} from '../engine/eos';
import { EosBoard } from './EosBoard';
import { PieceStyle } from './PieceArt';
import { MiniPieceToken } from './RulesPanel';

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
  onStartPlay: () => void;
}> = ({ pieceStyle, onStartPlay }) => {
  const [selectedPiece, setSelectedPiece] = useState<PieceType>('SU');
  const [lessonIdx, setLessonIdx] = useState(0);
  const [stepIdx, setStepIdx] = useState(0);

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
            Learn Every Piece
          </h1>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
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
                <MiniPieceToken type={code} pieceStyle={pieceStyle} size={26} />
                <span>{d.name}</span>
              </button>
            );
          })}
        </div>

        <button
          onClick={onStartPlay}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '7px',
            background: 'var(--accent)',
            color: '#fff',
            border: 'none',
            borderRadius: '10px',
            padding: '9px 16px',
            fontWeight: 800,
            fontSize: '0.86rem',
          }}
        >
          <Play size={14} fill="currentColor" /> Play vs Kristel
        </button>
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
            interactive={false}
          />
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
      </div>
    </div>
  );
};
