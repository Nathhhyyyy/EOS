import { isOnlineConfigured, supabase } from '../lib/supabase';
import { BOT_ROSTER, BotId } from './bots';

export type TournamentFormat = 'Swiss' | 'Knockout';
export type TournamentStatus = 'open' | 'active' | 'completed';

export interface TournamentParticipant {
  id: string;
  name: string;
  rating: number;
  isHuman: boolean;
  avatarId?: number;
  botId?: BotId;
  points: number;
  wins: number;
  draws: number;
  losses: number;
}

export interface TournamentPairing {
  id: string;
  round: number;
  redId: string;
  blueId: string;
  result: 'pending' | 'red' | 'blue' | 'draw';
  detail?: string;
}

export interface TournamentEvent {
  id: string;
  title: string;
  format: TournamentFormat;
  timeLabel: string;
  minutes: number;
  increment: number;
  totalRounds: number;
  currentRound: number;
  status: TournamentStatus;
  hostId?: string;
  participants: TournamentParticipant[];
  pairings: TournamentPairing[];
}

const TOURNEY_STORAGE_KEY = 'eos_online_tournaments_v3';
const TOURNEY_CHANNEL_NAME = 'eos-tournament-lobby-sync';

export function loadLocalTournaments(): TournamentEvent[] {
  try {
    const raw = localStorage.getItem(TOURNEY_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as TournamentEvent[];
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore
  }
  return [];
}

export function saveLocalTournaments(events: TournamentEvent[]) {
  try {
    localStorage.setItem(TOURNEY_STORAGE_KEY, JSON.stringify(events));
  } catch {
    // ignore
  }
  if (typeof BroadcastChannel !== 'undefined') {
    const bc = new BroadcastChannel(TOURNEY_CHANNEL_NAME);
    bc.postMessage({ type: 'sync', events });
    bc.close();
  }
}

export async function fetchTournamentsWithMetaAsync(): Promise<{
  events: TournamentEvent[];
  unsyncedLocalCount: number;
}> {
  const local = loadLocalTournaments();
  if (isOnlineConfigured && supabase) {
    const { data, error } = await supabase
      .from('tournaments')
      .select('data')
      .order('created_at', { ascending: false });
    if (!error && data) {
      const remote = data.map((row) => row.data as TournamentEvent);
      const seen = new Set(remote.map((r) => r.id));
      const unsyncedLocal = local.filter((l) => !seen.has(l.id));
      return {
        events: [...remote, ...unsyncedLocal],
        unsyncedLocalCount: unsyncedLocal.length,
      };
    }
  }
  return { events: local, unsyncedLocalCount: local.length };
}

export async function fetchTournamentsAsync(): Promise<TournamentEvent[]> {
  const res = await fetchTournamentsWithMetaAsync();
  return res.events;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function upsertTournamentAsync(
  event: TournamentEvent
): Promise<{ ok: boolean; error?: string }> {
  if (isOnlineConfigured && supabase) {
    const validHostId = event.hostId && UUID_RE.test(event.hostId) ? event.hostId : null;
    const { error } = await supabase.from('tournaments').upsert({
      id: event.id,
      title: event.title,
      format: event.format,
      minutes: event.minutes,
      increment: event.increment,
      total_rounds: event.totalRounds,
      current_round: event.currentRound,
      status: event.status,
      host_id: validHostId,
      data: event,
      updated_at: new Date().toISOString(),
    });
    if (error) {
      return { ok: false, error: error.message };
    }
  }
  return { ok: true };
}

export async function syncLocalTournamentsToCloudAsync(
  authenticatedUserId?: string,
  authenticatedUsername?: string
): Promise<{ syncedCount: number; error?: string }> {
  if (!isOnlineConfigured || !supabase) return { syncedCount: 0 };
  const local = loadLocalTournaments();
  if (local.length === 0) return { syncedCount: 0 };

  const { data: remoteRows, error: fetchErr } = await supabase
    .from('tournaments')
    .select('id');
  if (fetchErr) return { syncedCount: 0, error: fetchErr.message };

  const remoteIds = new Set((remoteRows ?? []).map((r) => r.id as string));
  const pending = local.filter((ev) => !remoteIds.has(ev.id));
  if (pending.length === 0) return { syncedCount: 0 };

  let syncedCount = 0;
  let lastErr: string | undefined;
  const updatedLocal = [...local];

  for (const ev of pending) {
    const canAdoptHost = authenticatedUserId && UUID_RE.test(authenticatedUserId);
    const normalizedParticipants = canAdoptHost
      ? ev.participants.map((p) => {
          if (
            p.isHuman &&
            !UUID_RE.test(p.id) &&
            (!authenticatedUsername ||
              p.name.toLowerCase() === authenticatedUsername.toLowerCase() ||
              p.id === ev.hostId)
          ) {
            return { ...p, id: authenticatedUserId };
          }
          return p;
        })
      : ev.participants;

    const normalized: TournamentEvent = canAdoptHost
      ? {
          ...ev,
          hostId: ev.hostId && UUID_RE.test(ev.hostId) ? ev.hostId : authenticatedUserId,
          participants: normalizedParticipants,
          pairings: ev.pairings.map((pair) => ({
            ...pair,
            redId:
              pair.redId === ev.hostId && !UUID_RE.test(pair.redId)
                ? authenticatedUserId
                : pair.redId,
            blueId:
              pair.blueId === ev.hostId && !UUID_RE.test(pair.blueId)
                ? authenticatedUserId
                : pair.blueId,
          })),
        }
      : ev;

    const res = await upsertTournamentAsync(normalized);
    if (res.ok) {
      syncedCount += 1;
      const idx = updatedLocal.findIndex((item) => item.id === normalized.id);
      if (idx !== -1) updatedLocal[idx] = normalized;
    } else {
      lastErr = res.error;
    }
  }

  if (syncedCount > 0) {
    saveLocalTournaments(updatedLocal);
  }
  return { syncedCount, error: lastErr };
}

export function subscribeTournaments(
  onUpdate: (events: TournamentEvent[]) => void
): () => void {
  const cleanups: (() => void)[] = [];

  if (typeof BroadcastChannel !== 'undefined') {
    const bc = new BroadcastChannel(TOURNEY_CHANNEL_NAME);
    bc.onmessage = (ev) => {
      if (ev.data?.type === 'sync' && Array.isArray(ev.data.events)) {
        onUpdate(ev.data.events as TournamentEvent[]);
      }
    };
    cleanups.push(() => bc.close());
  }

  const onStorage = (ev: StorageEvent) => {
    if (ev.key === TOURNEY_STORAGE_KEY && ev.newValue) {
      try {
        onUpdate(JSON.parse(ev.newValue) as TournamentEvent[]);
      } catch {
        // ignore
      }
    }
  };
  window.addEventListener('storage', onStorage);
  cleanups.push(() => window.removeEventListener('storage', onStorage));

  if (isOnlineConfigured && supabase) {
    const channel = supabase
      .channel('eos-tournaments-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'tournaments' },
        () => {
          fetchTournamentsAsync().then(onUpdate).catch(() => {});
        }
      )
      .subscribe();
    cleanups.push(() => {
      supabase?.removeChannel(channel);
    });
  }

  return () => {
    for (const fn of cleanups) fn();
  };
}

export function createCustomTournament(input: {
  title: string;
  format: TournamentFormat;
  minutes: number;
  increment: number;
  totalRounds: number;
  hostId?: string;
}): TournamentEvent {
  return {
    id: `t-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    title: input.title.trim() || 'EOS Open',
    format: input.format,
    timeLabel: input.increment > 0 ? `${input.minutes} | ${input.increment}` : `${input.minutes} min`,
    minutes: input.minutes,
    increment: input.increment,
    totalRounds: input.totalRounds,
    currentRound: 0,
    status: 'open',
    hostId: input.hostId,
    participants: [],
    pairings: [],
  };
}

export function joinTournament(
  event: TournamentEvent,
  playerId: string,
  playerName: string,
  playerRating: number,
  avatarId = 0
): TournamentEvent {
  if (event.status !== 'open') return event;
  const exists = event.participants.some((p) => p.id === playerId);
  if (exists) return event;

  return {
    ...event,
    hostId: event.hostId ?? playerId,
    participants: [
      ...event.participants,
      {
        id: playerId,
        name: playerName,
        rating: playerRating,
        isHuman: true,
        avatarId,
        points: 0,
        wins: 0,
        draws: 0,
        losses: 0,
      },
    ],
  };
}

export function addBotSeat(event: TournamentEvent): TournamentEvent {
  if (event.status !== 'open') return event;
  const existingBotIds = new Set(event.participants.map((p) => p.botId).filter(Boolean));
  const nextBot = BOT_ROSTER.find((b) => !existingBotIds.has(b.id));
  if (!nextBot) return event;

  return {
    ...event,
    participants: [
      ...event.participants,
      {
        id: `bot-${nextBot.id}`,
        name: nextBot.name,
        rating: nextBot.rating,
        isHuman: false,
        botId: nextBot.id,
        points: 0,
        wins: 0,
        draws: 0,
        losses: 0,
      },
    ],
  };
}

export function generateRoundPairings(
  event: TournamentEvent,
  round: number
): TournamentPairing[] {
  const sorted = [...event.participants].sort(
    (a, b) => b.points - a.points || b.rating - a.rating
  );

  const used = new Set<string>();
  const pairings: TournamentPairing[] = [];
  const pastOpponents = new Map<string, Set<string>>();
  for (const p of event.pairings) {
    if (!pastOpponents.has(p.redId)) pastOpponents.set(p.redId, new Set());
    if (!pastOpponents.has(p.blueId)) pastOpponents.set(p.blueId, new Set());
    pastOpponents.get(p.redId)!.add(p.blueId);
    pastOpponents.get(p.blueId)!.add(p.redId);
  }

  for (let i = 0; i < sorted.length; i++) {
    const a = sorted[i];
    if (used.has(a.id)) continue;

    let partnerIdx = -1;
    for (let j = i + 1; j < sorted.length; j++) {
      const b = sorted[j];
      if (used.has(b.id)) continue;
      if (!pastOpponents.get(a.id)?.has(b.id)) {
        partnerIdx = j;
        break;
      }
    }
    if (partnerIdx === -1) {
      for (let j = i + 1; j < sorted.length; j++) {
        if (!used.has(sorted[j].id)) {
          partnerIdx = j;
          break;
        }
      }
    }
    if (partnerIdx === -1) break;

    const b = sorted[partnerIdx];
    used.add(a.id);
    used.add(b.id);
    const swap = round % 2 === 0;
    pairings.push({
      id: `${event.id}-r${round}-${pairings.length + 1}`,
      round,
      redId: swap ? b.id : a.id,
      blueId: swap ? a.id : b.id,
      result: 'pending',
    });
  }

  return pairings;
}

export function startTournament(event: TournamentEvent): TournamentEvent {
  if (event.status !== 'open' || event.participants.length < 2) return event;
  const started: TournamentEvent = {
    ...event,
    status: 'active',
    currentRound: 1,
  };
  return {
    ...started,
    pairings: generateRoundPairings(started, 1),
  };
}

function simulateAiOutcome(redRating: number, blueRating: number): 'red' | 'blue' | 'draw' {
  const expectedRed = 1 / (1 + Math.pow(10, (blueRating - redRating) / 400));
  const roll = Math.random();
  if (roll < expectedRed * 0.85) return 'red';
  if (roll < expectedRed * 0.85 + 0.15) return 'draw';
  return 'blue';
}

export function recordPairingResult(
  event: TournamentEvent,
  pairingId: string,
  winnerSide: 'red' | 'blue' | 'draw',
  reason: string
): TournamentEvent {
  const nextParticipants = event.participants.map((p) => ({ ...p }));
  const pMap = new Map(nextParticipants.map((p) => [p.id, p]));

  const nextPairings = event.pairings.map((pair) => {
    if (pair.result !== 'pending') return pair;

    const red = pMap.get(pair.redId);
    const blue = pMap.get(pair.blueId);
    if (!red || !blue) return pair;

    let res: 'red' | 'blue' | 'draw' | null = null;
    let detail = pair.detail;

    if (pair.id === pairingId) {
      res = winnerSide;
      detail = reason;
    } else if (pair.round === event.currentRound && !red.isHuman && !blue.isHuman) {
      res = simulateAiOutcome(red.rating, blue.rating);
      detail = res === 'draw' ? 'Agreed draw' : 'Tactical win';
    }

    if (!res) return pair;

    if (res === 'red') {
      red.points += 1;
      red.wins += 1;
      blue.losses += 1;
    } else if (res === 'blue') {
      blue.points += 1;
      blue.wins += 1;
      red.losses += 1;
    } else {
      red.points += 0.5;
      blue.points += 0.5;
      red.draws += 1;
      blue.draws += 1;
    }

    return { ...pair, result: res, detail };
  });

  const roundComplete = nextPairings
    .filter((p) => p.round === event.currentRound)
    .every((p) => p.result !== 'pending');

  if (!roundComplete) {
    return {
      ...event,
      participants: nextParticipants,
      pairings: nextPairings,
    };
  }

  const isDone = event.currentRound >= event.totalRounds;
  const updated: TournamentEvent = {
    ...event,
    participants: nextParticipants,
    pairings: nextPairings,
    currentRound: isDone ? event.currentRound : event.currentRound + 1,
    status: isDone ? 'completed' : 'active',
  };

  if (isDone) return updated;

  return {
    ...updated,
    pairings: [...nextPairings, ...generateRoundPairings(updated, updated.currentRound)],
  };
}
