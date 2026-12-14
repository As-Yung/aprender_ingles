-- =============================================================================
-- Song practice ("Sing & Learn") + leaderboards by genre and English level
--
--   * song_catalog: songs the server knows (id, genre, difficulty 0–100, length).
--     Same list as src/modules/songs/catalog.ts (a test checks they match).
--   * song_levels: per-level rules (max gaps, base points), same as LEVEL_RULES in gaps.ts.
--   * song_runs: one play of a song. The SERVER computes the score from each answer
--     (base points per level × song difficulty + streak bonus). Clients can't write it.
--   * A run only reaches the leaderboard if it lasted at least half of the song
--     (you have to actually listen) and was finished in time.
--   * song_leaderboard(genre, level): per player, the SUM of their best score on each
--     song of that genre at that level ("all" = every genre). AAL2 only.
-- Limitation (same as the arcade): whether an answer was right is reported by the browser
-- (lyrics come from LRCLIB, not from our server), but order, pace, limits and scoring are
-- enforced here.
-- =============================================================================

create table if not exists public.song_catalog (
  id         text primary key check (id ~ '^[a-z0-9-]{2,64}$'),
  genre      text not null check (genre in ('ballad', 'pop', 'folk', 'electronic', 'rock', 'funk', 'hiphop', 'rap')),
  difficulty int not null check (difficulty between 0 and 100),
  duration_s int not null check (duration_s between 30 and 1200)
);

alter table public.song_catalog enable row level security;
alter table public.song_catalog force row level security;
revoke all on public.song_catalog from anon, authenticated;
grant select on public.song_catalog to authenticated;
drop policy if exists "song_catalog_read" on public.song_catalog;
create policy "song_catalog_read" on public.song_catalog for select to authenticated using (true);

insert into public.song_catalog (id, genre, difficulty, duration_s) values
  ('adele-someone-like-you', 'ballad', 9, 285),
  ('ed-sheeran-perfect', 'ballad', 7, 282),
  ('john-legend-all-of-me', 'ballad', 13, 308),
  ('lewis-capaldi-someone-you-loved', 'ballad', 17, 186),
  ('beatles-let-it-be', 'ballad', 3, 243),
  ('john-lennon-imagine', 'ballad', 6, 187),
  ('coldplay-fix-you', 'ballad', 10, 295),
  ('coldplay-yellow', 'pop', 9, 272),
  ('bruno-mars-count-on-me', 'folk', 13, 193),
  ('vance-joy-riptide', 'folk', 39, 204),
  ('passenger-let-her-go', 'folk', 16, 253),
  ('lumineers-ho-hey', 'folk', 22, 161),
  ('ed-sheeran-shape-of-you', 'pop', 36, 234),
  ('onerepublic-counting-stars', 'pop', 29, 283),
  ('coldplay-viva-la-vida', 'pop', 29, 242),
  ('katy-perry-firework', 'pop', 34, 234),
  ('pharrell-happy', 'funk', 28, 241),
  ('daft-punk-technologic', 'electronic', 64, 284),
  ('daft-punk-harder-better', 'electronic', 27, 225),
  ('daft-punk-get-lucky', 'funk', 31, 248),
  ('avicii-wake-me-up', 'electronic', 16, 252),
  ('buggles-video-killed', 'electronic', 25, 198),
  ('styx-mr-roboto', 'rock', 24, 335),
  ('imagine-dragons-believer', 'rock', 35, 204),
  ('imagine-dragons-radioactive', 'rock', 41, 187),
  ('killers-mr-brightside', 'rock', 34, 222),
  ('queen-bohemian-rhapsody', 'rock', 30, 360),
  ('queen-dont-stop-me-now', 'rock', 48, 209),
  ('linkin-park-numb', 'rock', 27, 186),
  ('linkin-park-in-the-end', 'hiphop', 39, 218),
  ('mark-ronson-uptown-funk', 'funk', 49, 271),
  ('macklemore-cant-hold-us', 'hiphop', 61, 258),
  ('twenty-one-pilots-stressed-out', 'hiphop', 47, 225),
  ('black-eyed-peas-where-is-the-love', 'hiphop', 68, 251),
  ('coolio-gangstas-paradise', 'rap', 59, 243),
  ('eminem-lose-yourself', 'rap', 70, 328),
  ('kendrick-lamar-humble', 'rap', 88, 177),
  ('eminem-rap-god', 'rap', 93, 364),
  ('radiohead-paranoid-android', 'rock', 26, 387)

on conflict (id) do update set
  genre = excluded.genre,
  difficulty = excluded.difficulty,
  duration_s = excluded.duration_s;

create table if not exists public.song_levels (
  level    text primary key check (level in ('a1', 'a2', 'b1', 'b2', 'c1', 'c2')),
  max_gaps int not null,
  points   int not null
);
alter table public.song_levels enable row level security;
alter table public.song_levels force row level security;
revoke all on public.song_levels from anon, authenticated;

insert into public.song_levels (level, max_gaps, points) values
  ('a1', 10, 50),
  ('a2', 14, 60),
  ('b1', 18, 70),
  ('b2', 22, 85),
  ('c1', 26, 100),
  ('c2', 30, 120)
on conflict (level) do update set max_gaps = excluded.max_gaps, points = excluded.points;

-- ---------------------------------------------------------------------------
-- Runs
-- ---------------------------------------------------------------------------
create table if not exists public.song_runs (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  song        text not null references public.song_catalog (id),
  level       text not null references public.song_levels (level),
  gaps        int not null check (gaps between 1 and 30),
  score       int not null default 0,
  answered    int not null default 0,
  correct     int not null default 0,
  streak      int not null default 0,
  best_streak int not null default 0,
  status      text not null default 'active' check (status in ('active', 'finished', 'expired')),
  ranked      boolean not null default false,
  started_at  timestamptz not null default now(),
  last_at     timestamptz not null default now(),
  finished_at timestamptz
);

create index if not exists song_runs_board_idx on public.song_runs (level, song, user_id, score desc) where ranked;
create index if not exists song_runs_user_idx on public.song_runs (user_id, status);

alter table public.song_runs enable row level security;
alter table public.song_runs force row level security;
revoke all on public.song_runs from anon, authenticated;
grant select on public.song_runs to authenticated;
drop policy if exists "song_runs_select_own" on public.song_runs;
create policy "song_runs_select_own" on public.song_runs
  for select to authenticated
  using (user_id = (select auth.uid()) and (select public.is_fully_authenticated()));

-- The admin Edge Function (service role) can clean up / inspect; clients only through the RPCs below.
grant select, insert, update, delete on public.song_runs to service_role;
grant select, insert, update, delete on public.song_catalog to service_role;
grant select, insert, update, delete on public.song_levels to service_role;

create or replace function public.song_run_start(p_song text, p_level text, p_gaps int)
returns public.song_runs
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.duel_require_auth();
  lv public.song_levels;
  r public.song_runs;
begin
  if not exists (select 1 from public.song_catalog where id = p_song) then
    raise exception 'invalid_song';
  end if;
  select * into lv from public.song_levels where level = p_level;
  if not found then
    raise exception 'invalid_level';
  end if;
  if p_gaps is null or p_gaps < 1 or p_gaps > lv.max_gaps then
    raise exception 'invalid_gaps';
  end if;
  if (select count(*) from public.song_runs where user_id = v_uid and started_at > now() - interval '1 hour') >= 60 then
    raise exception 'rate_limited';
  end if;
  -- Only one active run per player.
  update public.song_runs set status = 'expired', finished_at = now()
    where user_id = v_uid and status = 'active';
  insert into public.song_runs (user_id, song, level, gaps)
  values (v_uid, p_song, p_level, p_gaps)
  returning * into r;
  return r;
end;
$$;

create or replace function public.song_run_answer(p_run uuid, p_q int, p_correct boolean)
returns public.song_runs
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.duel_require_auth();
  r public.song_runs;
  s public.song_catalog;
  lv public.song_levels;
  v_points int := 0;
begin
  select * into r from public.song_runs where id = p_run and user_id = v_uid for update;
  if not found then
    raise exception 'not_found';
  end if;
  if r.status <> 'active' then
    raise exception 'not_active';
  end if;
  select * into s from public.song_catalog where id = r.song;
  select * into lv from public.song_levels where level = r.level;
  -- A song can be paused and replayed, but not forever: 4× its length + 20 minutes.
  if now() > r.started_at + make_interval(secs => s.duration_s * 4 + 1200) then
    update public.song_runs set status = 'expired', finished_at = now() where id = p_run returning * into r;
    return r;
  end if;
  if p_q is distinct from r.answered or r.answered >= r.gaps then
    raise exception 'out_of_order';
  end if;
  if r.answered > 0 and now() - r.last_at < interval '700 milliseconds' then
    raise exception 'too_fast';
  end if;

  if p_correct then
    r.streak := r.streak + 1;
    -- Base points of the level × (1 + difficulty/100) + streak bonus (up to +50).
    v_points := round(lv.points * (1 + s.difficulty / 100.0))::int + 5 * least(r.streak - 1, 10);
    r.correct := r.correct + 1;
    r.best_streak := greatest(r.best_streak, r.streak);
  else
    r.streak := 0;
  end if;

  update public.song_runs set
    score = score + v_points,
    answered = r.answered + 1,
    correct = r.correct,
    streak = r.streak,
    best_streak = r.best_streak,
    last_at = now()
  where id = p_run
  returning * into r;
  return r;
end;
$$;

create or replace function public.song_run_finish(p_run uuid)
returns public.song_runs
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.duel_require_auth();
  r public.song_runs;
  s public.song_catalog;
begin
  select * into r from public.song_runs where id = p_run and user_id = v_uid for update;
  if not found then
    raise exception 'not_found';
  end if;
  if r.status <> 'active' then
    return r;
  end if;
  select * into s from public.song_catalog where id = r.song;
  update public.song_runs set
    status = 'finished',
    finished_at = now(),
    -- Ranked only if every gap was answered and the run lasted at least half the song.
    ranked = r.answered >= r.gaps
      and r.score > 0
      and now() - r.started_at >= make_interval(secs => s.duration_s * 0.5)
      and now() <= r.started_at + make_interval(secs => s.duration_s * 4 + 1200)
  where id = p_run
  returning * into r;
  return r;
end;
$$;

-- ---------------------------------------------------------------------------
-- Leaderboard by genre and level
-- ---------------------------------------------------------------------------
create or replace function public.song_leaderboard(p_genre text, p_level text, p_limit int default 20)
returns table (rank bigint, username text, score bigint, songs bigint, accuracy int, is_me boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.duel_require_auth();
begin
  if p_level not in ('a1', 'a2', 'b1', 'b2', 'c1', 'c2') then
    raise exception 'invalid_level';
  end if;
  if p_genre <> 'all' and p_genre not in ('ballad', 'pop', 'folk', 'electronic', 'rock', 'funk', 'hiphop', 'rap') then
    raise exception 'invalid_genre';
  end if;
  return query
  with best as (
    select distinct on (r.user_id, r.song) r.user_id, r.song, r.score, r.correct, r.answered
    from public.song_runs r
    join public.song_catalog c on c.id = r.song
    where r.ranked and r.level = p_level and (p_genre = 'all' or c.genre = p_genre)
    order by r.user_id, r.song, r.score desc, r.started_at
  ), totals as (
    select b.user_id, sum(b.score)::bigint as total, count(*)::bigint as n,
           round(100.0 * sum(b.correct) / greatest(sum(b.answered), 1))::int as acc
    from best b
    group by b.user_id
  )
  select rank() over (order by t.total desc), public.duel_username(t.user_id), t.total, t.n, t.acc, t.user_id = v_uid
  from totals t
  order by t.total desc, t.n desc
  limit least(greatest(coalesce(p_limit, 20), 1), 100);
end;
$$;

-- Personal bests (for the ✓ marks on the song list).
create or replace function public.song_my_bests()
returns table (song text, level text, score int, correct int, answered int)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.duel_require_auth();
begin
  return query
  select distinct on (r.song, r.level) r.song, r.level, r.score, r.correct, r.answered
  from public.song_runs r
  where r.user_id = v_uid and r.ranked
  order by r.song, r.level, r.score desc;
end;
$$;

revoke all on function public.song_run_start(text, text, int) from public, anon;
revoke all on function public.song_run_answer(uuid, int, boolean) from public, anon;
revoke all on function public.song_run_finish(uuid) from public, anon;
revoke all on function public.song_leaderboard(text, text, int) from public, anon;
revoke all on function public.song_my_bests() from public, anon;
grant execute on function public.song_run_start(text, text, int) to authenticated, service_role;
grant execute on function public.song_run_answer(uuid, int, boolean) to authenticated, service_role;
grant execute on function public.song_run_finish(uuid) to authenticated, service_role;
grant execute on function public.song_leaderboard(text, text, int) to authenticated, service_role;
grant execute on function public.song_my_bests() to authenticated, service_role;

notify pgrst, 'reload schema';
