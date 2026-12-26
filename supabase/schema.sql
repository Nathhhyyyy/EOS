-- EOS Philippine Chess · Supabase Schema for Global Online Accounts, Tournaments & Live 1v1 Matches
-- Run via Supabase MCP migration or Supabase SQL Editor, then set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in Render/Vercel.

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null,
  first_name text default '',
  last_name text default '',
  country text default 'Philippines',
  avatar_id int default 0,
  avatar_url text default null,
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
  insert into public.profiles (id, username, first_name, last_name, country, avatar_id, avatar_url, rating)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data->>'username'), ''), 'player_' || left(new.id::text, 6)),
    coalesce(new.raw_user_meta_data->>'first_name', ''),
    coalesce(new.raw_user_meta_data->>'last_name', ''),
    coalesce(nullif(new.raw_user_meta_data->>'country', ''), 'Philippines'),
    coalesce((new.raw_user_meta_data->>'avatar_id')::int, 0),
    nullif(trim(coalesce(new.raw_user_meta_data->>'avatar_url', '')), ''),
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

-- Cloud match history records
create table if not exists public.match_records (
  id text primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  opponent text not null,
  opponent_rating int not null default 1200,
  mode text not null default 'online',
  outcome text not null,
  reason text not null default '',
  moves_count int not null default 0,
  player_side text not null default 'red',
  pgn_moves jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists match_records_user_id_created_idx
  on public.match_records (user_id, created_at desc);

alter table public.match_records enable row level security;

create policy "Match records readable by everyone"
  on public.match_records for select
  using (true);

create policy "Users insert own match records"
  on public.match_records for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Hosts delete own tournaments"
  on public.tournaments for delete
  to authenticated
  using ((select auth.uid()) = host_id);

create policy "Players delete own waiting room"
  on public.online_matches for delete
  to authenticated
  using (
    red_player_id = (select auth.uid())::text
    or blue_player_id = (select auth.uid())::text
  );

create or replace function public.record_online_match_elo(
  p_opponent_rating int,
  p_outcome text
)
returns public.profiles
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_prof public.profiles;
  v_expected double precision;
  v_actual double precision;
  v_delta int;
  v_next_rating int;
begin
  if v_uid is null then
    raise exception 'Authentication required to record online Elo.';
  end if;
  if p_outcome not in ('win', 'draw', 'loss') then
    raise exception 'Invalid outcome: %', p_outcome;
  end if;

  select * into v_prof from public.profiles where id = v_uid for update;
  if not found then
    raise exception 'Profile not found.';
  end if;

  v_expected := 1.0 / (1.0 + power(10.0, (coalesce(p_opponent_rating, 1200) - v_prof.rating)::double precision / 400.0));
  v_actual := case when p_outcome = 'win' then 1.0 when p_outcome = 'draw' then 0.5 else 0.0 end;
  v_delta := round(32.0 * (v_actual - v_expected))::int;
  v_next_rating := greatest(400, v_prof.rating + v_delta);

  update public.profiles
  set
    rating = v_next_rating,
    games_played = games_played + 1,
    wins = wins + case when p_outcome = 'win' then 1 else 0 end,
    draws = draws + case when p_outcome = 'draw' then 1 else 0 end,
    losses = losses + case when p_outcome = 'loss' then 1 else 0 end
  where id = v_uid
  returning * into v_prof;

  return v_prof;
end;
$$;

grant execute on function public.record_online_match_elo(int, text) to authenticated;

create or replace function public.join_online_room_atomic(
  p_room_id text,
  p_guest_id text,
  p_guest_name text,
  p_guest_rating int,
  p_guest_avatar_id int,
  p_password text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_row public.online_matches;
  v_room jsonb;
  v_host_side text;
  v_expected_pw text;
  v_new_room jsonb;
  v_new_state jsonb;
begin
  if v_uid is null then
    raise exception 'Please sign in to join an online 1v1 table.';
  end if;

  select * into v_row from public.online_matches where id = p_room_id for update;
  if not found then
    raise exception 'Room no longer exists.';
  end if;

  v_room := coalesce(v_row.state->'room', '{}'::jsonb);
  if coalesce(v_room->>'status', '') <> 'waiting' then
    raise exception 'This table is already full or finished.';
  end if;

  if coalesce(v_room->>'hostId', '') = p_guest_id then
    raise exception 'You are already hosting this table.';
  end if;

  v_expected_pw := coalesce(v_room->>'password', '');
  if v_expected_pw <> '' and v_expected_pw <> coalesce(p_password, '') then
    raise exception 'Incorrect room password.';
  end if;

  v_host_side := coalesce(v_room->>'hostSide', 'red');

  v_new_room := v_room || jsonb_build_object(
    'guestId', p_guest_id,
    'guestName', p_guest_name,
    'guestRating', p_guest_rating,
    'guestAvatarId', p_guest_avatar_id,
    'status', 'playing'
  );

  v_new_state := coalesce(v_row.state, '{}'::jsonb) || jsonb_build_object(
    'room', v_new_room,
    'senderClientId', p_guest_id,
    'seq', (extract(epoch from now()) * 1000)::bigint
  );

  update public.online_matches
  set
    red_player_id = case when v_host_side = 'red' then v_row.red_player_id else p_guest_id end,
    blue_player_id = case when v_host_side = 'blue' then v_row.blue_player_id else p_guest_id end,
    state = v_new_state,
    updated_at = now()
  where id = p_room_id;

  return v_new_room;
end;
$$;

grant execute on function public.join_online_room_atomic(text, text, text, int, int, text) to authenticated;
