import { createInitialGameState, cloneSnapshot, Side } from './eos';
import { isOnlineConfigured, supabase } from '../lib/supabase';

export type OnlineRoomStatus = 'waiting' | 'playing' | 'finished';

export interface OnlineRoom {
  id: string;
  hostId: string;
  hostName: string;
  hostRating: number;
  hostAvatarId: number;
  hostSide: Side;
  guestId: string | null;
  guestName: string | null;
  guestRating: number | null;
  guestAvatarId: number | null;
  minutes: number;
  increment: number;
  isPrivate?: boolean;
  password?: string;
  status: OnlineRoomStatus;
  createdAt: string;
}

const ROOMS_STORAGE_KEY = 'eos_online_rooms_v1';
const ROOMS_CHANNEL_NAME = 'eos-online-rooms-sync';

export function loadLocalOnlineRooms(): OnlineRoom[] {
  try {
    const raw = localStorage.getItem(ROOMS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as OnlineRoom[];
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore
  }
  return [];
}

export function saveLocalOnlineRooms(rooms: OnlineRoom[]) {
  try {
    localStorage.setItem(ROOMS_STORAGE_KEY, JSON.stringify(rooms));
  } catch {
    // ignore
  }
  if (typeof BroadcastChannel !== 'undefined') {
    const bc = new BroadcastChannel(ROOMS_CHANNEL_NAME);
    bc.postMessage({ type: 'sync', rooms });
    bc.close();
  }
}

export async function fetchOnlineRoomsAsync(): Promise<OnlineRoom[]> {
  if (isOnlineConfigured && supabase) {
    const { data, error } = await supabase
      .from('online_matches')
      .select('id, state, updated_at')
      .is('tournament_id', null)
      .order('updated_at', { ascending: false })
      .limit(32);
    if (!error && data) {
      const rooms: OnlineRoom[] = [];
      for (const row of data) {
        const st = row.state as { room?: OnlineRoom } | null;
        if (st?.room && st.room.status !== 'finished') {
          rooms.push(st.room);
        }
      }
      return rooms;
    }
  }
  return loadLocalOnlineRooms().filter((r) => r.status !== 'finished');
}

export async function fetchOnlineRoomByIdAsync(roomId: string): Promise<OnlineRoom | null> {
  if (isOnlineConfigured && supabase) {
    const { data } = await supabase
      .from('online_matches')
      .select('state')
      .eq('id', roomId)
      .maybeSingle();
    const st = data?.state as { room?: OnlineRoom } | null;
    if (st?.room) return st.room;
  }
  return loadLocalOnlineRooms().find((r) => r.id === roomId) ?? null;
}

export async function createOnlineRoomAsync(input: {
  hostId: string;
  hostName: string;
  hostRating: number;
  hostAvatarId: number;
  hostSide?: Side;
  minutes: number;
  increment: number;
  isPrivate?: boolean;
  password?: string;
}): Promise<{ ok: true; room: OnlineRoom } | { ok: false; error: string }> {
  const hostSide: Side = input.hostSide ?? 'red';
  const cleanPassword = input.isPrivate ? (input.password ?? '').trim() : '';
  const room: OnlineRoom = {
    id: `room-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    hostId: input.hostId,
    hostName: input.hostName,
    hostRating: input.hostRating,
    hostAvatarId: input.hostAvatarId,
    hostSide,
    guestId: null,
    guestName: null,
    guestRating: null,
    guestAvatarId: null,
    minutes: input.minutes,
    increment: input.increment,
    isPrivate: Boolean(input.isPrivate && cleanPassword),
    ...(cleanPassword ? { password: cleanPassword } : {}),
    status: 'waiting',
    createdAt: new Date().toISOString(),
  };

  if (isOnlineConfigured && supabase) {
    const initial = cloneSnapshot(createInitialGameState());
    const baseMs = input.minutes * 60 * 1000;
    const { error } = await supabase.from('online_matches').insert({
      id: room.id,
      tournament_id: null,
      red_player_id: hostSide === 'red' ? input.hostId : 'open',
      blue_player_id: hostSide === 'blue' ? input.hostId : 'open',
      state: {
        kind: 'room',
        room,
        matchId: room.id,
        snapshot: initial,
        clocksMs: { red: baseMs, blue: baseMs },
        clocksAtTurnStart: { red: baseMs, blue: baseMs },
        turnStartedAt: null,
        chat: [],
        senderClientId: input.hostId,
      },
      updated_at: new Date().toISOString(),
    });
    if (error) {
      return { ok: false, error: error.message };
    }
    return { ok: true, room };
  }

  const next = [room, ...loadLocalOnlineRooms()];
  saveLocalOnlineRooms(next);
  return { ok: true, room };
}

export async function joinOnlineRoomAsync(
  room: OnlineRoom,
  guest: { id: string; name: string; rating: number; avatarId: number },
  passwordInput = ''
): Promise<{ ok: true; room: OnlineRoom } | { ok: false; error: string }> {
  if (isOnlineConfigured && supabase) {
    const { data, error } = await supabase.rpc('join_online_room_atomic', {
      p_room_id: room.id,
      p_guest_id: guest.id,
      p_guest_name: guest.name,
      p_guest_rating: guest.rating,
      p_guest_avatar_id: guest.avatarId,
      p_password: passwordInput.trim(),
    });

    if (error) {
      return { ok: false, error: error.message };
    }
    return { ok: true, room: data as OnlineRoom };
  }

  if (room.status !== 'waiting') {
    return { ok: false, error: 'This table is already full or finished.' };
  }
  if (room.password && room.password !== passwordInput.trim()) {
    return { ok: false, error: 'Incorrect room password.' };
  }

  const updated: OnlineRoom = {
    ...room,
    guestId: guest.id,
    guestName: guest.name,
    guestRating: guest.rating,
    guestAvatarId: guest.avatarId,
    status: 'playing',
  };

  const list = loadLocalOnlineRooms().map((r) => (r.id === room.id ? updated : r));
  saveLocalOnlineRooms(list);
  return { ok: true, room: updated };
}

export async function closeOnlineRoomAsync(room: OnlineRoom): Promise<void> {
  const updated: OnlineRoom = { ...room, status: 'finished' };
  if (isOnlineConfigured && supabase) {
    if (room.status === 'waiting') {
      await supabase.from('online_matches').delete().eq('id', room.id);
      return;
    }
    const { data: curr } = await supabase
      .from('online_matches')
      .select('state')
      .eq('id', room.id)
      .maybeSingle();
    const prevState =
      curr?.state && typeof curr.state === 'object' ? (curr.state as Record<string, unknown>) : {};
    await supabase
      .from('online_matches')
      .update({
        state: { ...prevState, room: updated },
        updated_at: new Date().toISOString(),
      })
      .eq('id', room.id);
    return;
  }
  const list = loadLocalOnlineRooms().filter((r) => r.id !== room.id);
  saveLocalOnlineRooms(list);
}

export function subscribeOnlineRooms(
  onUpdate: (rooms: OnlineRoom[]) => void
): () => void {
  const cleanups: (() => void)[] = [];

  if (typeof BroadcastChannel !== 'undefined') {
    const bc = new BroadcastChannel(ROOMS_CHANNEL_NAME);
    bc.onmessage = (ev) => {
      if (ev.data?.type === 'sync' && Array.isArray(ev.data.rooms)) {
        onUpdate((ev.data.rooms as OnlineRoom[]).filter((r) => r.status !== 'finished'));
      }
    };
    cleanups.push(() => bc.close());
  }

  const onStorage = (ev: StorageEvent) => {
    if (ev.key === ROOMS_STORAGE_KEY && ev.newValue) {
      try {
        onUpdate((JSON.parse(ev.newValue) as OnlineRoom[]).filter((r) => r.status !== 'finished'));
      } catch {
        // ignore
      }
    }
  };
  window.addEventListener('storage', onStorage);
  cleanups.push(() => window.removeEventListener('storage', onStorage));

  if (isOnlineConfigured && supabase) {
    const sb = supabase;
    const channel = sb
      .channel('eos-online-rooms-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'online_matches' },
        () => {
          fetchOnlineRoomsAsync().then(onUpdate).catch(() => {});
        }
      )
      .subscribe();
    cleanups.push(() => {
      sb.removeChannel(channel);
    });
  }

  return () => {
    for (const fn of cleanups) fn();
  };
}
