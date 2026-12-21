-- EOS Philippine Chess · Supabase Schema for Global Online Accounts, Tournaments & Live 1v1 Matches
-- Run this inside your Supabase SQL Editor, then set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in Vercel.

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null,
  first_name text default '',
  last_name text default '',
  country text default 'Philippines',
  avatar_id int default 0,
  rating int default 1200,
  games_played int default 0,
  wins int default 0,
  draws int default 0,
  losses int default 0,
  created_at timestamptz default now()
);

create table if not exists public.tournaments (
  id text primary key,
  title text not null,
  format text not null default 'Swiss',
  minutes int not null default 5,
  increment int not null default 3,
  total_rounds int not null default 3,
  current_round int not null default 0,
  status text not null default 'open', -- open | active | completed
  host_id uuid references public.profiles(id) on delete set null,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.online_matches (
  id text primary key,
  tournament_id text references public.tournaments(id) on delete cascade,
  red_player_id text not null,
  blue_player_id text not null,
  state jsonb not null,
  updated_at timestamptz default now()
);

alter table public.profiles enable row level security;
alter table public.tournaments enable row level security;
alter table public.online_matches enable row level security;

-- Public read access for lobby standings & live games
create policy "Profiles readable by everyone" on public.profiles for select using (true);
create policy "Users update own profile" on public.profiles for update using (auth.uid() = id);
create policy "Users insert own profile" on public.profiles for insert with check (auth.uid() = id);

create policy "Tournaments readable by everyone" on public.tournaments for select using (true);
create policy "Authenticated users create tournaments" on public.tournaments for insert with check (auth.role() = 'authenticated');
create policy "Authenticated users update tournaments" on public.tournaments for update using (auth.role() = 'authenticated');

create policy "Matches readable by everyone" on public.online_matches for select using (true);
create policy "Authenticated users upsert matches" on public.online_matches for insert with check (auth.role() = 'authenticated');
create policy "Authenticated users update matches" on public.online_matches for update using (auth.role() = 'authenticated');

-- Enable Realtime on tournaments and online_matches
alter publication supabase_realtime add table public.tournaments;
alter publication supabase_realtime add table public.online_matches;
