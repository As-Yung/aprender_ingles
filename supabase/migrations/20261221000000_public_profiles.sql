-- =============================================================================
-- Player profiles: customizable and visible to other players.
--
-- What a player can customize (public_profiles, written ONLY through profile_update):
--   * a short bio (max 160 characters, no links / emails / phone numbers, basic word
--     filter), a banner colour, a learning goal, up to 3 favourite genres and up to
--     6 showcase stickers (only stickers they own). Frame and title still come from
--     the rewards system (reward_equip).
--   * "Private profile": other players only see the username and a lock.
--
-- What other players can see (profile_get, security definer):
--   only the safe public fields above + game stats that are already public in the
--   leaderboards (level, XP, achievements, PvP rating per mode this season, day streak,
--   recent activity counts, last ranked matches). NEVER emails, auth data, coins,
--   inventory, user ids or anything from auth.users except the public username.
--
-- Security:
--   * The table is not readable or writable by clients directly (RLS: owner can read
--     their own row; there is no insert/update policy). Everything goes through RPCs
--     that require an AAL2 session (public.duel_require_auth).
--   * The bio is cleaned on the server (the browser check is only for UX).
-- The bio rules match src/modules/profile/moderation.ts (a test checks the word list).
-- =============================================================================

create table if not exists public.public_profiles (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  bio        text not null default '' check (char_length(bio) <= 160),
  banner     text not null default 'ocean' check (banner in ('ocean', 'sunset', 'forest', 'grape', 'candy', 'night', 'gold', 'mint')),
  goal       text check (goal is null or goal in ('work', 'travel', 'music', 'movies', 'exams', 'friends', 'tech', 'fun')),
  genres     text[] not null default '{}' check (cardinality(genres) <= 3),
  showcase   text[] not null default '{}' check (cardinality(showcase) <= 6),
  is_private boolean not null default false,
  updated_at timestamptz not null default now()
);

alter table public.public_profiles enable row level security;
alter table public.public_profiles force row level security;
revoke all on public.public_profiles from anon, authenticated;
grant select on public.public_profiles to authenticated;
grant select, insert, update, delete on public.public_profiles to service_role;

drop policy if exists "public_profiles_own" on public.public_profiles;
create policy "public_profiles_own" on public.public_profiles for select to authenticated
  using (user_id = (select auth.uid()) and (select public.is_fully_authenticated()));

-- ---------------------------------------------------------------------------
-- Helpers (server-only)
-- ---------------------------------------------------------------------------
-- Genres a player can pick (songs + scenes).
create or replace function public.profile_valid_genre(p_genre text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_genre in ('ballad', 'pop', 'folk', 'electronic', 'rock', 'funk', 'hiphop', 'rap',
                     'animation', 'sitcom', 'comedy', 'drama', 'scifi', 'thriller');
$$;

-- Finds a player by the public username (same name the leaderboards show).
create or replace function public.profile_uid(p_username text)
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_name text := lower(btrim(coalesce(p_username, '')));
  v_uid uuid;
begin
  if v_name !~ '^[a-z0-9][a-z0-9._-]{1,30}[a-z0-9]$' then
    return null;
  end if;
  select u.id into v_uid from auth.users u
  where lower(coalesce(nullif(u.raw_app_meta_data ->> 'username', ''), split_part(u.email, '@', 1))) = v_name
  order by u.id
  limit 1;
  return v_uid;
end;
$$;

-- Cleans a bio. Raises bio_long / bio_link / bio_contact / bio_words when it can't be used.
-- Words are matched as whole words after lower-casing and undoing common l33t swaps.
create or replace function public.profile_clean_bio(p_bio text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v text := coalesce(p_bio, '');
  v_plain text;
  v_word text;
  -- PROFILE_BLOCKED_WORDS (keep in sync with moderation.ts)
  v_blocked text[] := array[
    'fuck', 'fucking', 'fucker', 'motherfucker', 'shit', 'bitch', 'cunt', 'dick', 'pussy', 'asshole',
    'bastard', 'slut', 'whore', 'nigger', 'nigga', 'faggot', 'retard', 'porn', 'nazi',
    'puta', 'puto', 'mierda', 'pendejo', 'pendeja', 'marica', 'maricon', 'cabron', 'verga',
    'chinga', 'chingada', 'gonorrea', 'malparido', 'malparida', 'hijueputa', 'culo', 'zorra', 'perra'
  ];
begin
  -- Remove control, zero-width and bidi characters, then collapse spaces.
  v := regexp_replace(v, '[\u0000-\u001f\u007f-\u009f​-‏‪-‮⁠-⁩﻿]', ' ', 'g');
  v := btrim(regexp_replace(v, '\s+', ' ', 'g'));
  if char_length(v) > 160 then
    raise exception 'bio_long';
  end if;
  if v ~* '(https?://|www\.|[a-z0-9-]+\.(com|net|org|io|co|me|ly|gg|xyz|app|link|info|tv)\b)' then
    raise exception 'bio_link';
  end if;
  if v ~* '[a-z0-9._%+-]+@[a-z0-9.-]+' or v ~ '(\d[\s().-]*){9,}' then
    raise exception 'bio_contact';
  end if;
  v_plain := translate(lower(v), '013457@$!áéíóúü', 'oieastasiaeiouu');
  foreach v_word in array v_blocked loop
    if v_plain ~ ('(^|[^a-z])' || v_word || '($|[^a-z])') then
      raise exception 'bio_words';
    end if;
  end loop;
  return v;
end;
$$;

-- Current day streak from the learner's saved progress (alive if they practised today or yesterday).
create or replace function public.profile_streak(p_uid uuid)
returns int
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_last text;
  v_count int;
begin
  select p.data -> 'streak' ->> 'lastDay',
         case when jsonb_typeof(p.data -> 'streak' -> 'count') = 'number' then (p.data -> 'streak' ->> 'count')::numeric::int end
    into v_last, v_count
  from public.user_progress p where p.user_id = p_uid;
  if v_last is null or v_last !~ '^\d{4}-\d{2}-\d{2}$' or coalesce(v_count, 0) <= 0 then
    return 0;
  end if;
  -- The browser uses its local day; allow one extra day for time zones.
  if v_last::date < public.reward_day() - 2 then
    return 0;
  end if;
  return least(v_count, 10000);
exception when others then
  return 0;
end;
$$;

-- Number of lesson sections the learner completed.
create or replace function public.profile_lessons(p_uid uuid)
returns int
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(count(*), 0)::int
  from public.user_progress p,
       lateral jsonb_each(case when jsonb_typeof(p.data -> 'topics') = 'object' then p.data -> 'topics' else '{}'::jsonb end) t(k, sections),
       lateral jsonb_each(case when jsonb_typeof(t.sections) = 'object' then t.sections else '{}'::jsonb end) s(k2, v)
  where p.user_id = p_uid and jsonb_typeof(s.v) = 'object' and (s.v ->> 'completed') = 'true';
$$;

revoke all on function public.profile_valid_genre(text) from public, anon, authenticated;
revoke all on function public.profile_uid(text) from public, anon, authenticated;
revoke all on function public.profile_clean_bio(text) from public, anon, authenticated;
revoke all on function public.profile_streak(uuid) from public, anon, authenticated;
revoke all on function public.profile_lessons(uuid) from public, anon, authenticated;
grant execute on function public.profile_valid_genre(text) to service_role;
grant execute on function public.profile_uid(text) to service_role;
grant execute on function public.profile_clean_bio(text) to service_role;
grant execute on function public.profile_streak(uuid) to service_role;
grant execute on function public.profile_lessons(uuid) to service_role;

-- ---------------------------------------------------------------------------
-- Public API
-- ---------------------------------------------------------------------------
-- A player's public profile. Returns null if the username doesn't exist.
create or replace function public.profile_get(p_username text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.duel_require_auth();
  v_uid uuid := public.profile_uid(p_username);
  v_name text;
  pp public.public_profiles%rowtype;
  rp public.reward_profiles%rowtype;
  v_season text := public.pvp_season();
  v_since timestamptz := now() - interval '30 days';
begin
  if v_uid is null then
    return null;
  end if;
  v_name := public.duel_username(v_uid);
  select * into pp from public.public_profiles where user_id = v_uid;
  select * into rp from public.reward_profiles where user_id = v_uid;

  if coalesce(pp.is_private, false) and v_uid <> v_me then
    return jsonb_build_object('username', v_name, 'is_me', false, 'private', true);
  end if;

  return jsonb_build_object(
    'username', v_name,
    'is_me', v_uid = v_me,
    'private', coalesce(pp.is_private, false),
    'bio', coalesce(pp.bio, ''),
    'banner', coalesce(pp.banner, 'ocean'),
    'goal', pp.goal,
    'genres', to_jsonb(coalesce(pp.genres, '{}'::text[])),
    'showcase', to_jsonb(coalesce(pp.showcase, '{}'::text[])),
    'level', public.reward_level(coalesce(rp.xp, 0)),
    'xp', coalesce(rp.xp, 0),
    'frame', rp.frame,
    'title', rp.title,
    'streak', public.profile_streak(v_uid),
    'lessons', public.profile_lessons(v_uid),
    'stickers', (select count(*) from public.reward_inventory v join public.reward_items i on i.id = v.item_id
                 where v.user_id = v_uid and i.kind = 'sticker'),
    'achievements', coalesce((select jsonb_agg(jsonb_build_object('id', a.achievement, 'tier', a.tier) order by a.tier desc, a.unlocked_at)
                              from public.reward_achievements a where a.user_id = v_uid), '[]'::jsonb),
    'pvp', coalesce((select jsonb_agg(jsonb_build_object('mode', r.mode, 'rating', r.rating, 'peak', r.peak, 'games', r.games,
                                                         'wins', r.wins, 'losses', r.losses, 'draws', r.draws) order by r.mode)
                     from public.pvp_ratings r where r.user_id = v_uid and r.season = v_season and r.games > 0), '[]'::jsonb),
    'season', v_season,
    'top_genres', coalesce((select jsonb_agg(g.genre order by g.n desc, g.genre) from (
                     select c.genre, count(*) as n from public.song_runs s join public.song_catalog c on c.id = s.song
                       where s.user_id = v_uid and s.status = 'finished' group by c.genre
                     union all
                     select c.genre, count(*) from public.scene_runs s join public.scene_catalog c on c.id = s.scene
                       where s.user_id = v_uid and s.status = 'finished' group by c.genre
                     order by 2 desc, 1 limit 3) g), '[]'::jsonb),
    'recent', jsonb_build_object(
      'songs', (select count(*) from public.song_runs s where s.user_id = v_uid and s.ranked and s.finished_at >= v_since),
      'scenes', (select count(*) from public.scene_runs s where s.user_id = v_uid and s.ranked and s.finished_at >= v_since),
      'arcade', (select count(*) from public.arcade_runs a where a.user_id = v_uid and a.status = 'finished' and a.finished_at >= v_since),
      'duel_wins', (select count(*) from public.pvp_matches m where m.winner = v_uid and m.finished_at >= v_since)
                 + (select count(*) from public.vocab_duels d where d.winner = v_uid and d.finished_at >= v_since),
      'xp_week', coalesce((select sum(e.xp) from public.reward_events e where e.user_id = v_uid and e.xp > 0
                            and e.created_at >= date_trunc('week', now() at time zone 'America/Bogota') at time zone 'America/Bogota'), 0),
      'accuracy', (select round(100.0 * sum(x.correct) / nullif(sum(x.answered), 0))::int from (
                     select s.correct, s.answered from public.song_runs s where s.user_id = v_uid and s.ranked and s.finished_at >= v_since
                     union all
                     select s.correct, s.answered from public.scene_runs s where s.user_id = v_uid and s.ranked and s.finished_at >= v_since) x)
    ),
    'matches', coalesce((select jsonb_agg(jsonb_build_object(
                           'mode', m.mode, 'item', m.item, 'at', m.finished_at,
                           'opponent', case when m.p1 = v_uid then m.p2_name else m.p1_name end,
                           'result', case when m.winner is null then 'draw' when m.winner = v_uid then 'win' else 'loss' end,
                           'delta', case when m.p1 = v_uid then m.p1_delta else m.p2_delta end) order by m.finished_at desc)
                         from (select * from public.pvp_matches x
                               where v_uid in (x.p1, x.p2) and x.status = 'finished'
                               order by x.finished_at desc limit 5) m), '[]'::jsonb)
  );
end;
$$;

-- My editable settings (for the editor).
create or replace function public.profile_me()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.duel_require_auth();
  pp public.public_profiles%rowtype;
begin
  select * into pp from public.public_profiles where user_id = v_uid;
  return jsonb_build_object(
    'username', public.duel_username(v_uid),
    'bio', coalesce(pp.bio, ''),
    'banner', coalesce(pp.banner, 'ocean'),
    'goal', pp.goal,
    'genres', to_jsonb(coalesce(pp.genres, '{}'::text[])),
    'showcase', to_jsonb(coalesce(pp.showcase, '{}'::text[])),
    'private', coalesce(pp.is_private, false)
  );
end;
$$;

create or replace function public.profile_update(
  p_bio text, p_banner text, p_goal text, p_genres text[], p_showcase text[], p_private boolean
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.duel_require_auth();
  v_bio text := public.profile_clean_bio(p_bio);
  v_genres text[];
  v_showcase text[];
  v_last timestamptz;
begin
  select updated_at into v_last from public.public_profiles where user_id = v_uid;
  if v_last is not null and v_last > now() - interval '2 seconds' then
    raise exception 'too_fast';
  end if;
  if coalesce(p_banner, 'ocean') not in ('ocean', 'sunset', 'forest', 'grape', 'candy', 'night', 'gold', 'mint') then
    raise exception 'invalid_banner';
  end if;
  if p_goal is not null and p_goal not in ('work', 'travel', 'music', 'movies', 'exams', 'friends', 'tech', 'fun') then
    raise exception 'invalid_goal';
  end if;
  -- Unique values, original order.
  select coalesce(array_agg(g order by o), '{}') into v_genres
    from (select distinct on (g) g, o from unnest(coalesce(p_genres, '{}'::text[])) with ordinality u(g, o) order by g, o) x;
  if cardinality(v_genres) > 3 or exists (select 1 from unnest(v_genres) g where not public.profile_valid_genre(g)) then
    raise exception 'invalid_genres';
  end if;
  select coalesce(array_agg(s order by o), '{}') into v_showcase
    from (select distinct on (s) s, o from unnest(coalesce(p_showcase, '{}'::text[])) with ordinality u(s, o) order by s, o) x;
  if cardinality(v_showcase) > 6 then
    raise exception 'invalid_showcase';
  end if;
  if exists (
    select 1 from unnest(v_showcase) s
    where not exists (select 1 from public.reward_inventory v join public.reward_items i on i.id = v.item_id
                      where v.user_id = v_uid and v.item_id = s and i.kind = 'sticker')
  ) then
    raise exception 'not_owned';
  end if;

  insert into public.public_profiles as p (user_id, bio, banner, goal, genres, showcase, is_private, updated_at)
  values (v_uid, v_bio, coalesce(p_banner, 'ocean'), p_goal, v_genres, v_showcase, coalesce(p_private, false), now())
  on conflict (user_id) do update
    set bio = excluded.bio, banner = excluded.banner, goal = excluded.goal, genres = excluded.genres,
        showcase = excluded.showcase, is_private = excluded.is_private, updated_at = now();
  return public.profile_me();
end;
$$;

revoke all on function public.profile_get(text) from public, anon;
revoke all on function public.profile_me() from public, anon;
revoke all on function public.profile_update(text, text, text, text[], text[], boolean) from public, anon;
grant execute on function public.profile_get(text) to authenticated, service_role;
grant execute on function public.profile_me() to authenticated, service_role;
grant execute on function public.profile_update(text, text, text, text[], text[], boolean) to authenticated, service_role;

notify pgrst, 'reload schema';
