import { Piece, Side } from './eos';
import { BotId, chooseBotPlan } from './bots';
import {
  BotTurnPlan,
  chooseKristelPlan,
  evaluateBoardAdvantage,
  KristelLevel,
} from './kristel';
import type { AiWorkerRequest, AiWorkerResponse, EvalResult } from './ai.worker';

let workerInstance: Worker | null = null;
let reqSeq = 1;
const pending = new Map<number, (res: AiWorkerResponse) => void>();

function getWorker(): Worker | null {
  if (typeof window === 'undefined' || typeof Worker === 'undefined') return null;
  if (!workerInstance) {
    try {
      workerInstance = new Worker(new URL('./ai.worker.ts', import.meta.url), {
        type: 'module',
      });
      workerInstance.onmessage = (ev: MessageEvent<AiWorkerResponse>) => {
        const cb = pending.get(ev.data.id);
        if (cb) {
          pending.delete(ev.data.id);
          cb(ev.data);
        }
      };
      workerInstance.onerror = () => {
        for (const [id, cb] of pending) {
          cb({ id, plan: null });
        }
        pending.clear();
        workerInstance = null;
      };
    } catch {
      workerInstance = null;
    }
  }
  return workerInstance;
}

export function chooseBotPlanAsync(
  pieces: readonly Piece[],
  aiSide: Side,
  botId: BotId,
  overrideLevel?: KristelLevel
): Promise<BotTurnPlan | null> {
  const w = getWorker();
  if (!w) {
    return Promise.resolve(chooseBotPlan(pieces, aiSide, botId, overrideLevel));
  }
  const id = reqSeq++;
  return new Promise((resolve) => {
    pending.set(id, (res) => resolve(res.plan ?? null));
    const msg: AiWorkerRequest = {
      id,
      kind: 'bot',
      pieces,
      aiSide,
      botId,
      level: overrideLevel,
    };
    w.postMessage(msg);
  });
}

export function chooseHintPlanAsync(
  pieces: readonly Piece[],
  side: Side,
  level: KristelLevel = 4
): Promise<BotTurnPlan | null> {
  const w = getWorker();
  if (!w) {
    return Promise.resolve(chooseKristelPlan(pieces, side, level));
  }
  const id = reqSeq++;
  return new Promise((resolve) => {
    pending.set(id, (res) => resolve(res.plan ?? null));
    const msg: AiWorkerRequest = {
      id,
      kind: 'hint',
      pieces,
      aiSide: side,
      level,
    };
    w.postMessage(msg);
  });
}

export function evaluateBoardAsync(
  pieces: readonly Piece[],
  sideToMove: Side
): Promise<EvalResult> {
  const w = getWorker();
  if (!w) {
    return Promise.resolve(evaluateBoardAdvantage(pieces, sideToMove));
  }
  const id = reqSeq++;
  return new Promise((resolve) => {
    pending.set(id, (res) =>
      resolve(res.evalResult ?? evaluateBoardAdvantage(pieces, sideToMove))
    );
    const msg: AiWorkerRequest = {
      id,
      kind: 'eval',
      pieces,
      aiSide: sideToMove,
    };
    w.postMessage(msg);
  });
}
