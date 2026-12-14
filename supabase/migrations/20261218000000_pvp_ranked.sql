-- =============================================================================
-- Ranked PvP for Sing & Learn (songs) and Scene Practice (TV & movie clips)
--
-- How a match works:
--   1. Both players join a queue (mode, English level, genre or "any").
--      pvp_queue_join / pvp_queue_poll pair them: same level first (±1 level after
--      waiting a bit), same genre preferred, closest rating (the window widens with time).
--   2. The server picks ONE song/scene of that genre whose difficulty fits the level
--      (the lower level of the two players, so it's fair for both) and a shared seed:
--      both get exactly the same gaps.
--   3. Each player plays at their own pace. Every answer goes through pvp_answer: the
--      SERVER keeps the score (same formula as the solo leaderboards).
--   4. The match ends when both finished, when one finished and the other stopped
--      playing, on forfeit, or at the deadline. Higher score wins (same score = draw).
--   5. Ratings (Elo) are kept per mode and per monthly season. A new season starts
--      halfway between your last rating and 1000 (soft reset). Tiers are shown in the app.
--
-- Security (same rules as the vocabulary duels):
--   * Clients never write tables: everything goes through security-definer RPCs that
--     check an AAL2 session (public.duel_require_auth) and that you are in the match.
--   * Players can only read their own matches/queue rows (RLS). Leaderboards are RPCs.
--   * Limitation (same as songs/scenes/arcade): whether an answer was right is reported
--     by the browser (lyrics come from LRCLIB), but order, pace, limits and scoring are
--     enforced here.
--
-- Hooks for the rewards system (20261217100000_rewards.sql), called only if it is installed:
--   * pvp_resolve → public.reward_grant(...) 'duel_win' / 'duel' per match (idempotent).
--   * pvp_send_sticker → public.pvp_sticker_post(...) for unlocked stickers.
-- The 8 free emotes (pvp_send_emote / pvp_emote_allowed) work without it.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
create or replace function public.pvp_level_index(p_level text)
returns int
language sql
immutable
set search_path = ''
as $$ select array_position(array['a1', 'a2', 'b1', 'b2', 'c1', 'c2'], p_level); $$;

-- Difficulty (0–100) that fits each level best (same scale as the solo catalogues).
create or replace function public.pvp_target_difficulty(p_level text)
returns int
language sql
immutable
set search_path = ''
as $$ select (array[15, 25, 35, 50, 65, 80])[public.pvp_level_index(p_level)]; $$;

create or replace function public.pvp_season()
returns text
language sql
stable
set search_path = ''
as $$ select to_char(now() at time zone 'utc', 'YYYY-MM'); $$;

create or replace function public.pvp_valid_genre(p_mode text, p_genre text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_genre = 'any'
    or (p_mode = 'song' and p_genre in ('ballad', 'pop', 'folk', 'electronic', 'rock', 'funk', 'hiphop', 'rap'))
    or (p_mode = 'scene' and p_genre in ('animation', 'sitcom', 'comedy', 'drama', 'scifi', 'thriller'));
$$;

-- Items that are never picked for PvP (explicit songs: the other player didn't choose them).
-- When a new explicit song is added, add it here too (a test checks it).
create table if not exists public.pvp_excluded_items (
  mode text not null check (mode in ('song', 'scene')),
  item text not null,
  primary key (mode, item)
);
alter table public.pvp_excluded_items enable row level security;
alter table public.pvp_excluded_items force row level security;
revoke all on public.pvp_excluded_items from anon, authenticated;
grant select, insert, update, delete on public.pvp_excluded_items to service_role;

insert into public.pvp_excluded_items (mode, item) values
  ('song', 'eminem-lose-yourself'),
  ('song', 'kendrick-lamar-humble'),
  ('song', 'eminem-rap-god'),
  ('song', 'kanye-west-stronger'),
  ('song', 'eminem-without-me'),
  ('song', 'eminem-the-real-slim-shady'),
  ('song', 'eminem-godzilla'),
  ('song', 'kendrick-lamar-alright')
on conflict do nothing;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------
create table if not exists public.pvp_ratings (
  user_id    uuid not null references auth.users (id) on delete cascade,
  mode       text not null check (mode in ('song', 'scene')),
  season     text not null check (season ~ '^\d{4}-\d{2}$'),
  rating     int not null default 1000,
  peak       int not null default 1000,
  games      int not null default 0,
  wins       int not null default 0,
  losses     int not null default 0,
  draws      int not null default 0,
  win_streak int not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, mode, season)
);
create index if not exists pvp_ratings_board_idx on public.pvp_ratings (mode, season, rating desc);

create table if not exists public.pvp_queue (
  user_id   uuid primary key references auth.users (id) on delete cascade,
  mode      text not null check (mode in ('song', 'scene')),
  level     text not null check (level in ('a1', 'a2', 'b1', 'b2', 'c1', 'c2')),
  genre     text not null,
  rating    int not null,
  joined_at timestamptz not null default now(),
  seen_at   timestamptz not null default now()
);

create table if not exists public.pvp_matches (
  id            uuid primary key default gen_random_uuid(),
  mode          text not null check (mode in ('song', 'scene')),
  item          text not null,
  genre         text not null,
  level         text not null check (level in ('a1', 'a2', 'b1', 'b2', 'c1', 'c2')),
  difficulty    int not null,
  duration_s    int not null,
  points        int not null,
  max_gaps      int not null,
  seed          int not null,
  season        text not null,
  p1            uuid not null references auth.users (id) on delete cascade,
  p2            uuid not null references auth.users (id) on delete cascade,
  p1_name       text not null,
  p2_name       text not null,
  p1_rating     int not null,
  p2_rating     int not null,
  p1_gaps       int,
  p2_gaps       int,
  p1_score      int not null default 0,
  p2_score      int not null default 0,
  p1_answered   int not null default 0,
  p2_answered   int not null default 0,
  p1_correct    int not null default 0,
  p2_correct    int not null default 0,
  p1_streak     int not null default 0,
  p2_streak     int not null default 0,
  p1_best       int not null default 0,
  p2_best       int not null default 0,
  p1_last       timestamptz not null default now(),
  p2_last       timestamptz not null default now(),
  p1_done       boolean not null default false,
  p2_done       boolean not null default false,
  status        text not null default 'active' check (status in ('active', 'finished')),
  winner        uuid,
  finish_reason text check (finish_reason in ('score', 'forfeit', 'abandon', 'timeout')),
  p1_delta      int,
  p2_delta      int,
  created_at    timestamptz not null default now(),
  deadline      timestamptz not null,
  finished_at   timestamptz,
  constraint pvp_matches_distinct check (p1 <> p2)
);
create index if not exists pvp_matches_p1_idx on public.pvp_matches (p1, status, created_at desc);
create index if not exists pvp_matches_p2_idx on public.pvp_matches (p2, status, created_at desc);

-- Emotes / stickers sent during a match (hook for the rewards system).
create table if not exists public.pvp_emotes (
  id         bigint generated always as identity primary key,
  match_id   uuid not null references public.pvp_matches (id) on delete cascade,
  sender     uuid not null,
  emote      text not null check (emote ~ '^[a-z0-9:_-]{1,40}$'),
  created_at timestamptz not null default now()
);
create index if not exists pvp_emotes_match_idx on public.pvp_emotes (match_id, id);

alter table public.pvp_ratings enable row level security;
alter table public.pvp_ratings force row level security;
alter table public.pvp_queue enable row level security;
alter table public.pvp_queue force row level security;
alter table public.pvp_matches enable row level security;
alter table public.pvp_matches force row level security;
alter table public.pvp_emotes enable row level security;
alter table public.pvp_emotes force row level security;

revoke all on public.pvp_ratings from anon, authenticated;
revoke all on public.pvp_queue from anon, authenticated;
revoke all on public.pvp_matches from anon, authenticated;
revoke all on public.pvp_emotes from anon, authenticated;
grant select on public.pvp_matches to authenticated;
grant select on public.pvp_emotes to authenticated;
grant select, insert, update, delete on public.pvp_ratings to service_role;
grant select, insert, update, delete on public.pvp_queue to service_role;
grant select, insert, update, delete on public.pvp_matches to service_role;
grant select, insert, update, delete on public.pvp_emotes to service_role;

drop policy if exists "pvp_matches_select_player" on public.pvp_matches;
create policy "pvp_matches_select_player" on public.pvp_matches
  for select to authenticated
  using ((select auth.uid()) in (p1, p2) and (select public.is_fully_authenticated()));

drop policy if exists "pvp_emotes_select_player" on public.pvp_emotes;
create policy "pvp_emotes_select_player" on public.pvp_emotes
  for select to authenticated
  using (
    (select public.is_fully_authenticated())
    and exists (select 1 from public.pvp_matches m where m.id = match_id and (select auth.uid()) in (m.p1, m.p2))
  );

-- Realtime: players get their match updates and emotes live (RLS applies).
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'pvp_matches') then
      alter publication supabase_realtime add table public.pvp_matches;
    end if;
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'pvp_emotes') then
      alter publication supabase_realtime add table public.pvp_emotes;
    end if;
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Rating of a player this season (created on first use, with soft reset)
-- ---------------------------------------------------------------------------
create or replace function public.pvp_rating_row(p_user uuid, p_mode text)
returns public.pvp_ratings
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  r public.pvp_ratings;
  v_season text := public.pvp_season();
  v_prev int;
begin
  select * into r from public.pvp_ratings where user_id = p_user and mode = p_mode and season = v_season;
  if found then
    return r;
  end if;
  select rating into v_prev from public.pvp_ratings
    where user_id = p_user and mode = p_mode and season < v_season
    order by season desc limit 1;
  insert into public.pvp_ratings (user_id, mode, season, rating, peak)
  values (p_user, p_mode, v_season, 1000 + coalesce((v_prev - 1000) / 2, 0), 1000 + coalesce((v_prev - 1000) / 2, 0))
  on conflict (user_id, mode, season) do nothing;
  select * into r from public.pvp_ratings where user_id = p_user and mode = p_mode and season = v_season;
  return r;
end;
$$;
revoke all on function public.pvp_rating_row(uuid, text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Pick a song/scene for a match: genre (or any), difficulty close to the level target,
-- a bit of randomness so it's not always the same one.
-- ---------------------------------------------------------------------------
create or replace function public.pvp_pick_item(p_mode text, p_level text, p_genre text)
returns table (item text, genre text, difficulty int, duration_s int)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_target int := public.pvp_target_difficulty(p_level);
begin
  return query
  select x.id, x.genre, x.difficulty, x.duration_s
  from (
    select c.id, c.genre, c.difficulty, c.duration_s from public.song_catalog c where p_mode = 'song'
    union all
    select c.id, c.genre, c.difficulty, c.duration_s from public.scene_catalog c where p_mode = 'scene'
  ) x
  where (p_genre = 'any' or x.genre = p_genre)
    and not exists (select 1 from public.pvp_excluded_items e where e.mode = p_mode and e.item = x.id)
  order by abs(x.difficulty - v_target) + random() * 15
  limit 1;
end;
$$;
revoke all on function public.pvp_pick_item(text, text, text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Matchmaking: try to pair p_user (already in the queue) with someone compatible.
-- Called with the per-mode advisory lock held.
-- ---------------------------------------------------------------------------
create or replace function public.pvp_try_match(p_user uuid)
returns public.pvp_matches
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  me public.pvp_queue;
  foe public.pvp_queue;
  m public.pvp_matches;
  v_wait numeric;
  v_level text;
  v_genre text;
  v_item text;
  v_item_genre text;
  v_diff int;
  v_dur int;
  v_points int;
  v_max int;
begin
  select * into me from public.pvp_queue where user_id = p_user;
  if not found then
    return null;
  end if;
  v_wait := extract(epoch from now() - me.joined_at);

  select q.* into foe
  from public.pvp_queue q
  where q.user_id <> me.user_id
    and q.mode = me.mode
    and q.seen_at > now() - interval '15 seconds'
    -- Same level; after 20 s of waiting (either player) also one level up or down.
    and abs(public.pvp_level_index(q.level) - public.pvp_level_index(me.level))
        <= case when greatest(v_wait, extract(epoch from now() - q.joined_at)) >= 20 then 1 else 0 end
    and (me.genre = 'any' or q.genre = 'any' or q.genre = me.genre)
    -- Rating window: ±150, +10 per second of waiting (up to ±800).
    and abs(q.rating - me.rating) <= least(800, 150 + 10 * greatest(v_wait, extract(epoch from now() - q.joined_at)))
    -- Don't face the same rival twice in a row within 2 minutes (if there are others).
    and not exists (
      select 1 from public.pvp_matches pm
      where pm.created_at > now() - interval '2 minutes'
        and ((pm.p1 = me.user_id and pm.p2 = q.user_id) or (pm.p1 = q.user_id and pm.p2 = me.user_id))
        and exists (select 1 from public.pvp_queue o where o.mode = me.mode and o.user_id not in (me.user_id, q.user_id))
    )
  order by
    abs(public.pvp_level_index(q.level) - public.pvp_level_index(me.level)),
    (q.genre = me.genre) desc,
    abs(q.rating - me.rating),
    q.joined_at
  limit 1
  for update skip locked;

  if not found then
    return null;
  end if;

  -- The easier level of the two (fair for the weaker player); the specific genre wins over "any".
  v_level := case when public.pvp_level_index(foe.level) < public.pvp_level_index(me.level) then foe.level else me.level end;
  v_genre := case when me.genre <> 'any' then me.genre when foe.genre <> 'any' then foe.genre else 'any' end;
  select p.item, p.genre, p.difficulty, p.duration_s into v_item, v_item_genre, v_diff, v_dur
    from public.pvp_pick_item(me.mode, v_level, v_genre) p;
  if v_item is null and v_genre <> 'any' then
    select p.item, p.genre, p.difficulty, p.duration_s into v_item, v_item_genre, v_diff, v_dur
      from public.pvp_pick_item(me.mode, v_level, 'any') p;
  end if;
  if v_item is null then
    return null;
  end if;

  if me.mode = 'song' then
    select l.points, l.max_gaps into v_points, v_max from public.song_levels l where l.level = v_level;
  else
    select l.points, l.max_gaps into v_points, v_max from public.scene_levels l where l.level = v_level;
  end if;

  delete from public.pvp_queue where user_id in (me.user_id, foe.user_id);

  insert into public.pvp_matches (
    mode, item, genre, level, difficulty, duration_s, points, max_gaps, seed, season,
    p1, p2, p1_name, p2_name, p1_rating, p2_rating, deadline
  ) values (
    me.mode, v_item, v_item_genre, v_level, v_diff, v_dur, v_points, v_max,
    floor(random() * 2147483647)::int, public.pvp_season(),
    foe.user_id, me.user_id, public.duel_username(foe.user_id), public.duel_username(me.user_id),
    foe.rating, me.rating,
    -- Time to load, watch/listen (pauses at every gap) and answer: 4× the length + 5 min.
    now() + make_interval(secs => v_dur * 4 + 300)
  )
  returning * into m;
  return m;
end;
$$;
revoke all on function public.pvp_try_match(uuid) from public, anon, authenticated;

-- My active match (if any), resolving it first if its time is up.
create or replace function public.pvp_active_match(p_user uuid)
returns public.pvp_matches
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  m public.pvp_matches;
begin
  select * into m from public.pvp_matches
    where status = 'active' and p_user in (p1, p2)
    order by created_at desc limit 1;
  if not found then
    return null;
  end if;
  m := public.pvp_maybe_resolve(m.id);
  if m.status = 'active' then
    return m;
  end if;
  return null;
end;
$$;

-- ---------------------------------------------------------------------------
-- Resolve a match when it's over and update the ratings (Elo).
-- ---------------------------------------------------------------------------
create or replace function public.pvp_resolve(p_match uuid, p_reason text, p_winner uuid)
returns public.pvp_matches
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  m public.pvp_matches;
  r1 public.pvp_ratings;
  r2 public.pvp_ratings;
  v_s1 numeric;
  v_e1 numeric;
  v_k1 int;
  v_k2 int;
  v_d1 int;
  v_d2 int;
begin
  select * into m from public.pvp_matches where id = p_match for update;
  if not found or m.status <> 'active' then
    return m;
  end if;
  r1 := public.pvp_rating_row(m.p1, m.mode);
  r2 := public.pvp_rating_row(m.p2, m.mode);
  -- Ratings of the season the match was played in (a match that crosses midnight of the
  -- 1st counts for the new season).
  v_s1 := case when p_winner is null then 0.5 when p_winner = m.p1 then 1 else 0 end;
  v_e1 := 1 / (1 + power(10::numeric, (r2.rating - r1.rating) / 400.0));
  -- K = 40 during the first 10 games (placement), then 24.
  v_k1 := case when r1.games < 10 then 40 else 24 end;
  v_k2 := case when r2.games < 10 then 40 else 24 end;
  v_d1 := round(v_k1 * (v_s1 - v_e1))::int;
  v_d2 := round(v_k2 * ((1 - v_s1) - (1 - v_e1)))::int;
  -- A win always gives at least +1 and a loss at most −1 … and nobody goes below 100.
  if v_s1 = 1 then v_d1 := greatest(v_d1, 1); v_d2 := least(v_d2, -1); end if;
  if v_s1 = 0 then v_d1 := least(v_d1, -1); v_d2 := greatest(v_d2, 1); end if;
  v_d1 := greatest(v_d1, 100 - r1.rating);
  v_d2 := greatest(v_d2, 100 - r2.rating);

  update public.pvp_ratings set
    rating = rating + v_d1,
    peak = greatest(peak, rating + v_d1),
    games = games + 1,
    wins = wins + (case when v_s1 = 1 then 1 else 0 end),
    losses = losses + (case when v_s1 = 0 then 1 else 0 end),
    draws = draws + (case when v_s1 = 0.5 then 1 else 0 end),
    win_streak = case when v_s1 = 1 then win_streak + 1 else 0 end,
    updated_at = now()
  where user_id = m.p1 and mode = m.mode and season = r1.season;
  update public.pvp_ratings set
    rating = rating + v_d2,
    peak = greatest(peak, rating + v_d2),
    games = games + 1,
    wins = wins + (case when v_s1 = 0 then 1 else 0 end),
    losses = losses + (case when v_s1 = 1 then 1 else 0 end),
    draws = draws + (case when v_s1 = 0.5 then 1 else 0 end),
    win_streak = case when v_s1 = 0 then win_streak + 1 else 0 end,
    updated_at = now()
  where user_id = m.p2 and mode = m.mode and season = r2.season;

  update public.pvp_matches set
    status = 'finished',
    winner = p_winner,
    finish_reason = p_reason,
    p1_delta = v_d1,
    p2_delta = v_d2,
    finished_at = now()
  where id = p_match
  returning * into m;

  -- Rewards (XP/coins) if the rewards system is installed. Winner: 'duel_win'; the other
  -- player gets 'duel' only if they really played (at least half of their gaps).
  -- Idempotent per (user, source, match id). Never blocks the result.
  if to_regprocedure('public.reward_grant(uuid,text,text,integer,integer,integer,jsonb)') is not null then
    begin
      if p_winner is not null and (case when p_winner = m.p1 then m.p1_answered else m.p2_answered end) > 0 then
        execute 'select public.reward_grant($1, $2, $3, $4, $5, $6, $7)'
          using p_winner, 'duel_win', m.id::text, 50, 25, 0, jsonb_build_object('mode', m.mode, 'item', m.item);
      end if;
      if (p_winner is distinct from m.p1) and m.p1_gaps is not null and m.p1_answered * 2 >= m.p1_gaps then
        execute 'select public.reward_grant($1, $2, $3, $4, $5, $6, $7)'
          using m.p1, 'duel', m.id::text, 20, 8, 0, jsonb_build_object('mode', m.mode, 'item', m.item);
      end if;
      if (p_winner is distinct from m.p2) and m.p2_gaps is not null and m.p2_answered * 2 >= m.p2_gaps then
        execute 'select public.reward_grant($1, $2, $3, $4, $5, $6, $7)'
          using m.p2, 'duel', m.id::text, 20, 8, 0, jsonb_build_object('mode', m.mode, 'item', m.item);
      end if;
    exception when others then
      raise warning 'pvp rewards skipped: %', sqlerrm;
    end;
  end if;
  return m;
end;
$$;
revoke all on function public.pvp_resolve(uuid, text, uuid) from public, anon, authenticated;

-- Ends the match if it's time: both done · one done and the other idle 2.5 min · deadline.
-- To finish, at least half of the song/scene must have passed since the start.
create or replace function public.pvp_maybe_resolve(p_match uuid)
returns public.pvp_matches
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  m public.pvp_matches;
  v_reason text;
  v_min_ok boolean;
begin
  select * into m from public.pvp_matches where id = p_match for update;
  if not found or m.status <> 'active' then
    return m;
  end if;
  v_min_ok := now() >= m.created_at + make_interval(secs => m.duration_s * 0.5);
  if now() >= m.deadline then
    v_reason := 'timeout';
  elsif v_min_ok and m.p1_done and m.p2_done then
    v_reason := 'score';
  elsif v_min_ok and ((m.p1_done and m.p2_last < now() - interval '150 seconds')
                   or (m.p2_done and m.p1_last < now() - interval '150 seconds')) then
    v_reason := 'abandon';
  else
    return m;
  end if;
  return public.pvp_resolve(
    p_match, v_reason,
    case when m.p1_score > m.p2_score then m.p1 when m.p2_score > m.p1_score then m.p2 else null end
  );
end;
$$;
revoke all on function public.pvp_maybe_resolve(uuid) from public, anon, authenticated;
revoke all on function public.pvp_active_match(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- RPC: join the queue (returns the match if one was found right away)
-- ---------------------------------------------------------------------------
create or replace function public.pvp_queue_join(p_mode text, p_level text, p_genre text)
returns public.pvp_matches
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.duel_require_auth();
  m public.pvp_matches;
  r public.pvp_ratings;
begin
  if p_mode not in ('song', 'scene') then
    raise exception 'invalid_mode';
  end if;
  if public.pvp_level_index(p_level) is null then
    raise exception 'invalid_level';
  end if;
  if p_genre is null or not public.pvp_valid_genre(p_mode, p_genre) then
    raise exception 'invalid_genre';
  end if;
  -- Already in a match? Go back to it.
  m := public.pvp_active_match(v_uid);
  if m.id is not null then
    delete from public.pvp_queue where user_id = v_uid;
    return m;
  end if;
  if (select count(*) from public.pvp_matches where v_uid in (p1, p2) and created_at > now() - interval '1 hour') >= 30 then
    raise exception 'rate_limited';
  end if;
  perform pg_advisory_xact_lock(hashtext('pvp-queue-' || p_mode));
  r := public.pvp_rating_row(v_uid, p_mode);
  insert into public.pvp_queue as q (user_id, mode, level, genre, rating, joined_at, seen_at)
  values (v_uid, p_mode, p_level, p_genre, r.rating, now(), now())
  on conflict (user_id) do update set
    mode = excluded.mode, level = excluded.level, genre = excluded.genre, rating = excluded.rating,
    joined_at = case when q.mode = excluded.mode and q.level = excluded.level and q.genre = excluded.genre
                     then q.joined_at else now() end,
    seen_at = now();
  delete from public.pvp_queue where seen_at < now() - interval '1 minute';
  return public.pvp_try_match(v_uid);
end;
$$;

-- RPC: still searching? (call every ~2 s; returns the match once paired)
create or replace function public.pvp_queue_poll()
returns public.pvp_matches
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.duel_require_auth();
  m public.pvp_matches;
  v_mode text;
begin
  m := public.pvp_active_match(v_uid);
  if m.id is not null then
    return m;
  end if;
  select mode into v_mode from public.pvp_queue where user_id = v_uid;
  if not found then
    raise exception 'not_queued';
  end if;
  perform pg_advisory_xact_lock(hashtext('pvp-queue-' || v_mode));
  update public.pvp_queue set seen_at = now() where user_id = v_uid;
  return public.pvp_try_match(v_uid);
end;
$$;

create or replace function public.pvp_queue_leave()
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.duel_require_auth();
begin
  delete from public.pvp_queue where user_id = v_uid;
end;
$$;

-- How many players are searching right now, per mode and level (for the lobby).
create or replace function public.pvp_queue_counts()
returns table (mode text, level text, players bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.duel_require_auth();
  return query
  select q.mode, q.level, count(*)::bigint from public.pvp_queue q
  where q.seen_at > now() - interval '15 seconds'
  group by q.mode, q.level;
end;
$$;

-- ---------------------------------------------------------------------------
-- RPCs during the match
-- ---------------------------------------------------------------------------
-- Ready: the client says how many gaps its exercise has (same seed → same gaps for both).
create or replace function public.pvp_ready(p_match uuid, p_gaps int)
returns public.pvp_matches
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.duel_require_auth();
  m public.pvp_matches;
begin
  select * into m from public.pvp_matches where id = p_match and v_uid in (p1, p2) for update;
  if not found then
    raise exception 'not_found';
  end if;
  if m.status <> 'active' then
    raise exception 'not_active';
  end if;
  if p_gaps is null or p_gaps < 1 or p_gaps > m.max_gaps then
    raise exception 'invalid_gaps';
  end if;
  if v_uid = m.p1 then
    if m.p1_gaps is not null then return m; end if;
    update public.pvp_matches set p1_gaps = p_gaps, p1_last = now() where id = p_match returning * into m;
  else
    if m.p2_gaps is not null then return m; end if;
    update public.pvp_matches set p2_gaps = p_gaps, p2_last = now() where id = p_match returning * into m;
  end if;
  return m;
end;
$$;

create or replace function public.pvp_answer(p_match uuid, p_q int, p_correct boolean)
returns public.pvp_matches
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.duel_require_auth();
  m public.pvp_matches;
  is1 boolean;
  v_gaps int; v_answered int; v_last timestamptz; v_streak int; v_best int; v_done boolean;
  v_points int := 0;
begin
  select * into m from public.pvp_matches where id = p_match and v_uid in (p1, p2) for update;
  if not found then
    raise exception 'not_found';
  end if;
  if m.status <> 'active' then
    return m;
  end if;
  if now() >= m.deadline then
    return public.pvp_maybe_resolve(p_match);
  end if;
  is1 := v_uid = m.p1;
  v_gaps := case when is1 then m.p1_gaps else m.p2_gaps end;
  v_answered := case when is1 then m.p1_answered else m.p2_answered end;
  v_last := case when is1 then m.p1_last else m.p2_last end;
  v_streak := case when is1 then m.p1_streak else m.p2_streak end;
  v_best := case when is1 then m.p1_best else m.p2_best end;
  v_done := case when is1 then m.p1_done else m.p2_done end;
  if v_gaps is null then
    raise exception 'not_ready';
  end if;
  if v_done or p_q is distinct from v_answered or v_answered >= v_gaps then
    raise exception 'out_of_order';
  end if;
  if v_answered > 0 and now() - v_last < interval '700 milliseconds' then
    raise exception 'too_fast';
  end if;

  if p_correct then
    v_streak := v_streak + 1;
    -- Same formula as the solo leaderboards: base points × (1 + difficulty/100) + streak bonus.
    v_points := round(m.points * (1 + m.difficulty / 100.0))::int + 5 * least(v_streak - 1, 10);
    v_best := greatest(v_best, v_streak);
  else
    v_streak := 0;
  end if;

  if is1 then
    update public.pvp_matches set
      p1_score = p1_score + v_points, p1_answered = p1_answered + 1,
      p1_correct = p1_correct + (case when p_correct then 1 else 0 end),
      p1_streak = v_streak, p1_best = v_best, p1_last = now()
    where id = p_match returning * into m;
  else
    update public.pvp_matches set
      p2_score = p2_score + v_points, p2_answered = p2_answered + 1,
      p2_correct = p2_correct + (case when p_correct then 1 else 0 end),
      p2_streak = v_streak, p2_best = v_best, p2_last = now()
    where id = p_match returning * into m;
  end if;
  return m;
end;
$$;

-- I'm done (all gaps answered, or the song/scene ended). The match ends when both are done.
create or replace function public.pvp_finish(p_match uuid)
returns public.pvp_matches
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.duel_require_auth();
  m public.pvp_matches;
begin
  select * into m from public.pvp_matches where id = p_match and v_uid in (p1, p2) for update;
  if not found then
    raise exception 'not_found';
  end if;
  if m.status <> 'active' then
    return m;
  end if;
  if v_uid = m.p1 then
    update public.pvp_matches set p1_done = true, p1_last = now() where id = p_match;
  else
    update public.pvp_matches set p2_done = true, p2_last = now() where id = p_match;
  end if;
  return public.pvp_maybe_resolve(p_match);
end;
$$;

-- Current state (fallback when realtime is slow) + resolves the match if it's time.
create or replace function public.pvp_sync(p_match uuid)
returns public.pvp_matches
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.duel_require_auth();
  m public.pvp_matches;
begin
  select * into m from public.pvp_matches where id = p_match and v_uid in (p1, p2);
  if not found then
    raise exception 'not_found';
  end if;
  return public.pvp_maybe_resolve(p_match);
end;
$$;

create or replace function public.pvp_forfeit(p_match uuid)
returns public.pvp_matches
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.duel_require_auth();
  m public.pvp_matches;
begin
  select * into m from public.pvp_matches where id = p_match and v_uid in (p1, p2) for update;
  if not found then
    raise exception 'not_found';
  end if;
  if m.status <> 'active' then
    return m;
  end if;
  return public.pvp_resolve(p_match, 'forfeit', case when v_uid = m.p1 then m.p2 else m.p1 end);
end;
$$;

-- ---------------------------------------------------------------------------
-- Emotes / stickers (hook for the rewards system)
-- ---------------------------------------------------------------------------
-- Which emotes a player may send. Free set for everybody; the rewards system can replace
-- this function (same signature) to also allow stickers the player has unlocked.
create or replace function public.pvp_emote_allowed(p_user uuid, p_emote text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_emote in ('gg', 'wow', 'fire', 'laugh', 'clap', 'think', 'oops', 'cool');
$$;
revoke all on function public.pvp_emote_allowed(uuid, text) from public, anon, authenticated;

create or replace function public.pvp_send_emote(p_match uuid, p_emote text)
returns public.pvp_emotes
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.duel_require_auth();
  m public.pvp_matches;
  e public.pvp_emotes;
begin
  select * into m from public.pvp_matches where id = p_match and v_uid in (p1, p2);
  if not found then
    raise exception 'not_found';
  end if;
  -- Emotes are allowed during the match and for 2 minutes after it ("GG!").
  if m.status <> 'active' and m.finished_at < now() - interval '2 minutes' then
    raise exception 'not_active';
  end if;
  if p_emote is null or p_emote !~ '^[a-z0-9:_-]{1,40}$' or not public.pvp_emote_allowed(v_uid, p_emote) then
    raise exception 'invalid_emote';
  end if;
  if exists (select 1 from public.pvp_emotes where match_id = p_match and sender = v_uid and created_at > now() - interval '2 seconds')
     or (select count(*) from public.pvp_emotes where match_id = p_match and sender = v_uid) >= 30 then
    raise exception 'too_fast';
  end if;
  insert into public.pvp_emotes (match_id, sender, emote) values (p_match, v_uid, p_emote) returning * into e;
  return e;
end;
$$;

-- Unlocked stickers go through the rewards system (public.pvp_sticker_post: ownership,
-- rate limit, its own realtime table). This wrapper checks that the caller plays this match.
create or replace function public.pvp_send_sticker(p_match uuid, p_sticker text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.duel_require_auth();
  m public.pvp_matches;
begin
  select * into m from public.pvp_matches where id = p_match and v_uid in (p1, p2);
  if not found then
    raise exception 'not_found';
  end if;
  if m.status <> 'active' and m.finished_at < now() - interval '2 minutes' then
    raise exception 'not_active';
  end if;
  if to_regprocedure('public.pvp_sticker_post(uuid,text,uuid,uuid[],text)') is null then
    raise exception 'invalid_emote';
  end if;
  execute 'select public.pvp_sticker_post($1, $2, $3, $4, $5)'
    using v_uid, m.mode, m.id, array[m.p1, m.p2], p_sticker;
end;
$$;

-- ---------------------------------------------------------------------------
-- Rankings
-- ---------------------------------------------------------------------------
create or replace function public.pvp_leaderboard(p_mode text, p_season text default null, p_limit int default 50)
returns table (rank bigint, username text, rating int, peak int, games int, wins int, losses int, draws int, is_me boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.duel_require_auth();
  v_season text := coalesce(p_season, public.pvp_season());
begin
  if p_mode not in ('song', 'scene') then
    raise exception 'invalid_mode';
  end if;
  if v_season !~ '^\d{4}-\d{2}$' then
    raise exception 'invalid_season';
  end if;
  return query
  select rank() over (order by r.rating desc), public.duel_username(r.user_id), r.rating, r.peak, r.games, r.wins, r.losses, r.draws,
         r.user_id = v_uid
  from public.pvp_ratings r
  where r.mode = p_mode and r.season = v_season and r.games > 0
  order by r.rating desc, r.wins desc
  limit least(greatest(coalesce(p_limit, 50), 1), 100);
end;
$$;

-- My rating, rank and the last matches for one mode (this season).
create or replace function public.pvp_my_stats(p_mode text)
returns table (season text, rating int, peak int, games int, wins int, losses int, draws int, win_streak int, rank bigint, players bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.duel_require_auth();
  v_season text := public.pvp_season();
  v_prev int;
begin
  if p_mode not in ('song', 'scene') then
    raise exception 'invalid_mode';
  end if;
  if not exists (select 1 from public.pvp_ratings r where r.user_id = v_uid and r.mode = p_mode and r.season = v_season) then
    -- Not played yet this season: show the rating they would start with (no write in a stable function).
    select r.rating into v_prev from public.pvp_ratings r
      where r.user_id = v_uid and r.mode = p_mode and r.season < v_season order by r.season desc limit 1;
    return query select v_season, 1000 + coalesce((v_prev - 1000) / 2, 0), 1000 + coalesce((v_prev - 1000) / 2, 0),
      0, 0, 0, 0, 0, null::bigint,
      (select count(*) from public.pvp_ratings x where x.mode = p_mode and x.season = v_season and x.games > 0);
    return;
  end if;
  return query
  select r.season, r.rating, r.peak, r.games, r.wins, r.losses, r.draws, r.win_streak,
         case when r.games > 0 then
           (select count(*) + 1 from public.pvp_ratings x where x.mode = p_mode and x.season = v_season and x.games > 0 and x.rating > r.rating)
         end,
         (select count(*) from public.pvp_ratings x where x.mode = p_mode and x.season = v_season and x.games > 0)
  from public.pvp_ratings r
  where r.user_id = v_uid and r.mode = p_mode and r.season = v_season;
end;
$$;

create or replace function public.pvp_my_matches(p_mode text, p_limit int default 10)
returns setof public.pvp_matches
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.duel_require_auth();
begin
  return query
  select * from public.pvp_matches m
  where v_uid in (m.p1, m.p2) and m.mode = p_mode and m.status = 'finished'
  order by m.created_at desc
  limit least(greatest(coalesce(p_limit, 10), 1), 50);
end;
$$;

-- ---------------------------------------------------------------------------
-- Grants
-- ---------------------------------------------------------------------------
revoke all on function public.pvp_queue_join(text, text, text) from public, anon;
revoke all on function public.pvp_queue_poll() from public, anon;
revoke all on function public.pvp_queue_leave() from public, anon;
revoke all on function public.pvp_queue_counts() from public, anon;
revoke all on function public.pvp_ready(uuid, int) from public, anon;
revoke all on function public.pvp_answer(uuid, int, boolean) from public, anon;
revoke all on function public.pvp_finish(uuid) from public, anon;
revoke all on function public.pvp_sync(uuid) from public, anon;
revoke all on function public.pvp_forfeit(uuid) from public, anon;
revoke all on function public.pvp_send_emote(uuid, text) from public, anon;
revoke all on function public.pvp_send_sticker(uuid, text) from public, anon;
revoke all on function public.pvp_leaderboard(text, text, int) from public, anon;
revoke all on function public.pvp_my_stats(text) from public, anon;
revoke all on function public.pvp_my_matches(text, int) from public, anon;
grant execute on function public.pvp_queue_join(text, text, text) to authenticated, service_role;
grant execute on function public.pvp_queue_poll() to authenticated, service_role;
grant execute on function public.pvp_queue_leave() to authenticated, service_role;
grant execute on function public.pvp_queue_counts() to authenticated, service_role;
grant execute on function public.pvp_ready(uuid, int) to authenticated, service_role;
grant execute on function public.pvp_answer(uuid, int, boolean) to authenticated, service_role;
grant execute on function public.pvp_finish(uuid) to authenticated, service_role;
grant execute on function public.pvp_sync(uuid) to authenticated, service_role;
grant execute on function public.pvp_forfeit(uuid) to authenticated, service_role;
grant execute on function public.pvp_send_emote(uuid, text) to authenticated, service_role;
grant execute on function public.pvp_send_sticker(uuid, text) to authenticated, service_role;
grant execute on function public.pvp_leaderboard(text, text, int) to authenticated, service_role;
grant execute on function public.pvp_my_stats(text) to authenticated, service_role;
grant execute on function public.pvp_my_matches(text, int) to authenticated, service_role;
grant execute on function public.pvp_rating_row(uuid, text) to service_role;
grant execute on function public.pvp_emote_allowed(uuid, text) to service_role;

notify pgrst, 'reload schema';
