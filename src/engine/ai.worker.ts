import { Piece, Side } from './eos';
import { BotId, chooseBotPlan } from './bots';
import {
  BotTurnPlan,
  chooseKristelPlan,
  evaluateBoardAdvantage,
  KristelLevel,
} from './kristel';

export interface AiWorkerRequest {
  id: number;
  kind: 'bot' | 'hint' | 'eval';
  pieces: readonly Piece[];
  aiSide: Side;
  botId?: BotId;
  level?: KristelLevel;
}

export interface EvalResult {
  redScore: number;
  redPct: number;
  label: string;
}

export interface AiWorkerResponse {
  id: number;
  plan?: BotTurnPlan | null;
  evalResult?: EvalResult;
}

self.onmessage = (ev: MessageEvent<AiWorkerRequest>) => {
  const { id, kind, pieces, aiSide, botId = 'kristel', level } = ev.data;
  if (kind === 'eval') {
    const evalResult = evaluateBoardAdvantage(pieces, aiSide);
    self.postMessage({ id, evalResult } satisfies AiWorkerResponse);
    return;
  }
  const plan =
    kind === 'hint'
      ? chooseKristelPlan(pieces, aiSide, level ?? 4)
      : chooseBotPlan(pieces, aiSide, botId, level);
  self.postMessage({ id, plan } satisfies AiWorkerResponse);
};
