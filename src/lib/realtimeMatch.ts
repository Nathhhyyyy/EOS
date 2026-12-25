import { GameSnapshot, Side } from '../engine/eos';
import { isOnlineConfigured, supabase } from './supabase';

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  side: Side | 'spectator';
  text: string;
  createdAt: string;
}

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
    }
  | { type: 'chat_message'; message: ChatMessage }
  | { type: 'rematch_offer'; from: Side }
  | { type: 'rematch_accept'; newRoomId: string };

export interface LiveMatchPayload {
  matchId: string;
  snapshot: GameSnapshot;
  clocksMs: { red: number; blue: number };
  clocksAtTurnStart?: { red: number; blue: number };
  turnStartedAt?: number | null;
  chat?: ChatMessage[];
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
      clocksAtTurnStart: obj.clocksAtTurnStart as { red: number; blue: number } | undefined,
      turnStartedAt:
        typeof obj.turnStartedAt === 'number' || obj.turnStartedAt === null
          ? (obj.turnStartedAt as number | null)
          : undefined,
      chat: Array.isArray(obj.chat) ? (obj.chat as ChatMessage[]) : undefined,
      senderClientId: (obj.senderClientId as string) || '',
      seq: typeof obj.seq === 'number' ? obj.seq : undefined,
      action: obj.action as LiveMatchAction | undefined,
    };
  }
  return null;
}

const activeChannels = new Map<string, ReturnType<NonNullable<typeof supabase>['channel']>>();

export async function hydrateMatchStateAsync(
  matchId: string
): Promise<LiveMatchPayload | null> {
  if (!isOnlineConfigured || !supabase) return null;
  const { data } = await supabase
    .from('online_matches')
    .select('state')
    .eq('id', matchId)
    .maybeSingle();
  return extractPayload(data?.state, matchId);
}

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
    void (async () => {
      try {
        const hydrated = await hydrateMatchStateAsync(matchId);
        if (hydrated && (hydrated.snapshot.moves.length > 0 || (hydrated.chat?.length ?? 0) > 0)) {
          deliver(hydrated);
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

export function subscribeToMatchPresence(
  matchId: string,
  user: { userId: string; name: string },
  onOnlineUserIds: (ids: string[]) => void
): () => void {
  if (!isOnlineConfigured || !supabase) {
    // Local multi-tab heartbeat fallback
    const bc =
      typeof BroadcastChannel !== 'undefined'
        ? new BroadcastChannel(`eos-presence-${matchId}`)
        : null;
    const peers = new Map<string, number>([[user.userId, Date.now()]]);
    const emit = () => {
      const cutoff = Date.now() - 10000;
      const alive: string[] = [];
      for (const [id, ts] of peers.entries()) {
        if (ts >= cutoff) alive.push(id);
        else peers.delete(id);
      }
      onOnlineUserIds(alive);
    };
    if (bc) {
      bc.onmessage = (ev) => {
        const d = ev.data as { userId?: string } | undefined;
        if (d?.userId) {
          peers.set(d.userId, Date.now());
          emit();
        }
      };
      bc.postMessage({ userId: user.userId });
    }
    const timer = window.setInterval(() => {
      peers.set(user.userId, Date.now());
      bc?.postMessage({ userId: user.userId });
      emit();
    }, 3000);
    emit();
    return () => {
      window.clearInterval(timer);
      bc?.close();
    };
  }

  const sb = supabase;
  const channel = sb.channel(`presence:${matchId}`, {
    config: { presence: { key: user.userId } },
  });

  const syncState = () => {
    const state = channel.presenceState<{ userId?: string }>();
    const ids = new Set<string>();
    for (const [key, list] of Object.entries(state)) {
      if (key) ids.add(key);
      if (Array.isArray(list)) {
        for (const item of list) {
          if (item?.userId) ids.add(item.userId);
        }
      }
    }
    onOnlineUserIds(Array.from(ids));
  };

  channel
    .on('presence', { event: 'sync' }, syncState)
    .on('presence', { event: 'join' }, syncState)
    .on('presence', { event: 'leave' }, syncState)
    .subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        void channel.track({ userId: user.userId, name: user.name, at: Date.now() });
      }
    });

  return () => {
    void channel.untrack().catch(() => {});
    sb.removeChannel(channel);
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

    const mergedChat =
      stamped.chat ??
      (Array.isArray(prevState.chat) ? (prevState.chat as ChatMessage[]) : []);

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
        clocksAtTurnStart: stamped.clocksAtTurnStart ?? prevState.clocksAtTurnStart ?? stamped.clocksMs,
        turnStartedAt:
          stamped.turnStartedAt !== undefined
            ? stamped.turnStartedAt
            : (prevState.turnStartedAt ?? null),
        chat: mergedChat.slice(-60),
        senderClientId: stamped.senderClientId,
        seq: stamped.seq,
        action: stamped.action ?? { type: 'sync' },
      },
      updated_at: new Date().toISOString(),
    });
  }
}
