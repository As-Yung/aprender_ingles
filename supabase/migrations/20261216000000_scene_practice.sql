-- =============================================================================
-- Scene Practice (TV & movie clips) + leaderboards by genre and English level
--
-- Same engine as Sing & Learn (20261214000000_song_practice.sql):
--   * scene_catalog: scenes the server knows (id, genre, difficulty 0–100, excerpt length).
--     Same list as src/modules/scenes/catalog.ts (a test checks they match).
--   * scene_levels: per-level rules (max gaps, base points), same as SCENE_RULES in scenes/gaps.ts.
--   * scene_runs: one play of a scene. The SERVER computes the score from each answer
--     (base points per level × scene difficulty + streak bonus). Clients can't write it.
--   * A run only reaches the leaderboard if it lasted at least half of the excerpt
--     (you have to actually watch it) and was finished in time.
--   * scene_leaderboard(genre, level): per player, the SUM of their best score on each
--     scene of that genre at that level ("all" = every genre). AAL2 only.
-- Limitation (same as songs/arcade): whether an answer was right is reported by the browser,
-- but order, pace, limits and scoring are enforced here.
-- =============================================================================

create table if not exists public.scene_catalog (
  id         text primary key check (id ~ '^[a-z0-9-]{2,64}$'),
  genre      text not null check (genre in ('animation', 'sitcom', 'comedy', 'drama', 'scifi', 'thriller')),
  difficulty int not null check (difficulty between 0 and 100),
  duration_s int not null check (duration_s between 10 and 600)
);

alter table public.scene_catalog enable row level security;
alter table public.scene_catalog force row level security;
revoke all on public.scene_catalog from anon, authenticated;
grant select on public.scene_catalog to authenticated;
drop policy if exists "scene_catalog_read" on public.scene_catalog;
create policy "scene_catalog_read" on public.scene_catalog for select to authenticated using (true);

insert into public.scene_catalog (id, genre, difficulty, duration_s) values
  ('zootopia-sloth-dmv', 'animation', 28, 56),
  ('toy-story-woody-meets-buzz', 'animation', 39, 37),
  ('shrek-muffin-man', 'animation', 27, 32),
  ('friends-reinforcements', 'sitcom', 34, 23),
  ('office-it-guy', 'sitcom', 44, 37),
  ('it-crowd-the-internet', 'sitcom', 29, 44),
  ('modern-family-payback', 'sitcom', 44, 33),
  ('mean-girls-fetch', 'comedy', 34, 24),
  ('devil-wears-prada-cerulean', 'comedy', 34, 35),
  ('forrest-gump-chocolates', 'drama', 28, 53),
  ('apollo-13-houston', 'drama', 33, 24),
  ('social-network-breakup', 'drama', 54, 33),
  ('matrix-red-pill', 'scifi', 17, 38),
  ('back-to-the-future-gigawatts', 'scifi', 47, 23),
  ('stranger-things-dinner', 'scifi', 30, 50),
  ('ex-machina-cell-phones', 'scifi', 41, 38),
  ('doctor-who-downloading-the-internet', 'scifi', 40, 34),
  ('wargames-shall-we-play', 'thriller', 16, 43),
  ('hackers-hack-the-gibson', 'thriller', 46, 42),
  ('mr-robot-ctf', 'thriller', 57, 36),
  ('sherlock-pub-deduction', 'thriller', 51, 32)
on conflict (id) do update set
  genre = excluded.genre,
  difficulty = excluded.difficulty,
  duration_s = excluded.duration_s;

create table if not exists public.scene_levels (
  level    text primary key check (level in ('a1', 'a2', 'b1', 'b2', 'c1', 'c2')),
  max_gaps int not null,
  points   int not null
);
alter table public.scene_levels enable row level security;
alter table public.scene_levels force row level security;
revoke all on public.scene_levels from anon, authenticated;

insert into public.scene_levels (level, max_gaps, points) values
  ('a1', 4, 50),
  ('a2', 5, 60),
  ('b1', 6, 70),
  ('b2', 8, 85),
  ('c1', 10, 100),
  ('c2', 12, 120)
on conflict (level) do update set max_gaps = excluded.max_gaps, points = excluded.points;

-- ---------------------------------------------------------------------------
-- Runs
-- ---------------------------------------------------------------------------
create table if not exists public.scene_runs (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  scene       text not null references public.scene_catalog (id),
  level       text not null references public.scene_levels (level),
  gaps        int not null check (gaps between 1 and 12),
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

create index if not exists scene_runs_board_idx on public.scene_runs (level, scene, user_id, score desc) where ranked;
create index if not exists scene_runs_user_idx on public.scene_runs (user_id, status);

alter table public.scene_runs enable row level security;
alter table public.scene_runs force row level security;
revoke all on public.scene_runs from anon, authenticated;
grant select on public.scene_runs to authenticated;
drop policy if exists "scene_runs_select_own" on public.scene_runs;
create policy "scene_runs_select_own" on public.scene_runs
  for select to authenticated
  using (user_id = (select auth.uid()) and (select public.is_fully_authenticated()));

-- The admin Edge Function (service role) can clean up / inspect; clients only through the RPCs below.
grant select, insert, update, delete on public.scene_runs to service_role;
grant select, insert, update, delete on public.scene_catalog to service_role;
grant select, insert, update, delete on public.scene_levels to service_role;

create or replace function public.scene_run_start(p_scene text, p_level text, p_gaps int)
returns public.scene_runs
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.duel_require_auth();
  lv public.scene_levels;
  r public.scene_runs;
begin
  if not exists (select 1 from public.scene_catalog where id = p_scene) then
    raise exception 'invalid_scene';
  end if;
  select * into lv from public.scene_levels where level = p_level;
  if not found then
    raise exception 'invalid_level';
  end if;
  if p_gaps is null or p_gaps < 1 or p_gaps > lv.max_gaps then
    raise exception 'invalid_gaps';
  end if;
  if (select count(*) from public.scene_runs where user_id = v_uid and started_at > now() - interval '1 hour') >= 60 then
    raise exception 'rate_limited';
  end if;
  -- Only one active run per player.
  update public.scene_runs set status = 'expired', finished_at = now()
    where user_id = v_uid and status = 'active';
  insert into public.scene_runs (user_id, scene, level, gaps)
  values (v_uid, p_scene, p_level, p_gaps)
  returning * into r;
  return r;
end;
$$;

create or replace function public.scene_run_answer(p_run uuid, p_q int, p_correct boolean)
returns public.scene_runs
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.duel_require_auth();
  r public.scene_runs;
  s public.scene_catalog;
  lv public.scene_levels;
  v_points int := 0;
begin
  select * into r from public.scene_runs where id = p_run and user_id = v_uid for update;
  if not found then
    raise exception 'not_found';
  end if;
  if r.status <> 'active' then
    raise exception 'not_active';
  end if;
  select * into s from public.scene_catalog where id = r.scene;
  select * into lv from public.scene_levels where level = r.level;
  -- A scene can be paused and replayed, but not forever: 4× its length + 20 minutes.
  if now() > r.started_at + make_interval(secs => s.duration_s * 4 + 1200) then
    update public.scene_runs set status = 'expired', finished_at = now() where id = p_run returning * into r;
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

  update public.scene_runs set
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

create or replace function public.scene_run_finish(p_run uuid)
returns public.scene_runs
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.duel_require_auth();
  r public.scene_runs;
  s public.scene_catalog;
begin
  select * into r from public.scene_runs where id = p_run and user_id = v_uid for update;
  if not found then
    raise exception 'not_found';
  end if;
  if r.status <> 'active' then
    return r;
  end if;
  select * into s from public.scene_catalog where id = r.scene;
  update public.scene_runs set
    status = 'finished',
    finished_at = now(),
    -- Ranked only if every gap was answered and the run lasted at least half the excerpt.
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
create or replace function public.scene_leaderboard(p_genre text, p_level text, p_limit int default 20)
returns table (rank bigint, username text, score bigint, scenes bigint, accuracy int, is_me boolean)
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
  if p_genre <> 'all' and p_genre not in ('animation', 'sitcom', 'comedy', 'drama', 'scifi', 'thriller') then
    raise exception 'invalid_genre';
  end if;
  return query
  with best as (
    select distinct on (r.user_id, r.scene) r.user_id, r.scene, r.score, r.correct, r.answered
    from public.scene_runs r
    join public.scene_catalog c on c.id = r.scene
    where r.ranked and r.level = p_level and (p_genre = 'all' or c.genre = p_genre)
    order by r.user_id, r.scene, r.score desc, r.started_at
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

-- Personal bests (for the ✓ marks on the scene list).
create or replace function public.scene_my_bests()
returns table (scene text, level text, score int, correct int, answered int)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.duel_require_auth();
begin
  return query
  select distinct on (r.scene, r.level) r.scene, r.level, r.score, r.correct, r.answered
  from public.scene_runs r
  where r.user_id = v_uid and r.ranked
  order by r.scene, r.level, r.score desc;
end;
$$;

revoke all on function public.scene_run_start(text, text, int) from public, anon;
revoke all on function public.scene_run_answer(uuid, int, boolean) from public, anon;
revoke all on function public.scene_run_finish(uuid) from public, anon;
revoke all on function public.scene_leaderboard(text, text, int) from public, anon;
revoke all on function public.scene_my_bests() from public, anon;
grant execute on function public.scene_run_start(text, text, int) to authenticated, service_role;
grant execute on function public.scene_run_answer(uuid, int, boolean) to authenticated, service_role;
grant execute on function public.scene_run_finish(uuid) to authenticated, service_role;
grant execute on function public.scene_leaderboard(text, text, int) to authenticated, service_role;
grant execute on function public.scene_my_bests() to authenticated, service_role;

notify pgrst, 'reload schema';
