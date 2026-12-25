import { Piece, Side } from './eos';
import { BotId, chooseBotPlan } from './bots';
import { BotTurnPlan, chooseKristelPlan, KristelLevel } from './kristel';

export interface AiWorkerRequest {
  id: number;
  kind: 'bot' | 'hint';
  pieces: readonly Piece[];
  aiSide: Side;
  botId?: BotId;
  level?: KristelLevel;
}

export interface AiWorkerResponse {
  id: number;
  plan: BotTurnPlan | null;
}

self.onmessage = (ev: MessageEvent<AiWorkerRequest>) => {
  const { id, kind, pieces, aiSide, botId = 'kristel', level } = ev.data;
  const plan =
    kind === 'hint'
      ? chooseKristelPlan(pieces, aiSide, level ?? 4)
      : chooseBotPlan(pieces, aiSide, botId, level);
  self.postMessage({ id, plan } satisfies AiWorkerResponse);
};
