-- EOS Philippine Chess · Supabase Schema for Global Online Accounts, Tournaments & Live 1v1 Matches
-- Run via Supabase MCP migration or Supabase SQL Editor, then set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in Render/Vercel.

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

create index if not exists profiles_username_lower_idx
  on public.profiles (lower(username));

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

create index if not exists tournaments_host_id_idx
  on public.tournaments (host_id);

create table if not exists public.online_matches (
  id text primary key,
  tournament_id text references public.tournaments(id) on delete cascade,
  red_player_id text not null,
  blue_player_id text not null,
  state jsonb not null,
  updated_at timestamptz default now()
);

create index if not exists online_matches_tournament_id_idx
  on public.online_matches (tournament_id);

alter table public.profiles enable row level security;
alter table public.tournaments enable row level security;
alter table public.online_matches enable row level security;

-- Public read access for lobby standings & live games
create policy "Profiles readable by everyone"
  on public.profiles for select
  using (true);

create policy "Users insert own profile"
  on public.profiles for insert
  to authenticated
  with check ((select auth.uid()) = id);

create policy "Users update own profile"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

create policy "Tournaments readable by everyone"
  on public.tournaments for select
  using (true);

create policy "Authenticated users create tournaments"
  on public.tournaments for insert
  to authenticated
  with check ((select auth.uid()) = host_id or host_id is null);

create policy "Authenticated users update tournaments"
  on public.tournaments for update
  to authenticated
  using (true)
  with check (true);

create policy "Matches readable by everyone"
  on public.online_matches for select
  using (true);

create policy "Authenticated users insert matches"
  on public.online_matches for insert
  to authenticated
  with check (true);

create policy "Authenticated users update matches"
  on public.online_matches for update
  to authenticated
  using (true)
  with check (true);

-- Enable Realtime on tournaments and online_matches
alter publication supabase_realtime add table public.tournaments;
alter publication supabase_realtime add table public.online_matches;

-- Auto-create profile row on signup (works even when email confirmation is enabled)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, username, first_name, last_name, country, avatar_id, rating)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data->>'username'), ''), 'player_' || left(new.id::text, 6)),
    coalesce(new.raw_user_meta_data->>'first_name', ''),
    coalesce(new.raw_user_meta_data->>'last_name', ''),
    coalesce(nullif(new.raw_user_meta_data->>'country', ''), 'Philippines'),
    coalesce((new.raw_user_meta_data->>'avatar_id')::int, 0),
    1200
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create or replace trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

revoke all on function public.handle_new_user() from public, anon, authenticated;

-- Resolve username -> email during login without exposing emails publicly
create or replace function public.get_email_by_username(lookup_username text)
returns text
language sql
security definer
set search_path = ''
as $$
  select u.email
  from public.profiles p
  join auth.users u on u.id = p.id
  where lower(p.username) = lower(trim(lookup_username))
  limit 1;
$$;

grant execute on function public.get_email_by_username(text) to anon, authenticated;
