import { Piece, Side } from './eos';
import { BotId, chooseBotPlan } from './bots';
import { BotTurnPlan, chooseKristelPlan, KristelLevel } from './kristel';
import type { AiWorkerRequest, AiWorkerResponse } from './ai.worker';

let workerInstance: Worker | null = null;
let reqSeq = 1;
const pending = new Map<number, (plan: BotTurnPlan | null) => void>();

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
          cb(ev.data.plan);
        }
      };
      workerInstance.onerror = () => {
        for (const [, cb] of pending) cb(null);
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
    pending.set(id, resolve);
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
    pending.set(id, resolve);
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
