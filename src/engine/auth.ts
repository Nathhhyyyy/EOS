import { isOnlineConfigured, supabase } from '../lib/supabase';
import { PieceType } from './eos';

export interface UserAccount {
  id: string;
  username: string;
  firstName: string;
  lastName: string;
  email: string;
  country: string;
  avatarId: number;
  avatarUrl?: string | null;
  rating: number;
  gamesPlayed: number;
  wins: number;
  draws: number;
  losses: number;
  passwordHash: string;
  createdAt: string;
}

export interface LeaderboardEntry {
  id: string;
  username: string;
  firstName: string;
  lastName: string;
  country: string;
  avatarId: number;
  avatarUrl?: string | null;
  rating: number;
  gamesPlayed: number;
  wins: number;
  draws: number;
  losses: number;
}

export interface CloudMatchSummary {
  id: string;
  dateIso: string;
  opponent: string;
  opponentRating: number;
  mode: 'kristel' | 'local' | 'online';
  outcome: 'win' | 'loss' | 'draw';
  reason: string;
  movesCount: number;
  playerSide: 'red' | 'blue';
  pgnMoves?: string[];
}

export interface RankInfo {
  title: string;
  piece: PieceType;
  points: number;
  minRating: number;
}

export const RANK_LADDER: RankInfo[] = [
  { title: 'Supremo', piece: 'SU', points: 7, minRating: 1700 },
  { title: 'Chancellor', piece: 'CH', points: 6, minRating: 1500 },
  { title: 'Viceroy', piece: 'VR', points: 5, minRating: 1300 },
  { title: 'Archer', piece: 'AR', points: 4, minRating: 1100 },
  { title: 'Deacon', piece: 'DE', points: 3, minRating: 900 },
  { title: 'Minister', piece: 'MI', points: 2, minRating: 700 },
  { title: 'Steward', piece: 'ST', points: 1, minRating: 0 },
];

export function getRankForRating(rating: number): RankInfo {
  for (const r of RANK_LADDER) {
    if (rating >= r.minRating) return r;
  }
  return RANK_LADDER[RANK_LADDER.length - 1];
}

export function computeEloDelta(
  playerRating: number,
  opponentRating: number,
  outcome: 'win' | 'draw' | 'loss'
): number {
  const k = 32;
  const expected = 1 / (1 + Math.pow(10, (opponentRating - playerRating) / 400));
  const actual = outcome === 'win' ? 1 : outcome === 'draw' ? 0.5 : 0;
  return Math.round(k * (actual - expected));
}

const ACCOUNTS_KEY = 'eos_accounts_v1';
const SESSION_KEY = 'eos_active_account_id_v1';
const CUSTOM_AVATAR_PREFIX = 'eos_custom_avatar_v1_';
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const remoteAvatarCache = new Map<string, string | null>();
const remoteAvatarListeners = new Map<string, Set<() => void>>();
const pendingAvatarIds = new Set<string>();
let pendingAvatarTimer: ReturnType<typeof setTimeout> | null = null;

export function seedRemoteAvatarCache(userId: string, avatarUrl: string | null) {
  if (!userId) return;
  remoteAvatarCache.set(userId, avatarUrl);
  const subs = remoteAvatarListeners.get(userId);
  if (subs) subs.forEach((fn) => fn());
}

export function getCachedRemoteAvatarUrl(userId?: string | null): string | null | undefined {
  if (!userId) return undefined;
  return remoteAvatarCache.get(userId);
}

export function subscribeRemoteAvatar(userId: string, onChange: () => void): () => void {
  let set = remoteAvatarListeners.get(userId);
  if (!set) {
    set = new Set();
    remoteAvatarListeners.set(userId, set);
  }
  set.add(onChange);

  if (
    isOnlineConfigured &&
    supabase &&
    UUID_REGEX.test(userId) &&
    !remoteAvatarCache.has(userId) &&
    !pendingAvatarIds.has(userId)
  ) {
    pendingAvatarIds.add(userId);
    if (!pendingAvatarTimer) {
      pendingAvatarTimer = setTimeout(async () => {
        pendingAvatarTimer = null;
        const batch = Array.from(pendingAvatarIds);
        pendingAvatarIds.clear();
        if (batch.length === 0 || !supabase) return;
        const { data, error } = await supabase
          .from('profiles')
          .select('id, avatar_url')
          .in('id', batch);
        if (error) {
          for (const id of batch) remoteAvatarCache.set(id, null);
          return;
        }
        const seen = new Set<string>();
        for (const row of data ?? []) {
          const id = String(row.id);
          const url = typeof row.avatar_url === 'string' && row.avatar_url ? row.avatar_url : null;
          seen.add(id);
          seedRemoteAvatarCache(id, url);
        }
        for (const id of batch) {
          if (!seen.has(id)) {
            seedRemoteAvatarCache(id, null);
          }
        }
      }, 25);
    }
  }

  return () => {
    const s = remoteAvatarListeners.get(userId);
    if (!s) return;
    s.delete(onChange);
    if (s.size === 0) remoteAvatarListeners.delete(userId);
  };
}

export function getCustomAvatarUrl(userId?: string | null): string | null {
  if (!userId || typeof localStorage === 'undefined') return null;
  try {
    return localStorage.getItem(`${CUSTOM_AVATAR_PREFIX}${userId}`);
  } catch {
    return null;
  }
}

export function setCustomAvatarLocal(userId: string, dataUrl: string | null) {
  if (typeof localStorage === 'undefined') return;
  try {
    if (dataUrl) {
      localStorage.setItem(`${CUSTOM_AVATAR_PREFIX}${userId}`, dataUrl);
    } else {
      localStorage.removeItem(`${CUSTOM_AVATAR_PREFIX}${userId}`);
    }
  } catch {
    // ignore storage quota
  }
}

export async function saveCustomAvatarAsync(
  userId: string,
  dataUrl: string | null,
  isCloudUser: boolean
): Promise<{ ok: true } | { ok: false; error: string }> {
  setCustomAvatarLocal(userId, dataUrl);
  seedRemoteAvatarCache(userId, dataUrl);
  if (isCloudUser && isOnlineConfigured && supabase) {
    const { error: profErr } = await supabase
      .from('profiles')
      .update({ avatar_url: dataUrl })
      .eq('id', userId);
    if (profErr) return { ok: false, error: profErr.message };

    // Keep auth metadata in sync too as a backup.
    await supabase.auth
      .updateUser({ data: { avatar_url: dataUrl } })
      .catch(() => {});
  }
  return { ok: true };
}

export async function compressAvatarFileAsync(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const objUrl = URL.createObjectURL(file);
    img.onload = () => {
      try {
        const size = 128;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Canvas unavailable');
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        const compressed = canvas.toDataURL('image/jpeg', 0.78);
        URL.revokeObjectURL(objUrl);
        resolve(compressed);
      } catch (err) {
        URL.revokeObjectURL(objUrl);
        reject(err);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objUrl);
      reject(new Error('Could not read selected image file.'));
    };
    img.src = objUrl;
  });
}

function simpleHash(pw: string): string {
  let h = 2166136261;
  for (let i = 0; i < pw.length; i++) {
    h ^= pw.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16);
}

function mapProfileRow(prof: Record<string, unknown>, email = ''): UserAccount {
  return {
    id: String(prof.id),
    username: String(prof.username ?? 'Player'),
    firstName: String(prof.first_name ?? ''),
    lastName: String(prof.last_name ?? ''),
    email,
    country: String(prof.country ?? 'Philippines'),
    avatarId: Number(prof.avatar_id ?? 0),
    avatarUrl:
      typeof prof.avatar_url === 'string' && prof.avatar_url
        ? prof.avatar_url
        : null,
    rating: Number(prof.rating ?? 1200),
    gamesPlayed: Number(prof.games_played ?? 0),
    wins: Number(prof.wins ?? 0),
    draws: Number(prof.draws ?? 0),
    losses: Number(prof.losses ?? 0),
    passwordHash: '',
    createdAt: String(prof.created_at ?? new Date().toISOString()),
  };
}

export function loadAccounts(): UserAccount[] {
  try {
    const raw = localStorage.getItem(ACCOUNTS_KEY);
    if (raw) return JSON.parse(raw) as UserAccount[];
  } catch {
    // ignore
  }
  return [];
}

function saveAccounts(accounts: UserAccount[]) {
  try {
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
  } catch {
    // ignore
  }
}

export function getActiveSessionAccount(): UserAccount | null {
  try {
    const tabId = sessionStorage.getItem(SESSION_KEY);
    const id = tabId ?? localStorage.getItem(SESSION_KEY);
    if (!id) return null;
    return loadAccounts().find((a) => a.id === id) ?? null;
  } catch {
    return null;
  }
}

export function setActiveSessionAccountId(id: string | null, remember = true) {
  try {
    if (id) {
      sessionStorage.setItem(SESSION_KEY, id);
      if (remember) localStorage.setItem(SESSION_KEY, id);
    } else {
      sessionStorage.removeItem(SESSION_KEY);
      localStorage.removeItem(SESSION_KEY);
    }
  } catch {
    // ignore
  }
}

export async function restoreSessionAsync(): Promise<UserAccount | null> {
  if (isOnlineConfigured && supabase) {
    const { data } = await supabase.auth.getSession();
    const user = data.session?.user;
    if (!user) return null;
    let { data: prof } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .maybeSingle();

    if (!prof) {
      const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
      const rawName =
        (typeof meta.username === 'string' && meta.username.trim()) ||
        (typeof meta.user_name === 'string' && meta.user_name.trim()) ||
        (typeof meta.full_name === 'string' && meta.full_name.trim().replace(/[^a-zA-Z0-9._-]/g, '')) ||
        (user.email ? user.email.split('@')[0].replace(/[^a-zA-Z0-9._-]/g, '') : '') ||
        `player_${user.id.slice(0, 6)}`;
      const fallbackUsername = `${rawName.slice(0, 18)}_${user.id.slice(0, 4)}`;
      const { data: inserted } = await supabase
        .from('profiles')
        .upsert({
          id: user.id,
          username: rawName.length >= 3 ? rawName.slice(0, 24) : fallbackUsername,
          first_name:
            typeof meta.first_name === 'string'
              ? meta.first_name
              : typeof meta.full_name === 'string'
                ? meta.full_name.split(' ')[0]
                : fallbackUsername,
          last_name: typeof meta.last_name === 'string' ? meta.last_name : '',
          country: typeof meta.country === 'string' ? meta.country : 'Philippines',
          avatar_id: typeof meta.avatar_id === 'number' ? meta.avatar_id : 0,
          rating: 1200,
        })
        .select('*')
        .single();
      prof = inserted;
    }

    if (!prof) return null;
    const mapped = mapProfileRow(prof as Record<string, unknown>, user.email ?? '');
    const metaAvatar =
      typeof user.user_metadata?.avatar_url === 'string' && user.user_metadata.avatar_url
        ? user.user_metadata.avatar_url
        : null;
    if (!mapped.avatarUrl && metaAvatar) {
      mapped.avatarUrl = metaAvatar;
      await supabase
        .from('profiles')
        .update({ avatar_url: metaAvatar })
        .eq('id', mapped.id);
    }
    setCustomAvatarLocal(mapped.id, mapped.avatarUrl ?? null);
    seedRemoteAvatarCache(mapped.id, mapped.avatarUrl ?? null);
    return mapped;
  }
  return getActiveSessionAccount();
}

export async function registerAccountAsync(input: {
  username: string;
  firstName: string;
  lastName: string;
  email: string;
  country: string;
  avatarId: number;
  password: string;
}): Promise<{ ok: true; account: UserAccount; notice?: string } | { ok: false; error: string }> {
  const username = input.username.trim();
  const email = input.email.trim().toLowerCase();

  if (!/^[a-zA-Z0-9._-]{3,24}$/.test(username)) {
    return {
      ok: false,
      error: 'Username must be 3–24 letters, numbers, dots, dashes, or underscores.',
    };
  }
  if (!email.includes('@') || email.length < 5) {
    return { ok: false, error: 'Please enter a valid email address.' };
  }
  if (input.password.length < 6) {
    return { ok: false, error: 'Password must be at least 6 characters.' };
  }

  if (isOnlineConfigured && supabase) {
    const { data: existingProf } = await supabase
      .from('profiles')
      .select('id')
      .ilike('username', username)
      .maybeSingle();
    if (existingProf) {
      return { ok: false, error: 'Username is already taken.' };
    }

    const firstNameVal = input.firstName.trim() || username;
    const lastNameVal = input.lastName.trim();
    const countryVal = input.country || 'Philippines';

    const { data, error } = await supabase.auth.signUp({
      email,
      password: input.password,
      options: {
        emailRedirectTo: typeof window !== 'undefined' ? window.location.origin : undefined,
        data: {
          username,
          first_name: firstNameVal,
          last_name: lastNameVal,
          country: countryVal,
          avatar_id: input.avatarId,
        },
      },
    });
    if (error) return { ok: false, error: error.message };
    if (!data.user) {
      return { ok: false, error: 'Sign up did not return a user session.' };
    }

    if (data.session) {
      const { error: profErr } = await supabase.from('profiles').upsert({
        id: data.user.id,
        username,
        first_name: firstNameVal,
        last_name: lastNameVal,
        country: countryVal,
        avatar_id: input.avatarId,
        rating: 1200,
      });
      if (profErr) return { ok: false, error: profErr.message };
    }

    const account: UserAccount = {
      id: data.user.id,
      username,
      firstName: firstNameVal,
      lastName: lastNameVal,
      email,
      country: countryVal,
      avatarId: input.avatarId,
      rating: 1200,
      gamesPlayed: 0,
      wins: 0,
      draws: 0,
      losses: 0,
      passwordHash: '',
      createdAt: new Date().toISOString(),
    };
    return {
      ok: true,
      account,
      notice: data.session
        ? undefined
        : 'Account created! Check your email inbox to confirm your address before signing in.',
    };
  }

  const accounts = loadAccounts();
  if (accounts.some((a) => a.username.toLowerCase() === username.toLowerCase())) {
    return { ok: false, error: 'Username already exists on this device.' };
  }
  if (accounts.some((a) => a.email === email)) {
    return { ok: false, error: 'Email already registered. Try logging in.' };
  }

  const account: UserAccount = {
    id: `acc-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    username,
    firstName: input.firstName.trim() || username,
    lastName: input.lastName.trim(),
    email,
    country: input.country || 'Philippines',
    avatarId: input.avatarId,
    rating: 1200,
    gamesPlayed: 0,
    wins: 0,
    draws: 0,
    losses: 0,
    passwordHash: simpleHash(input.password),
    createdAt: new Date().toISOString(),
  };

  saveAccounts([account, ...accounts]);
  setActiveSessionAccountId(account.id, true);
  return { ok: true, account };
}

export async function loginAccountAsync(
  identifier: string,
  password: string,
  rememberMe = true
): Promise<{ ok: true; account: UserAccount } | { ok: false; error: string }> {
  const key = identifier.trim().toLowerCase();
  if (!key || !password) {
    return { ok: false, error: 'Enter both your email/username and password.' };
  }

  if (isOnlineConfigured && supabase) {
    let emailToUse = key;
    if (!key.includes('@')) {
      const { data: resolvedEmail } = await supabase.rpc('get_email_by_username', {
        lookup_username: key,
      });
      if (!resolvedEmail || typeof resolvedEmail !== 'string') {
        return { ok: false, error: 'Username not found. Try signing in with your email.' };
      }
      emailToUse = resolvedEmail;
    }
    const { data, error } = await supabase.auth.signInWithPassword({
      email: emailToUse,
      password,
    });
    if (error || !data.user) {
      return { ok: false, error: error?.message || 'Invalid credentials.' };
    }
    const restored = await restoreSessionAsync();
    if (!restored) return { ok: false, error: 'Profile could not be loaded.' };
    return { ok: true, account: restored };
  }

  const accounts = loadAccounts();
  const found = accounts.find(
    (a) => a.email === key || a.username.toLowerCase() === key
  );
  if (!found) {
    return { ok: false, error: 'Account not found. Sign up or continue as Guest.' };
  }
  if (found.passwordHash !== simpleHash(password)) {
    return { ok: false, error: 'Incorrect password.' };
  }
  setActiveSessionAccountId(found.id, rememberMe);
  return { ok: true, account: found };
}

export async function signInWithOAuthAsync(
  provider: 'google' | 'github'
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!isOnlineConfigured || !supabase) {
    return { ok: false, error: 'OAuth sign-in requires Global Cloud Sync (Supabase).' };
  }
  const { error } = await supabase.auth.signInWithOAuth({
    provider,
    options: {
      redirectTo: typeof window !== 'undefined' ? window.location.origin : undefined,
    },
  });
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export async function resetPasswordAsync(
  emailInput: string
): Promise<{ ok: true; message: string } | { ok: false; error: string }> {
  const email = emailInput.trim().toLowerCase();
  if (!email.includes('@')) {
    return { ok: false, error: 'Enter the email address on your account.' };
  }
  if (!isOnlineConfigured || !supabase) {
    return { ok: false, error: 'Password reset emails are only available in Global Cloud Sync.' };
  }
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: typeof window !== 'undefined' ? window.location.origin : undefined,
  });
  if (error) return { ok: false, error: error.message };
  return { ok: true, message: `Password reset link sent to ${email}.` };
}

export async function resendConfirmationAsync(
  emailInput: string
): Promise<{ ok: true; message: string } | { ok: false; error: string }> {
  const email = emailInput.trim().toLowerCase();
  if (!email.includes('@')) {
    return { ok: false, error: 'Enter your email address first.' };
  }
  if (!isOnlineConfigured || !supabase) {
    return { ok: false, error: 'Email confirmation is only used in Global Cloud Sync.' };
  }
  const { error } = await supabase.auth.resend({
    type: 'signup',
    email,
  });
  if (error) return { ok: false, error: error.message };
  return { ok: true, message: `Verification email resent to ${email}.` };
}

export async function updatePasswordAsync(
  newPassword: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (newPassword.length < 6) {
    return { ok: false, error: 'New password must be at least 6 characters.' };
  }
  if (!isOnlineConfigured || !supabase) {
    return { ok: false, error: 'Password updates require Global Cloud Sync.' };
  }
  const { error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export async function updateProfileAsync(
  account: UserAccount,
  patch: {
    firstName: string;
    lastName: string;
    country: string;
    avatarId: number;
  }
): Promise<{ ok: true; account: UserAccount } | { ok: false; error: string }> {
  const next: UserAccount = {
    ...account,
    firstName: patch.firstName.trim() || account.username,
    lastName: patch.lastName.trim(),
    country: patch.country || 'Philippines',
    avatarId: patch.avatarId,
  };

  if (isOnlineConfigured && supabase) {
    const { data, error } = await supabase
      .from('profiles')
      .update({
        first_name: next.firstName,
        last_name: next.lastName,
        country: next.country,
        avatar_id: next.avatarId,
      })
      .eq('id', account.id)
      .select('*')
      .single();
    if (error) return { ok: false, error: error.message };
    return { ok: true, account: mapProfileRow(data as Record<string, unknown>, account.email) };
  }

  const accounts = loadAccounts();
  const idx = accounts.findIndex((a) => a.id === account.id);
  if (idx !== -1) {
    accounts[idx] = next;
    saveAccounts(accounts);
  }
  return { ok: true, account: next };
}

export async function logoutAccountAsync(): Promise<void> {
  if (isOnlineConfigured && supabase) {
    await supabase.auth.signOut();
  }
  setActiveSessionAccountId(null);
}

/**
 * Updates ranked Online Human Elo only (never called for AI sparring matches).
 * Uses server-side Postgres RPC when Supabase is configured.
 */
export async function updateAccountAfterMatchAsync(
  account: UserAccount,
  opponentRating: number,
  outcome: 'win' | 'draw' | 'loss'
): Promise<UserAccount> {
  if (isOnlineConfigured && supabase) {
    const { data, error } = await supabase.rpc('record_online_match_elo', {
      p_opponent_rating: opponentRating,
      p_outcome: outcome,
    });
    if (!error && data) {
      return mapProfileRow(data as Record<string, unknown>, account.email);
    }
  }

  const delta = computeEloDelta(account.rating, opponentRating, outcome);
  const updated: UserAccount = {
    ...account,
    rating: Math.max(400, account.rating + delta),
    gamesPlayed: account.gamesPlayed + 1,
    wins: account.wins + (outcome === 'win' ? 1 : 0),
    draws: account.draws + (outcome === 'draw' ? 1 : 0),
    losses: account.losses + (outcome === 'loss' ? 1 : 0),
  };

  const accounts = loadAccounts();
  const idx = accounts.findIndex((a) => a.id === updated.id);
  if (idx !== -1) {
    accounts[idx] = updated;
    saveAccounts(accounts);
  }
  return updated;
}

export async function saveMatchRecordCloudAsync(
  userId: string,
  record: CloudMatchSummary
): Promise<void> {
  if (!isOnlineConfigured || !supabase) return;
  await supabase.from('match_records').insert({
    id: record.id,
    user_id: userId,
    opponent: record.opponent,
    opponent_rating: record.opponentRating,
    mode: record.mode,
    outcome: record.outcome,
    reason: record.reason,
    moves_count: record.movesCount,
    player_side: record.playerSide,
    pgn_moves: record.pgnMoves ?? [],
  });
}

export async function fetchCloudMatchHistoryAsync(
  userId: string
): Promise<CloudMatchSummary[]> {
  if (!isOnlineConfigured || !supabase) return [];
  const { data, error } = await supabase
    .from('match_records')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(30);
  if (error || !data) return [];
  return data.map((row) => ({
    id: String(row.id),
    dateIso: String(row.created_at),
    opponent: String(row.opponent),
    opponentRating: Number(row.opponent_rating ?? 1200),
    mode: (row.mode as CloudMatchSummary['mode']) ?? 'online',
    outcome: (row.outcome as CloudMatchSummary['outcome']) ?? 'draw',
    reason: String(row.reason ?? ''),
    movesCount: Number(row.moves_count ?? 0),
    playerSide: (row.player_side as 'red' | 'blue') ?? 'red',
    pgnMoves: Array.isArray(row.pgn_moves) ? (row.pgn_moves as string[]) : undefined,
  }));
}

export async function fetchLeaderboardAsync(limit = 30): Promise<LeaderboardEntry[]> {
  if (isOnlineConfigured && supabase) {
    const { data, error } = await supabase
      .from('profiles')
      .select('id, username, first_name, last_name, country, avatar_id, avatar_url, rating, games_played, wins, draws, losses')
      .order('rating', { ascending: false })
      .order('wins', { ascending: false })
      .limit(limit);
    if (!error && data) {
      return data.map((r) => {
        const avatarUrl = typeof r.avatar_url === 'string' && r.avatar_url ? r.avatar_url : null;
        seedRemoteAvatarCache(String(r.id), avatarUrl);
        return {
          id: String(r.id),
          username: String(r.username),
          firstName: String(r.first_name ?? ''),
          lastName: String(r.last_name ?? ''),
          country: String(r.country ?? 'Philippines'),
          avatarId: Number(r.avatar_id ?? 0),
          avatarUrl,
          rating: Number(r.rating ?? 1200),
          gamesPlayed: Number(r.games_played ?? 0),
          wins: Number(r.wins ?? 0),
          draws: Number(r.draws ?? 0),
          losses: Number(r.losses ?? 0),
        };
      });
    }
  }
  return loadAccounts()
    .sort((a, b) => b.rating - a.rating)
    .slice(0, limit)
    .map((a) => ({
      id: a.id,
      username: a.username,
      firstName: a.firstName,
      lastName: a.lastName,
      country: a.country,
      avatarId: a.avatarId,
      avatarUrl: a.avatarUrl ?? getCustomAvatarUrl(a.id),
      rating: a.rating,
      gamesPlayed: a.gamesPlayed,
      wins: a.wins,
      draws: a.draws,
      losses: a.losses,
    }));
}

export async function fetchPublicPlayerProfileAsync(
  idOrName: string
): Promise<{ profile: LeaderboardEntry | null; recentMatches: CloudMatchSummary[] }> {
  const key = idOrName.trim();
  if (!key) return { profile: null, recentMatches: [] };

  if (isOnlineConfigured && supabase) {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(key);
    const q = supabase
      .from('profiles')
      .select('id, username, first_name, last_name, country, avatar_id, avatar_url, rating, games_played, wins, draws, losses');
    const { data } = await (isUuid ? q.eq('id', key) : q.ilike('username', key)).maybeSingle();
    if (!data) return { profile: null, recentMatches: [] };

    const avatarUrl = typeof data.avatar_url === 'string' && data.avatar_url ? data.avatar_url : null;
    seedRemoteAvatarCache(String(data.id), avatarUrl);

    const profile: LeaderboardEntry = {
      id: String(data.id),
      username: String(data.username),
      firstName: String(data.first_name ?? ''),
      lastName: String(data.last_name ?? ''),
      country: String(data.country ?? 'Philippines'),
      avatarId: Number(data.avatar_id ?? 0),
      avatarUrl,
      rating: Number(data.rating ?? 1200),
      gamesPlayed: Number(data.games_played ?? 0),
      wins: Number(data.wins ?? 0),
      draws: Number(data.draws ?? 0),
      losses: Number(data.losses ?? 0),
    };
    const recentMatches = await fetchCloudMatchHistoryAsync(profile.id);
    return { profile, recentMatches: recentMatches.slice(0, 8) };
  }

  const localAcc = loadAccounts().find(
    (a) => a.id === key || a.username.toLowerCase() === key.toLowerCase()
  );
  if (!localAcc) return { profile: null, recentMatches: [] };
  return {
    profile: {
      id: localAcc.id,
      username: localAcc.username,
      firstName: localAcc.firstName,
      lastName: localAcc.lastName,
      country: localAcc.country,
      avatarId: localAcc.avatarId,
      avatarUrl: localAcc.avatarUrl ?? getCustomAvatarUrl(localAcc.id),
      rating: localAcc.rating,
      gamesPlayed: localAcc.gamesPlayed,
      wins: localAcc.wins,
      draws: localAcc.draws,
      losses: localAcc.losses,
    },
    recentMatches: [],
  };
}
