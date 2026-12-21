import { GameSnapshot, Side } from '../engine/eos';
import { isOnlineConfigured, supabase } from './supabase';

export type LiveMatchAction =
  | { type: 'sync' }
  | { type: 'draw_offer'; from: Side }
  | { type: 'draw_response'; from: Side; accepted: boolean }
  | { type: 'undo_request'; from: Side }
  | {
      type: 'undo_response';
      from: Side;
      accepted: boolean;
      history?: GameSnapshot[];
    };

export interface LiveMatchPayload {
  matchId: string;
  snapshot: GameSnapshot;
  clocksMs: { red: number; blue: number };
  senderClientId: string;
  seq?: number;
  action?: LiveMatchAction;
}

const MATCH_CHANNEL_NAME = 'eos-live-match-sync';

function extractPayload(raw: unknown, matchId: string): LiveMatchPayload | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (obj.snapshot && obj.clocksMs) {
    return {
      matchId: (obj.matchId as string) || matchId,
      snapshot: obj.snapshot as GameSnapshot,
      clocksMs: obj.clocksMs as { red: number; blue: number },
      senderClientId: (obj.senderClientId as string) || '',
      seq: typeof obj.seq === 'number' ? obj.seq : undefined,
      action: obj.action as LiveMatchAction | undefined,
    };
  }
  return null;
}

const activeChannels = new Map<string, ReturnType<NonNullable<typeof supabase>['channel']>>();

export function subscribeToMatch(
  matchId: string,
  clientId: string,
  onRemoteUpdate: (payload: LiveMatchPayload) => void
): () => void {
  const cleanups: (() => void)[] = [];
  let lastSeenSeq = -1;

  const deliver = (payload: LiveMatchPayload | null) => {
    if (!payload || payload.matchId !== matchId || payload.senderClientId === clientId) return;
    if (typeof payload.seq === 'number') {
      if (payload.seq <= lastSeenSeq) return;
      lastSeenSeq = payload.seq;
    }
    onRemoteUpdate(payload);
  };

  if (typeof BroadcastChannel !== 'undefined') {
    const bc = new BroadcastChannel(MATCH_CHANNEL_NAME);
    bc.onmessage = (ev) => {
      deliver((ev.data as LiveMatchPayload | undefined) ?? null);
    };
    cleanups.push(() => bc.close());
  }

  if (isOnlineConfigured && supabase) {
    const sb = supabase;
    // Hydrate current persisted state if opponent already moved
    void (async () => {
      try {
        const { data } = await sb
          .from('online_matches')
          .select('state')
          .eq('id', matchId)
          .maybeSingle();
        const payload = extractPayload(data?.state, matchId);
        if (payload && payload.snapshot.moves.length > 0) {
          deliver(payload);
        }
      } catch {
        // ignore
      }
    })();

    const channel = sb
      .channel(`match:${matchId}`)
      .on('broadcast', { event: 'state' }, ({ payload }) => {
        deliver(extractPayload(payload, matchId));
      })
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'online_matches', filter: `id=eq.${matchId}` },
        (ev) => {
          const row = ev.new as { state?: unknown } | undefined;
          deliver(extractPayload(row?.state, matchId));
        }
      )
      .subscribe();

    activeChannels.set(matchId, channel);
    cleanups.push(() => {
      activeChannels.delete(matchId);
      sb.removeChannel(channel);
    });
  }

  return () => {
    for (const fn of cleanups) fn();
  };
}

export async function publishMatchState(
  payload: LiveMatchPayload,
  meta?: { tournamentId?: string | null; redPlayerId?: string; bluePlayerId?: string }
): Promise<void> {
  const stamped: LiveMatchPayload = {
    ...payload,
    seq: payload.seq ?? Date.now() * 100 + Math.floor(Math.random() * 100),
  };

  if (typeof BroadcastChannel !== 'undefined') {
    const bc = new BroadcastChannel(MATCH_CHANNEL_NAME);
    bc.postMessage(stamped);
    bc.close();
  }

  if (isOnlineConfigured && supabase) {
    const existing = activeChannels.get(stamped.matchId);
    if (existing) {
      await existing.send({
        type: 'broadcast',
        event: 'state',
        payload: stamped,
      });
    }

    const { data: curr } = await supabase
      .from('online_matches')
      .select('state, red_player_id, blue_player_id, tournament_id')
      .eq('id', stamped.matchId)
      .maybeSingle();

    const prevState =
      curr?.state && typeof curr.state === 'object' ? (curr.state as Record<string, unknown>) : {};
    const prevRoom =
      prevState.room && typeof prevState.room === 'object'
        ? (prevState.room as Record<string, unknown>)
        : undefined;

    const mergedRoom =
      prevRoom && stamped.snapshot.result
        ? { ...prevRoom, status: 'finished' }
        : prevRoom;

    await supabase.from('online_matches').upsert({
      id: stamped.matchId,
      tournament_id: meta?.tournamentId ?? curr?.tournament_id ?? null,
      red_player_id: meta?.redPlayerId ?? curr?.red_player_id ?? 'red',
      blue_player_id: meta?.bluePlayerId ?? curr?.blue_player_id ?? 'blue',
      state: {
        ...prevState,
        ...(mergedRoom ? { room: mergedRoom } : {}),
        matchId: stamped.matchId,
        snapshot: stamped.snapshot,
        clocksMs: stamped.clocksMs,
        senderClientId: stamped.senderClientId,
        seq: stamped.seq,
        action: stamped.action ?? { type: 'sync' },
      },
      updated_at: new Date().toISOString(),
    });
  }
}
