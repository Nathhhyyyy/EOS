import { GameSnapshot } from '../engine/eos';
import { isOnlineConfigured, supabase } from './supabase';

export interface LiveMatchPayload {
  matchId: string;
  snapshot: GameSnapshot;
  clocksMs: { red: number; blue: number };
  senderClientId: string;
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
        if (payload && payload.snapshot.moves.length > 0 && payload.senderClientId !== clientId) {
          onRemoteUpdate(payload);
        }
      } catch {
        // ignore
      }
    })();

    const channel = sb
      .channel(`match:${matchId}`)
      .on('broadcast', { event: 'state' }, ({ payload }) => {
        const parsed = extractPayload(payload, matchId);
        if (parsed && parsed.senderClientId !== clientId) {
          onRemoteUpdate(parsed);
        }
      })
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'online_matches', filter: `id=eq.${matchId}` },
        (ev) => {
          const row = ev.new as { state?: unknown } | undefined;
          const parsed = extractPayload(row?.state, matchId);
          if (parsed && parsed.senderClientId !== clientId) {
            onRemoteUpdate(parsed);
          }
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
  if (typeof BroadcastChannel !== 'undefined') {
    const bc = new BroadcastChannel(MATCH_CHANNEL_NAME);
    bc.postMessage(payload);
    bc.close();
  }

  if (isOnlineConfigured && supabase) {
    const existing = activeChannels.get(payload.matchId);
    if (existing) {
      await existing.send({
        type: 'broadcast',
        event: 'state',
        payload,
      });
    }

    const { data: curr } = await supabase
      .from('online_matches')
      .select('state, red_player_id, blue_player_id, tournament_id')
      .eq('id', payload.matchId)
      .maybeSingle();

    const prevState =
      curr?.state && typeof curr.state === 'object' ? (curr.state as Record<string, unknown>) : {};
    const prevRoom =
      prevState.room && typeof prevState.room === 'object'
        ? (prevState.room as Record<string, unknown>)
        : undefined;

    const mergedRoom =
      prevRoom && payload.snapshot.result
        ? { ...prevRoom, status: 'finished' }
        : prevRoom;

    await supabase.from('online_matches').upsert({
      id: payload.matchId,
      tournament_id: meta?.tournamentId ?? curr?.tournament_id ?? null,
      red_player_id: meta?.redPlayerId ?? curr?.red_player_id ?? 'red',
      blue_player_id: meta?.bluePlayerId ?? curr?.blue_player_id ?? 'blue',
      state: {
        ...prevState,
        ...(mergedRoom ? { room: mergedRoom } : {}),
        matchId: payload.matchId,
        snapshot: payload.snapshot,
        clocksMs: payload.clocksMs,
        senderClientId: payload.senderClientId,
      },
      updated_at: new Date().toISOString(),
    });
  }
}
