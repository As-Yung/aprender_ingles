-- =============================================================================
-- Ranked PvP: a draw is a draw
--
-- Santiago (2026-12-21): when both players end with the same score, the match must say
-- "Empate" (draw) and give 0 rating points to both, and the next match must not repeat
-- the same song/scene.
--   * pvp_resolve: same score → rating change 0 for both (it used to apply the Elo
--     expectation, so the higher-rated player lost a few points on a draw).
--   * pvp_try_match picks the song/scene with the new pvp_pick_item(..., p1, p2), which
--     avoids what either player had in their last 5 matches.
-- =============================================================================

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
  -- Draw (same score): nobody wins or loses rating points (0 for both).
  if v_s1 = 0.5 then v_d1 := 0; v_d2 := 0; end if;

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

-- Same as pvp_pick_item(mode, level, genre) but it avoids the songs/scenes that either
-- player had in their last 5 matches of this mode (so a rematch, e.g. after a draw, gets a
-- different song/scene). If every candidate was played recently, it picks one anyway.
create or replace function public.pvp_pick_item(p_mode text, p_level text, p_genre text, p_a uuid, p_b uuid)
returns table (item text, genre text, difficulty int, duration_s int)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_target int := public.pvp_target_difficulty(p_level);
  v_recent text[];
begin
  select coalesce(array_agg(distinct r.item), '{}') into v_recent
  from (
    (select pm.item from public.pvp_matches pm where pm.mode = p_mode and p_a in (pm.p1, pm.p2) order by pm.created_at desc limit 5)
    union all
    (select pm.item from public.pvp_matches pm where pm.mode = p_mode and p_b in (pm.p1, pm.p2) order by pm.created_at desc limit 5)
  ) r;
  return query
  select x.id, x.genre, x.difficulty, x.duration_s
  from (
    select c.id, c.genre, c.difficulty, c.duration_s from public.song_catalog c where p_mode = 'song'
    union all
    select c.id, c.genre, c.difficulty, c.duration_s from public.scene_catalog c where p_mode = 'scene'
  ) x
  where (p_genre = 'any' or x.genre = p_genre)
    and not exists (select 1 from public.pvp_excluded_items e where e.mode = p_mode and e.item = x.id)
  order by (x.id = any (v_recent)), abs(x.difficulty - v_target) + random() * 15
  limit 1;
end;
$$;
revoke all on function public.pvp_pick_item(text, text, text, uuid, uuid) from public, anon, authenticated;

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
    from public.pvp_pick_item(me.mode, v_level, v_genre, me.user_id, foe.user_id) p;
  if v_item is null and v_genre <> 'any' then
    select p.item, p.genre, p.difficulty, p.duration_s into v_item, v_item_genre, v_diff, v_dur
      from public.pvp_pick_item(me.mode, v_level, 'any', me.user_id, foe.user_id) p;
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
