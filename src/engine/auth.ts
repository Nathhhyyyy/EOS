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
  rating: number;
  gamesPlayed: number;
  wins: number;
  draws: number;
  losses: number;
  passwordHash: string;
  createdAt: string;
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

function simpleHash(pw: string): string {
  let h = 2166136261;
  for (let i = 0; i < pw.length; i++) {
    h ^= pw.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16);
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
      const fallbackUsername =
        typeof meta.username === 'string' && meta.username.trim()
          ? meta.username.trim()
          : `player_${user.id.slice(0, 6)}`;
      const { data: inserted } = await supabase
        .from('profiles')
        .upsert({
          id: user.id,
          username: fallbackUsername,
          first_name: typeof meta.first_name === 'string' ? meta.first_name : fallbackUsername,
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
    return {
      id: prof.id,
      username: prof.username,
      firstName: prof.first_name ?? '',
      lastName: prof.last_name ?? '',
      email: user.email ?? '',
      country: prof.country ?? 'Philippines',
      avatarId: prof.avatar_id ?? 0,
      rating: prof.rating ?? 1200,
      gamesPlayed: prof.games_played ?? 0,
      wins: prof.wins ?? 0,
      draws: prof.draws ?? 0,
      losses: prof.losses ?? 0,
      passwordHash: '',
      createdAt: prof.created_at ?? new Date().toISOString(),
    };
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

export async function logoutAccountAsync(): Promise<void> {
  if (isOnlineConfigured && supabase) {
    await supabase.auth.signOut();
  }
  setActiveSessionAccountId(null);
}

export async function updateAccountAfterMatchAsync(
  account: UserAccount,
  opponentRating: number,
  outcome: 'win' | 'draw' | 'loss'
): Promise<UserAccount> {
  const delta = computeEloDelta(account.rating, opponentRating, outcome);
  const updated: UserAccount = {
    ...account,
    rating: Math.max(400, account.rating + delta),
    gamesPlayed: account.gamesPlayed + 1,
    wins: account.wins + (outcome === 'win' ? 1 : 0),
    draws: account.draws + (outcome === 'draw' ? 1 : 0),
    losses: account.losses + (outcome === 'loss' ? 1 : 0),
  };

  if (isOnlineConfigured && supabase) {
    await supabase
      .from('profiles')
      .update({
        rating: updated.rating,
        games_played: updated.gamesPlayed,
        wins: updated.wins,
        draws: updated.draws,
        losses: updated.losses,
      })
      .eq('id', updated.id);
    return updated;
  }

  const accounts = loadAccounts();
  const idx = accounts.findIndex((a) => a.id === updated.id);
  if (idx !== -1) {
    accounts[idx] = updated;
    saveAccounts(accounts);
  }
  return updated;
}
