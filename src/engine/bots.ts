import {
  buildOccupancyMap,
  evaluateBoardEndCondition,
  opponentOf,
  Piece,
  PIECE_DEFS,
  Side,
  SPOT_BY_KEY,
} from './eos';
import {
  BotTurnPlan,
  chooseKristelPlan,
  generateTurnPlans,
  KristelLevel,
} from './kristel';

export type BotId = 'tala' | 'marco' | 'kristel' | 'sinta' | 'rafael' | 'datu';

export interface BotProfile {
  id: BotId;
  name: string;
  title: string;
  rankLabel: string;
  rating: number;
  baseLevel: KristelLevel;
  tagline: string;
  playstyle: string;
  accentColor: string;
  aggression: number; // bonus for captures & forward advance
  rangeBias: number; // bonus for long-range pieces (AR/CH/VR/DE)
  safetyBias: number; // bonus for keeping Supremo sheltered
  remarks: Record<'start' | 'capture' | 'multi-capture' | 'win' | 'loss' | 'draw', string>;
}

export const BOT_ROSTER: BotProfile[] = [
  {
    id: 'tala',
    name: 'Tala',
    title: 'Curious Beginner',
    rankLabel: 'Minister',
    rating: 740,
    baseLevel: 1,
    tagline: 'Playful Steward advances and gentle diagonal hops.',
    playstyle: 'Relaxed · Forgiving',
    accentColor: '#34d399',
    aggression: 0.9,
    rangeBias: 0.8,
    safetyBias: 0.7,
    remarks: {
      start: "Hi! I'm Tala—let's have a fun, relaxed match!",
      capture: 'Ooh, got one! Did you see that diagonal?',
      'multi-capture': 'Whoa, two in one turn! Even I surprised myself!',
      win: 'Yay, good game! Want to play another one?',
      loss: 'Nice moves! You taught me a lot there.',
      draw: 'A friendly draw! Let’s rematch anytime.',
    },
  },
  {
    id: 'marco',
    name: 'Marco',
    title: 'Street Tactician',
    rankLabel: 'Deacon',
    rating: 980,
    baseLevel: 2,
    tagline: 'Loves bold forward pushes and sharp early skirmishes.',
    playstyle: 'Aggressive · Fast',
    accentColor: '#fb923c',
    aggression: 1.45,
    rangeBias: 1.0,
    safetyBias: 0.85,
    remarks: {
      start: "I'm Marco. Don't blink—I push hard from move one!",
      capture: 'Boom! Right down the diagonal lane.',
      'multi-capture': 'Double strike! Never leave pieces lined up against me.',
      win: 'Pressure wins games. Ready for a rematch?',
      loss: 'Whoa, sharp counterattack! Respect.',
      draw: 'Fair enough—nobody backed down!',
    },
  },
  {
    id: 'kristel',
    name: 'Kristel',
    title: 'Club Tactician',
    rankLabel: 'Archer',
    rating: 1280,
    baseLevel: 3,
    tagline: 'Flagship EOS tactician with adjustable strength (Lv.1–5).',
    playstyle: 'Balanced · Tactical',
    accentColor: '#60a5fa',
    aggression: 1.15,
    rangeBias: 1.15,
    safetyBias: 1.2,
    remarks: {
      start: "Hi! I'm Kristel. Watch the straight diagonals and guard your Supremo!",
      capture: 'Clean shot along the diagonal.',
      'multi-capture': 'Capture, move, capture — chaining strikes in one turn!',
      win: 'Good game! Want a rematch, or try adjusting my difficulty?',
      loss: 'Well played! You outmaneuvered me on the diagonals.',
      draw: 'A balanced tactical battle — draw agreed!',
    },
  },
  {
    id: 'sinta',
    name: 'Sinta',
    title: 'Fortress Strategist',
    rankLabel: 'Viceroy',
    rating: 1460,
    baseLevel: 4,
    tagline: 'Protects her Supremo tightly and punishes overextended lines.',
    playstyle: 'Defensive · Solid',
    accentColor: '#c084fc',
    aggression: 0.95,
    rangeBias: 1.1,
    safetyBias: 1.55,
    remarks: {
      start: "I'm Sinta. Patience wins—try breaking through my guard.",
      capture: 'You stepped right into my defensive net.',
      'multi-capture': 'Precision over haste—two pieces cleared.',
      win: 'My fortress held firm. Care to try another angle?',
      loss: 'Impressive breakthrough! You cracked my defense.',
      draw: 'Neither fortress gave way—well contested!',
    },
  },
  {
    id: 'rafael',
    name: 'Rafael',
    title: 'Sniper Commander',
    rankLabel: 'Chancellor',
    rating: 1620,
    baseLevel: 4,
    tagline: 'Opens clear 3-circle lanes for Chancellors and Archers.',
    playstyle: 'Long-Range · Sniper',
    accentColor: '#f43f5e',
    aggression: 1.25,
    rangeBias: 1.55,
    safetyBias: 1.2,
    remarks: {
      start: "I'm Rafael. If a diagonal is clear three circles out, I'll find it.",
      capture: 'Sniped from range—never saw it coming.',
      'multi-capture': 'Long-range geometry at its finest!',
      win: 'Watch those open 3-circle diagonals next game.',
      loss: 'Smart blocking! You shut down my sniper lanes.',
      draw: 'Tightly blocked diagonals—solid draw.',
    },
  },
  {
    id: 'datu',
    name: 'Datu',
    title: 'Supremo Boss',
    rankLabel: 'Supremo',
    rating: 1840,
    baseLevel: 5,
    tagline: 'Deep lookahead, ruthless capture chains, and Solitude hunting.',
    playstyle: 'Master · Unforgiving',
    accentColor: '#ebb938',
    aggression: 1.35,
    rangeBias: 1.35,
    safetyBias: 1.5,
    remarks: {
      start: 'I am Datu. Every loose Steward invites Solitude—play your best.',
      capture: 'One piece falls, and the formation weakens.',
      'multi-capture': 'A decisive combination. Guard your Supremo.',
      win: 'Discipline along the diagonals decides everything.',
      loss: 'Masterful! You defeated the Supremo tier.',
      draw: 'Standing toe-to-toe with a Supremo—worthy of respect.',
    },
  },
];

export function getBotById(id: BotId): BotProfile {
  return BOT_ROSTER.find((b) => b.id === id) ?? BOT_ROSTER[2];
}

/**
 * Selects a move plan tailored to the selected bot's level and playstyle biases.
 * Falls back cleanly to Kristel's alpha-beta engine for deep levels (4-5),
 * while injecting subtle playstyle scoring among top-tier candidates on levels 1-3.
 */
export function chooseBotPlan(
  pieces: readonly Piece[],
  aiSide: Side,
  botId: BotId,
  overrideLevel?: KristelLevel
): BotTurnPlan | null {
  const bot = getBotById(botId);
  const level = botId === 'kristel' && overrideLevel ? overrideLevel : bot.baseLevel;

  // For deep tactical bots (4-5), use iterative-deepening search directly
  if (level >= 4 && bot.id === 'datu') {
    return chooseKristelPlan(pieces, aiSide, 5);
  }
  if (level >= 4 && bot.id !== 'kristel') {
    return chooseKristelPlan(pieces, aiSide, 4);
  }
  if (bot.id === 'kristel') {
    return chooseKristelPlan(pieces, aiSide, level);
  }

  // Levels 1-3 with bot-specific personality bias
  const plans = generateTurnPlans(pieces, aiSide);
  if (plans.length === 0) return null;

  const basePlan = chooseKristelPlan(pieces, aiSide, level);
  if (!basePlan) return plans[0];

  // Check immediate win first
  const occ = buildOccupancyMap(pieces);
  let bestPlan = basePlan;
  let bestBias = -Infinity;

  const sample = [basePlan, ...plans.slice(0, 14)];
  const movedCount = pieces.filter((p) => p.hasMoved).length;
  const scoredCandidates: { plan: BotTurnPlan; bias: number }[] = [];
  for (const plan of sample) {
    const p = occ.get(
      pieces.find((x) => x.id === plan.pieceId)?.spotKey ?? -1
    );
    const totalCaps = plan.preCaptureIds.length + plan.postCaptureIds.length;

    // Simulate end condition quickly
    const capIds = new Set([...plan.preCaptureIds, ...plan.postCaptureIds]);
    const remaining = pieces.filter((x) => !capIds.has(x.id));
    if (evaluateBoardEndCondition(remaining)?.winner === aiSide) {
      return plan;
    }

    let bias = plan === basePlan ? (movedCount < 6 ? 16 : 35) : 0;
    bias += totalCaps * 24 * bot.aggression;

    if (p) {
      const range = PIECE_DEFS[p.type].captureRange;
      if (range >= 2) bias += range * 8 * bot.rangeBias;
      if (p.type === 'SU') {
        bias -= 18 * bot.safetyBias;
      }
      if (plan.moveToKey !== null) {
        const dest = SPOT_BY_KEY.get(plan.moveToKey);
        if (dest) {
          const forward = aiSide === 'red' ? dest.row : 14 - dest.row;
          bias += forward * 1.4 * bot.aggression;
        }
      }
    }

    if (level === 1) bias += (Math.random() - 0.5) * 26;
    else if (level === 2) bias += (Math.random() - 0.5) * 10;

    // Avoid blundering into immediate enemy capture on level 2-3
    if (level >= 2 && plan !== basePlan) {
      const nextPieces = remaining.map((x) =>
        x.id === plan.pieceId && plan.moveToKey !== null
          ? { ...x, spotKey: plan.moveToKey, hasMoved: true }
          : x
      );
      const nextOcc = buildOccupancyMap(nextPieces);
      const enemyCount = nextPieces.filter((x) => x.side === opponentOf(aiSide)).length;
      if (nextOcc.size > 0 && enemyCount > 0 && plan.preCaptureIds.length === 0 && totalCaps === 0) {
        bias -= 6;
      }
    }

    scoredCandidates.push({ plan, bias });
    if (bias > bestBias) {
      bestBias = bias;
      bestPlan = plan;
    }
  }

  if (movedCount < 6 && scoredCandidates.length > 2) {
    scoredCandidates.sort((a, b) => b.bias - a.bias);
    const pool = scoredCandidates.slice(0, 3);
    return pool[Math.floor(Math.random() * pool.length)].plan;
  }

  return bestPlan;
}
