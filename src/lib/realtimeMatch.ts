import { GameSnapshot } from '../engine/eos';
import { isOnlineConfigured, supabase } from './supabase';

export interface LiveMatchPayload {
  matchId: string;
  snapshot: GameSnapshot;
  clocksMs: { red: number; blue: number };
  senderClientId: string;
}

const MATCH_CHANNEL_NAME = 'eos-live-match-sync';

export function subscribeToMatch(
  matchId: string,
  clientId: string,
  onRemoteUpdate: (payload: LiveMatchPayload) => void
): () => void {
  const cleanups: (() => void)[] = [];

  // 1. Local multi-tab BroadcastChannel (works immediately in browser without backend)
  if (typeof BroadcastChannel !== 'undefined') {
    const bc = new BroadcastChannel(MATCH_CHANNEL_NAME);
    bc.onmessage = (ev) => {
      const data = ev.data as LiveMatchPayload | undefined;
      if (data && data.matchId === matchId && data.senderClientId !== clientId) {
        onRemoteUpdate(data);
      }
    };
    cleanups.push(() => bc.close());
  }

  // 2. Global Supabase Realtime (when VITE_SUPABASE_URL & KEY are set)
  if (isOnlineConfigured && supabase) {
    const channel = supabase
      .channel(`match:${matchId}`)
      .on('broadcast', { event: 'state' }, ({ payload }) => {
        const data = payload as LiveMatchPayload | undefined;
        if (data && data.matchId === matchId && data.senderClientId !== clientId) {
          onRemoteUpdate(data);
        }
      })
      .subscribe();

    cleanups.push(() => {
      supabase?.removeChannel(channel);
    });
  }

  return () => {
    for (const fn of cleanups) fn();
  };
}

export async function publishMatchState(payload: LiveMatchPayload): Promise<void> {
  if (typeof BroadcastChannel !== 'undefined') {
    const bc = new BroadcastChannel(MATCH_CHANNEL_NAME);
    bc.postMessage(payload);
    bc.close();
  }

  if (isOnlineConfigured && supabase) {
    await supabase.channel(`match:${payload.matchId}`).send({
      type: 'broadcast',
      event: 'state',
      payload,
    });
  }
}
