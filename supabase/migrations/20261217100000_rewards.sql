-- =============================================================================
-- Rewards: XP & levels, coins, chests, collectible stickers (usable in PvP),
-- avatar frames, titles, achievements, daily quests, streak freezes, weekly XP league.
--
-- Security (anti-cheat):
--   * Clients can only READ their own rows. Every reward is written by the server:
--       - Song / scene / arcade runs and duels grant rewards from TRIGGERS when the
--         server marks them finished (the client never says "give me XP").
--       - Lessons, Bug Hunt rounds and the Boss Game only exist in the browser, so they
--         use reward_activity(): small amounts, one reward per lesson section for life,
--         daily caps and a minimum pace.
--   * reward_grant() is idempotent: one reward per (user, source, ref).
--   * Chest contents are rolled on the server; the shop only sells cosmetics and
--     streak freezes. Nothing gives an advantage in games or duels (no pay-to-win,
--     and there is no real money anywhere).
--   * Other features (e.g. PvP song/scene duels) can grant rewards from their own
--     security-definer functions with public.reward_grant(...) and post duel stickers
--     with public.pvp_sticker_post(...). Both are server-only (not callable by clients).
-- Days and weeks follow Colombia time (America/Bogota).
-- The item list matches src/modules/rewards/catalog.ts (a test checks it).
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Catalog
-- ---------------------------------------------------------------------------
create table if not exists public.reward_items (
  id           text primary key check (id ~ '^[a-z0-9-]{2,48}$'),
  kind         text not null check (kind in ('sticker', 'frame', 'title', 'consumable')),
  rarity       text not null check (rarity in ('common', 'rare', 'epic', 'legendary')),
  price        int check (price is null or price between 1 and 100000),
  in_chest     boolean not null default false,
  unlock_level int check (unlock_level is null or unlock_level between 2 and 99)
);

insert into public.reward_items (id, kind, rarity, price, in_chest, unlock_level) values
  -- Stickers: common
  ('hello', 'sticker', 'common', 60, true, null),
  ('gg', 'sticker', 'common', 60, true, null),
  ('nice', 'sticker', 'common', 60, true, null),
  ('oops', 'sticker', 'common', 60, true, null),
  ('thanks', 'sticker', 'common', 60, true, null),
  ('brb', 'sticker', 'common', 60, true, null),
  ('lol', 'sticker', 'common', 60, true, null),
  ('thinking', 'sticker', 'common', 60, true, null),
  ('good-luck', 'sticker', 'common', 60, true, null),
  ('lets-go', 'sticker', 'common', 60, true, null),
  -- Stickers: rare
  ('on-fire', 'sticker', 'rare', 150, true, null),
  ('mind-blown', 'sticker', 'rare', 150, true, null),
  ('bug-squashed', 'sticker', 'rare', 150, true, null),
  ('hello-world', 'sticker', 'rare', 150, true, null),
  ('low-battery', 'sticker', 'rare', 150, true, null),
  ('wifi-love', 'sticker', 'rare', 150, true, null),
  ('rematch', 'sticker', 'rare', 150, true, null),
  ('wink-bot', 'sticker', 'rare', 150, true, null),
  -- Stickers: epic and legendary (chests only)
  ('level-up', 'sticker', 'epic', null, true, null),
  ('sudo-win', 'sticker', 'epic', null, true, null),
  ('error-404', 'sticker', 'epic', null, true, null),
  ('rocket-launch', 'sticker', 'epic', null, true, null),
  ('crown-bot', 'sticker', 'epic', null, true, null),
  ('golden-bot', 'sticker', 'legendary', null, true, null),
  ('galaxy-brain', 'sticker', 'legendary', null, true, null),
  ('rainbow-gg', 'sticker', 'legendary', null, true, null),
  -- Stickers: achievement exclusives (gold tier)
  ('ach-book-worm', 'sticker', 'epic', null, false, null),
  ('ach-bug-hunter', 'sticker', 'epic', null, false, null),
  ('ach-mic-drop', 'sticker', 'epic', null, false, null),
  ('ach-director', 'sticker', 'epic', null, false, null),
  ('ach-arcade-ace', 'sticker', 'epic', null, false, null),
  ('ach-duel-champ', 'sticker', 'epic', null, false, null),
  ('ach-flawless', 'sticker', 'epic', null, false, null),
  ('ach-quest-master', 'sticker', 'epic', null, false, null),
  ('ach-boss-slayer', 'sticker', 'epic', null, false, null),
  -- Avatar frames
  ('frame-wood', 'frame', 'common', 100, false, null),
  ('frame-neon', 'frame', 'rare', 250, false, null),
  ('frame-circuit', 'frame', 'rare', null, false, 5),
  ('frame-gold', 'frame', 'epic', null, false, 10),
  ('frame-fire', 'frame', 'epic', 600, false, null),
  ('frame-galaxy', 'frame', 'epic', null, true, null),
  ('frame-aurora', 'frame', 'legendary', null, true, null),
  ('frame-legend', 'frame', 'legendary', null, false, 25),
  -- Titles: levels
  ('title-rookie', 'title', 'common', null, false, 2),
  ('title-explorer', 'title', 'common', null, false, 5),
  ('title-pro', 'title', 'rare', null, false, 10),
  ('title-master', 'title', 'epic', null, false, 20),
  ('title-legend', 'title', 'legendary', null, false, 30),
  -- Titles: shop
  ('title-word-nerd', 'title', 'common', 150, false, null),
  ('title-coffee-powered', 'title', 'common', 150, false, null),
  ('title-night-coder', 'title', 'rare', 200, false, null),
  ('title-iot-whisperer', 'title', 'rare', 300, false, null),
  -- Titles: achievements (silver tier)
  ('title-scholar', 'title', 'rare', null, false, null),
  ('title-bug-hunter', 'title', 'rare', null, false, null),
  ('title-karaoke-star', 'title', 'rare', null, false, null),
  ('title-movie-buff', 'title', 'rare', null, false, null),
  ('title-arcade-ace', 'title', 'rare', null, false, null),
  ('title-duelist', 'title', 'rare', null, false, null),
  ('title-perfectionist', 'title', 'rare', null, false, null),
  ('title-quester', 'title', 'rare', null, false, null),
  ('title-boss-slayer', 'title', 'rare', null, false, null),
  -- Consumables
  ('streak-freeze', 'consumable', 'common', 120, false, null)
on conflict (id) do update set
  kind = excluded.kind,
  rarity = excluded.rarity,
  price = excluded.price,
  in_chest = excluded.in_chest,
  unlock_level = excluded.unlock_level;

-- Achievements: count of reward events of one source. Bronze / silver / gold.
create table if not exists public.reward_achievement_defs (
  id      text primary key,
  metric  text not null,
  t1      int not null,
  t2      int not null,
  t3      int not null,
  title   text not null references public.reward_items (id),
  sticker text not null references public.reward_items (id)
);

insert into public.reward_achievement_defs (id, metric, t1, t2, t3, title, sticker) values
  ('scholar', 'lesson', 5, 25, 100, 'title-scholar', 'ach-book-worm'),
  ('bug-hunter', 'review', 3, 15, 50, 'title-bug-hunter', 'ach-bug-hunter'),
  ('karaoke', 'song', 3, 15, 50, 'title-karaoke-star', 'ach-mic-drop'),
  ('movie-buff', 'scene', 3, 15, 50, 'title-movie-buff', 'ach-director'),
  ('arcade-ace', 'arcade', 5, 25, 100, 'title-arcade-ace', 'ach-arcade-ace'),
  ('duelist', 'duel_win', 1, 10, 40, 'title-duelist', 'ach-duel-champ'),
  ('perfectionist', 'perfect', 1, 10, 30, 'title-perfectionist', 'ach-flawless'),
  ('quester', 'quest', 3, 15, 60, 'title-quester', 'ach-quest-master'),
  ('boss-slayer', 'game', 3, 15, 40, 'title-boss-slayer', 'ach-boss-slayer')
on conflict (id) do update set
  metric = excluded.metric, t1 = excluded.t1, t2 = excluded.t2, t3 = excluded.t3,
  title = excluded.title, sticker = excluded.sticker;

-- Daily quests: every player gets 3 of these per day (picked by a hash of user + day).
create table if not exists public.reward_quest_defs (
  id     text primary key,
  source text not null,
  target int not null check (target between 1 and 20)
);

insert into public.reward_quest_defs (id, source, target) values
  ('q-song', 'song', 1),
  ('q-scene', 'scene', 1),
  ('q-arcade', 'arcade', 2),
  ('q-lesson', 'lesson', 3),
  ('q-review', 'review', 1),
  ('q-game', 'game', 1),
  ('q-perfect', 'perfect', 1)
on conflict (id) do update set source = excluded.source, target = excluded.target;

alter table public.reward_items enable row level security;
alter table public.reward_items force row level security;
alter table public.reward_achievement_defs enable row level security;
alter table public.reward_achievement_defs force row level security;
alter table public.reward_quest_defs enable row level security;
alter table public.reward_quest_defs force row level security;
revoke all on public.reward_items from anon, authenticated;
revoke all on public.reward_achievement_defs from anon, authenticated;
revoke all on public.reward_quest_defs from anon, authenticated;
grant select on public.reward_items to authenticated;
grant select on public.reward_achievement_defs to authenticated;
grant select on public.reward_quest_defs to authenticated;
drop policy if exists "reward_items_read" on public.reward_items;
create policy "reward_items_read" on public.reward_items for select to authenticated using (true);
drop policy if exists "reward_achievement_defs_read" on public.reward_achievement_defs;
create policy "reward_achievement_defs_read" on public.reward_achievement_defs for select to authenticated using (true);
drop policy if exists "reward_quest_defs_read" on public.reward_quest_defs;
create policy "reward_quest_defs_read" on public.reward_quest_defs for select to authenticated using (true);

-- ---------------------------------------------------------------------------
-- Player data
-- ---------------------------------------------------------------------------
create table if not exists public.reward_profiles (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  xp         int not null default 0 check (xp >= 0),
  coins      int not null default 0 check (coins >= 0),
  chests     int not null default 0 check (chests >= 0),
  freezes    int not null default 0 check (freezes between 0 and 2),
  frame      text references public.reward_items (id),
  title      text references public.reward_items (id),
  updated_at timestamptz not null default now()
);

create table if not exists public.reward_inventory (
  user_id    uuid not null references auth.users (id) on delete cascade,
  item_id    text not null references public.reward_items (id),
  acquired_at timestamptz not null default now(),
  primary key (user_id, item_id)
);

-- Ledger of everything granted. Also feeds the "you got…" pop-ups (seen = false).
create table if not exists public.reward_events (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references auth.users (id) on delete cascade,
  source     text not null check (source ~ '^[a-z_]{2,32}$'),
  ref        text not null check (length(ref) between 1 and 200),
  xp         int not null default 0,
  coins      int not null default 0,
  chests     int not null default 0,
  detail     jsonb not null default '{}'::jsonb,
  seen       boolean not null default false,
  created_at timestamptz not null default now(),
  unique (user_id, source, ref)
);
create index if not exists reward_events_user_source_idx on public.reward_events (user_id, source, created_at);
create index if not exists reward_events_unseen_idx on public.reward_events (user_id, id) where not seen;
create index if not exists reward_events_week_idx on public.reward_events (created_at) where xp > 0;

create table if not exists public.reward_achievements (
  user_id     uuid not null references auth.users (id) on delete cascade,
  achievement text not null references public.reward_achievement_defs (id),
  tier        int not null check (tier between 1 and 3),
  unlocked_at timestamptz not null default now(),
  primary key (user_id, achievement)
);

alter table public.reward_profiles enable row level security;
alter table public.reward_profiles force row level security;
alter table public.reward_inventory enable row level security;
alter table public.reward_inventory force row level security;
alter table public.reward_events enable row level security;
alter table public.reward_events force row level security;
alter table public.reward_achievements enable row level security;
alter table public.reward_achievements force row level security;
revoke all on public.reward_profiles from anon, authenticated;
revoke all on public.reward_inventory from anon, authenticated;
revoke all on public.reward_events from anon, authenticated;
revoke all on public.reward_achievements from anon, authenticated;
grant select on public.reward_profiles to authenticated;
grant select on public.reward_inventory to authenticated;
grant select on public.reward_events to authenticated;
grant select on public.reward_achievements to authenticated;

drop policy if exists "reward_profiles_own" on public.reward_profiles;
create policy "reward_profiles_own" on public.reward_profiles for select to authenticated
  using (user_id = (select auth.uid()) and (select public.is_fully_authenticated()));
drop policy if exists "reward_inventory_own" on public.reward_inventory;
create policy "reward_inventory_own" on public.reward_inventory for select to authenticated
  using (user_id = (select auth.uid()) and (select public.is_fully_authenticated()));
drop policy if exists "reward_events_own" on public.reward_events;
create policy "reward_events_own" on public.reward_events for select to authenticated
  using (user_id = (select auth.uid()) and (select public.is_fully_authenticated()));
drop policy if exists "reward_achievements_own" on public.reward_achievements;
create policy "reward_achievements_own" on public.reward_achievements for select to authenticated
  using (user_id = (select auth.uid()) and (select public.is_fully_authenticated()));

-- The admin Edge Function (service role) may inspect / clean up.
grant select, insert, update, delete on public.reward_items to service_role;
grant select, insert, update, delete on public.reward_achievement_defs to service_role;
grant select, insert, update, delete on public.reward_quest_defs to service_role;
grant select, insert, update, delete on public.reward_profiles to service_role;
grant select, insert, update, delete on public.reward_inventory to service_role;
grant select, insert, update, delete on public.reward_events to service_role;
grant select, insert, update, delete on public.reward_achievements to service_role;

-- ---------------------------------------------------------------------------
-- Helpers (server-only)
-- ---------------------------------------------------------------------------
-- XP needed to REACH level L = 25·L·(L−1): L2 = 50, L3 = 150, L5 = 500, L10 = 2250 (same as catalog.ts).
create or replace function public.reward_level(p_xp int)
returns int
language sql
immutable
set search_path = ''
as $$
  select least(99, greatest(1, floor((1 + sqrt(1 + 4.0 * greatest(coalesce(p_xp, 0), 0) / 25)) / 2)::int));
$$;

create or replace function public.reward_level_xp(p_level int)
returns int
language sql
immutable
set search_path = ''
as $$ select 25 * p_level * (p_level - 1); $$;

create or replace function public.reward_day()
returns date
language sql
stable
set search_path = ''
as $$ select (now() at time zone 'America/Bogota')::date; $$;

create or replace function public.reward_day_start(p_day date)
returns timestamptz
language sql
stable
set search_path = ''
as $$ select p_day::timestamp at time zone 'America/Bogota'; $$;

create or replace function public.reward_quests_for(p_uid uuid, p_day date)
returns setof public.reward_quest_defs
language sql
stable
security definer
set search_path = ''
as $$
  select q.* from public.reward_quest_defs q
  order by md5(p_uid::text || p_day::text || q.id)
  limit 3;
$$;

create or replace function public.reward_give_item(p_uid uuid, p_item text)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  insert into public.reward_inventory (user_id, item_id) values (p_uid, p_item) on conflict do nothing;
  return found;
end;
$$;

create or replace function public.reward_profile_json(p_uid uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'xp', p.xp,
    'level', public.reward_level(p.xp),
    'level_xp', public.reward_level_xp(public.reward_level(p.xp)),
    'next_xp', public.reward_level_xp(public.reward_level(p.xp) + 1),
    'coins', p.coins,
    'chests', p.chests,
    'freezes', p.freezes,
    'frame', p.frame,
    'title', p.title
  )
  from public.reward_profiles p where p.user_id = p_uid;
$$;

-- Grants XP / coins / chests once per (user, source, ref) and handles level-ups,
-- achievements and daily quests. Returns false if that reward was already given.
create or replace function public.reward_grant(
  p_uid uuid, p_source text, p_ref text, p_xp int, p_coins int, p_chests int default 0, p_detail jsonb default '{}'::jsonb
)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_id bigint;
  v_old_xp int;
  v_new_xp int;
  v_old_lv int;
  v_new_lv int;
  v_lv int;
  v_items jsonb;
  a record;
  q record;
  v_count int;
  v_tier int;
  v_cur int;
  v_t int;
  v_day date := public.reward_day();
  v_done int;
begin
  perform public.reward_ensure_profile(p_uid);
  insert into public.reward_events (user_id, source, ref, xp, coins, chests, detail)
  values (p_uid, p_source, p_ref, greatest(coalesce(p_xp, 0), 0), coalesce(p_coins, 0), greatest(coalesce(p_chests, 0), 0), coalesce(p_detail, '{}'::jsonb))
  on conflict (user_id, source, ref) do nothing
  returning id into v_id;
  if v_id is null then
    return false;
  end if;

  select xp into v_old_xp from public.reward_profiles where user_id = p_uid for update;
  update public.reward_profiles set
    xp = xp + greatest(coalesce(p_xp, 0), 0),
    coins = greatest(0, coins + coalesce(p_coins, 0)),
    chests = chests + greatest(coalesce(p_chests, 0), 0),
    updated_at = now()
  where user_id = p_uid
  returning xp into v_new_xp;

  -- Level-ups: one chest per level + milestone frames / titles.
  v_old_lv := public.reward_level(v_old_xp);
  v_new_lv := public.reward_level(v_new_xp);
  if v_new_lv > v_old_lv then
    for v_lv in v_old_lv + 1 .. v_new_lv loop
      select coalesce(jsonb_agg(i.id order by i.id), '[]'::jsonb) into v_items from public.reward_items i where i.unlock_level = v_lv;
      perform public.reward_give_item(p_uid, i.id) from public.reward_items i where i.unlock_level = v_lv;
      perform public.reward_grant(p_uid, 'level', v_lv::text, 0, 10 * v_lv, 1, jsonb_build_object('level', v_lv, 'items', v_items));
    end loop;
  end if;

  -- Achievements (bronze / silver + title / gold + exclusive sticker + chest).
  for a in select * from public.reward_achievement_defs d where d.metric = p_source loop
    select count(*) into v_count from public.reward_events e where e.user_id = p_uid and e.source = p_source;
    v_tier := case when v_count >= a.t3 then 3 when v_count >= a.t2 then 2 when v_count >= a.t1 then 1 else 0 end;
    select coalesce(max(tier), 0) into v_cur from public.reward_achievements where user_id = p_uid and achievement = a.id;
    if v_tier > v_cur then
      insert into public.reward_achievements (user_id, achievement, tier) values (p_uid, a.id, v_tier)
        on conflict (user_id, achievement) do update set tier = excluded.tier, unlocked_at = now();
      for v_t in v_cur + 1 .. v_tier loop
        if v_t = 2 then
          perform public.reward_give_item(p_uid, a.title);
        elsif v_t = 3 then
          perform public.reward_give_item(p_uid, a.sticker);
        end if;
        perform public.reward_grant(
          p_uid, 'achievement', a.id || ':' || v_t,
          (array[20, 50, 100])[v_t], (array[25, 60, 150])[v_t], case when v_t = 3 then 1 else 0 end,
          jsonb_build_object('achievement', a.id, 'tier', v_t,
            'item', case when v_t = 2 then a.title when v_t = 3 then a.sticker end)
        );
      end loop;
    end if;
  end loop;

  -- Daily quests (3 per day). Finishing all three gives the daily chest.
  for q in select * from public.reward_quests_for(p_uid, v_day) qq where qq.source = p_source loop
    select count(*) into v_count from public.reward_events e
      where e.user_id = p_uid and e.source = p_source and e.created_at >= public.reward_day_start(v_day);
    if v_count >= q.target then
      if public.reward_grant(p_uid, 'quest', v_day::text || ':' || q.id, 30, 15, 0, jsonb_build_object('quest', q.id)) then
        select count(*) into v_done from public.reward_events e
          where e.user_id = p_uid and e.source = 'quest' and e.ref like v_day::text || ':%';
        if v_done >= 3 then
          perform public.reward_grant(p_uid, 'daily_chest', v_day::text, 20, 0, 1, '{}'::jsonb);
        end if;
      end if;
    end if;
  end loop;

  return true;
end;
$$;

-- First time a player shows up: starter stickers, a welcome chest and some coins.
create or replace function public.reward_ensure_profile(p_uid uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  insert into public.reward_profiles (user_id) values (p_uid) on conflict do nothing;
  if found then
    insert into public.reward_inventory (user_id, item_id)
      values (p_uid, 'hello'), (p_uid, 'gg'), (p_uid, 'nice'), (p_uid, 'oops')
      on conflict do nothing;
    perform public.reward_grant(p_uid, 'welcome', '1', 0, 50, 1, '{}'::jsonb);
  end if;
end;
$$;

revoke all on function public.reward_level(int) from public, anon;
revoke all on function public.reward_level_xp(int) from public, anon;
grant execute on function public.reward_level(int) to authenticated, service_role;
grant execute on function public.reward_level_xp(int) to authenticated, service_role;
revoke all on function public.reward_day() from public, anon, authenticated;
revoke all on function public.reward_day_start(date) from public, anon, authenticated;
revoke all on function public.reward_quests_for(uuid, date) from public, anon, authenticated;
revoke all on function public.reward_give_item(uuid, text) from public, anon, authenticated;
revoke all on function public.reward_profile_json(uuid) from public, anon, authenticated;
revoke all on function public.reward_grant(uuid, text, text, int, int, int, jsonb) from public, anon, authenticated;
revoke all on function public.reward_ensure_profile(uuid) from public, anon, authenticated;
grant execute on function public.reward_day() to service_role;
grant execute on function public.reward_day_start(date) to service_role;
grant execute on function public.reward_quests_for(uuid, date) to service_role;
grant execute on function public.reward_give_item(uuid, text) to service_role;
grant execute on function public.reward_profile_json(uuid) to service_role;
grant execute on function public.reward_grant(uuid, text, text, int, int, int, jsonb) to service_role;
grant execute on function public.reward_ensure_profile(uuid) to service_role;

-- ---------------------------------------------------------------------------
-- Automatic rewards from server-scored activities (triggers)
-- A failure here must never break the game itself, so errors only raise a warning.
-- ---------------------------------------------------------------------------
create or replace function public.reward_daily_count(p_uid uuid, p_source text)
returns int
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::int from public.reward_events e
  where e.user_id = p_uid and e.source = p_source and e.created_at >= public.reward_day_start(public.reward_day());
$$;
revoke all on function public.reward_daily_count(uuid, text) from public, anon, authenticated;
grant execute on function public.reward_daily_count(uuid, text) to service_role;

-- Song and scene runs: only ranked runs (all gaps answered, at least half the clip watched).
create or replace function public.reward_on_media_run()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_source text := case when tg_table_name = 'song_runs' then 'song' else 'scene' end;
begin
  if new.status = 'finished' and old.status = 'active' and new.ranked then
    begin
      if public.reward_daily_count(new.user_id, v_source) < 30 then
        perform public.reward_grant(new.user_id, v_source, new.id::text,
          least(60, 20 + 3 * new.correct), least(25, 8 + new.correct), 0,
          jsonb_build_object('item', coalesce(to_jsonb(new) ->> 'song', to_jsonb(new) ->> 'scene'),
            'correct', new.correct, 'gaps', new.gaps));
        if new.correct >= new.gaps then
          perform public.reward_grant(new.user_id, 'perfect', v_source || ':' || new.id::text, 15, 10, 0,
            jsonb_build_object('kind', v_source));
        end if;
      end if;
    exception when others then
      raise warning 'reward_on_media_run: %', sqlerrm;
    end;
  end if;
  return new;
end;
$$;
revoke all on function public.reward_on_media_run() from public, anon, authenticated;

drop trigger if exists song_runs_rewards on public.song_runs;
create trigger song_runs_rewards after update of status on public.song_runs
  for each row execute function public.reward_on_media_run();
drop trigger if exists scene_runs_rewards on public.scene_runs;
create trigger scene_runs_rewards after update of status on public.scene_runs
  for each row execute function public.reward_on_media_run();

-- Arcade runs: at least 5 answers.
create or replace function public.reward_on_arcade_run()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'finished' and old.status = 'active' and new.answered >= 5 and new.correct >= 1 then
    begin
      if public.reward_daily_count(new.user_id, 'arcade') < 30 then
        perform public.reward_grant(new.user_id, 'arcade', new.id::text,
          least(50, 10 + 2 * new.correct), least(20, 4 + new.correct / 2), 0,
          jsonb_build_object('item', new.game, 'correct', new.correct, 'answered', new.answered));
        if new.answered >= 10 and new.correct = new.answered then
          perform public.reward_grant(new.user_id, 'perfect', 'arcade:' || new.id::text, 15, 10, 0,
            jsonb_build_object('kind', 'arcade'));
        end if;
      end if;
    exception when others then
      raise warning 'reward_on_arcade_run: %', sqlerrm;
    end;
  end if;
  return new;
end;
$$;
revoke all on function public.reward_on_arcade_run() from public, anon, authenticated;

drop trigger if exists arcade_runs_rewards on public.arcade_runs;
create trigger arcade_runs_rewards after update of status on public.arcade_runs
  for each row execute function public.reward_on_arcade_run();

-- Online duels: the winner gets more, the loser still gets something for playing.
-- Very short duels (fewer than 4 answers in total) give nothing, to stop farming with a friend.
create or replace function public.reward_on_duel()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_loser uuid;
  v_loser_q int;
begin
  if new.status = 'finished' and old.status is distinct from 'finished' and new.winner is not null
     and new.c_q + new.o_q >= 4 then
    begin
      v_loser := case when new.winner = new.challenger then new.opponent else new.challenger end;
      v_loser_q := case when new.winner = new.challenger then new.o_q else new.c_q end;
      if public.reward_daily_count(new.winner, 'duel_win') < 10 then
        perform public.reward_grant(new.winner, 'duel_win', new.id::text, 50, 25, 0,
          jsonb_build_object('vs', public.duel_username(v_loser)));
      end if;
      if v_loser_q >= 3 and public.reward_daily_count(v_loser, 'duel') < 10 then
        perform public.reward_grant(v_loser, 'duel', new.id::text, 20, 8, 0,
          jsonb_build_object('vs', public.duel_username(new.winner)));
      end if;
    exception when others then
      raise warning 'reward_on_duel: %', sqlerrm;
    end;
  end if;
  return new;
end;
$$;
revoke all on function public.reward_on_duel() from public, anon, authenticated;

drop trigger if exists vocab_duels_rewards on public.vocab_duels;
create trigger vocab_duels_rewards after update of status on public.vocab_duels
  for each row execute function public.reward_on_duel();

-- ---------------------------------------------------------------------------
-- Client RPCs
-- ---------------------------------------------------------------------------

-- Activities that only exist in the browser: lessons, Bug Hunt rounds, the Boss Game.
create or replace function public.reward_activity(p_kind text, p_ref text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.duel_require_auth();
  v_cap int;
  v_xp int;
  v_coins int;
  v_ok boolean;
begin
  if p_kind = 'lesson' then
    if p_ref is null or p_ref !~ '^(a1|a2|b1|b2|c1|c2)/[a-z0-9-]{1,80}/[a-z0-9-]{1,40}$' then
      raise exception 'invalid_ref';
    end if;
    v_cap := 40; v_xp := 15; v_coins := 5;
  elsif p_kind in ('review', 'game') then
    if p_ref is null or p_ref !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      raise exception 'invalid_ref';
    end if;
    v_cap := 6;
    v_xp := case when p_kind = 'review' then 20 else 25 end;
    v_coins := case when p_kind = 'review' then 8 else 10 end;
  else
    raise exception 'invalid_kind';
  end if;

  perform public.reward_ensure_profile(v_uid);
  if exists (
    select 1 from public.reward_events e
    where e.user_id = v_uid and e.source in ('lesson', 'review', 'game') and e.created_at > now() - interval '5 seconds'
  ) then
    return jsonb_build_object('granted', false, 'reason', 'too_fast');
  end if;
  if public.reward_daily_count(v_uid, p_kind) >= v_cap then
    return jsonb_build_object('granted', false, 'reason', 'daily_cap');
  end if;
  v_ok := public.reward_grant(v_uid, p_kind, p_ref, v_xp, v_coins, 0, jsonb_build_object('item', p_ref));
  return jsonb_build_object('granted', v_ok, 'reason', case when v_ok then null else 'already' end);
end;
$$;

-- New rewards since the last call (for the pop-ups) + the profile summary.
create or replace function public.reward_pull()
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.duel_require_auth();
  v_events jsonb;
begin
  perform public.reward_ensure_profile(v_uid);
  with picked as (
    select e.id from public.reward_events e
    where e.user_id = v_uid and not e.seen
    order by e.id
    limit 30
  ), upd as (
    update public.reward_events e set seen = true
    from picked where e.id = picked.id
    returning e.id, e.source, e.ref, e.xp, e.coins, e.chests, e.detail, e.created_at
  )
  select coalesce(jsonb_agg(to_jsonb(upd) order by upd.id), '[]'::jsonb) into v_events from upd;
  return jsonb_build_object('profile', public.reward_profile_json(v_uid), 'events', v_events);
end;
$$;

-- Everything the rewards page needs in one call.
create or replace function public.reward_state()
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.duel_require_auth();
  v_day date := public.reward_day();
begin
  perform public.reward_ensure_profile(v_uid);
  return jsonb_build_object(
    'profile', public.reward_profile_json(v_uid),
    'day', v_day,
    'inventory', coalesce((select jsonb_agg(i.item_id order by i.acquired_at) from public.reward_inventory i where i.user_id = v_uid), '[]'::jsonb),
    'achievements', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', d.id,
        'tier', coalesce(a.tier, 0),
        'count', (select count(*) from public.reward_events e where e.user_id = v_uid and e.source = d.metric)
      ) order by d.id)
      from public.reward_achievement_defs d
      left join public.reward_achievements a on a.user_id = v_uid and a.achievement = d.id
    ), '[]'::jsonb),
    'quests', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', q.id,
        'target', q.target,
        'progress', least(q.target, (
          select count(*) from public.reward_events e
          where e.user_id = v_uid and e.source = q.source and e.created_at >= public.reward_day_start(v_day))),
        'done', exists (select 1 from public.reward_events e where e.user_id = v_uid and e.source = 'quest' and e.ref = v_day::text || ':' || q.id)
      ))
      from public.reward_quests_for(v_uid, v_day) q
    ), '[]'::jsonb),
    'daily_chest', exists (select 1 from public.reward_events e where e.user_id = v_uid and e.source = 'daily_chest' and e.ref = v_day::text)
  );
end;
$$;

-- Opens one chest. The roll happens here, never in the browser.
-- Odds: common 55 %, rare 30 %, epic 12 %, legendary 3 %. Items you already own become bonus coins.
create or replace function public.reward_open_chest()
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.duel_require_auth();
  p public.reward_profiles;
  v_roll float8 := random();
  v_rarity text;
  v_item text;
  v_coins int := 10 + floor(random() * 21)::int;
  v_bonus int := 0;
begin
  perform public.reward_ensure_profile(v_uid);
  select * into p from public.reward_profiles where user_id = v_uid for update;
  if p.chests < 1 then
    raise exception 'no_chest';
  end if;
  v_rarity := case when v_roll < 0.03 then 'legendary' when v_roll < 0.15 then 'epic' when v_roll < 0.45 then 'rare' else 'common' end;
  select i.id into v_item from public.reward_items i
    where i.in_chest and i.rarity = v_rarity
      and not exists (select 1 from public.reward_inventory v where v.user_id = v_uid and v.item_id = i.id)
    order by random() limit 1;
  if v_item is null then
    v_bonus := case v_rarity when 'common' then 20 when 'rare' then 40 when 'epic' then 80 else 150 end;
  else
    perform public.reward_give_item(v_uid, v_item);
  end if;
  update public.reward_profiles set chests = chests - 1, coins = coins + v_coins + v_bonus, updated_at = now()
    where user_id = v_uid;
  insert into public.reward_events (user_id, source, ref, coins, chests, detail, seen)
    values (v_uid, 'chest', gen_random_uuid()::text, v_coins + v_bonus, -1,
      jsonb_build_object('item', v_item, 'rarity', v_rarity, 'bonus', v_bonus), true);
  return jsonb_build_object('item', v_item, 'rarity', v_rarity, 'coins', v_coins, 'bonus', v_bonus,
    'profile', public.reward_profile_json(v_uid));
end;
$$;

-- Shop: cosmetics and streak freezes only, paid with coins earned by learning.
create or replace function public.reward_buy(p_item text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.duel_require_auth();
  it public.reward_items;
  p public.reward_profiles;
begin
  select * into it from public.reward_items where id = p_item;
  if not found or it.price is null then
    raise exception 'not_for_sale';
  end if;
  perform public.reward_ensure_profile(v_uid);
  select * into p from public.reward_profiles where user_id = v_uid for update;
  if p.coins < it.price then
    raise exception 'not_enough_coins';
  end if;
  if it.kind = 'consumable' then
    if it.id = 'streak-freeze' then
      if p.freezes >= 2 then
        raise exception 'max_freezes';
      end if;
      update public.reward_profiles set freezes = freezes + 1 where user_id = v_uid;
    end if;
  else
    if not public.reward_give_item(v_uid, it.id) then
      raise exception 'already_owned';
    end if;
  end if;
  update public.reward_profiles set coins = coins - it.price, updated_at = now() where user_id = v_uid;
  insert into public.reward_events (user_id, source, ref, coins, detail, seen)
    values (v_uid, 'shop', gen_random_uuid()::text, -it.price, jsonb_build_object('item', it.id), true);
  return jsonb_build_object('item', it.id, 'profile', public.reward_profile_json(v_uid));
end;
$$;

-- Equip (or remove, with null) an avatar frame or a title you own.
create or replace function public.reward_equip(p_slot text, p_item text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.duel_require_auth();
begin
  if p_slot not in ('frame', 'title') then
    raise exception 'invalid_slot';
  end if;
  perform public.reward_ensure_profile(v_uid);
  if p_item is not null and not exists (
    select 1 from public.reward_inventory v join public.reward_items i on i.id = v.item_id
    where v.user_id = v_uid and v.item_id = p_item and i.kind = p_slot
  ) then
    raise exception 'not_owned';
  end if;
  if p_slot = 'frame' then
    update public.reward_profiles set frame = p_item, updated_at = now() where user_id = v_uid;
  else
    update public.reward_profiles set title = p_item, updated_at = now() where user_id = v_uid;
  end if;
  return public.reward_profile_json(v_uid);
end;
$$;

-- Uses one streak freeze (for the day-streak logic). Returns false if the player has none.
create or replace function public.reward_use_streak_freeze(p_day date)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.duel_require_auth();
begin
  if p_day is null or p_day > public.reward_day() or p_day < public.reward_day() - 7 then
    raise exception 'invalid_day';
  end if;
  perform public.reward_ensure_profile(v_uid);
  -- One freeze per missed day at most.
  if exists (select 1 from public.reward_events where user_id = v_uid and source = 'freeze' and ref = p_day::text) then
    return true;
  end if;
  update public.reward_profiles set freezes = freezes - 1, updated_at = now() where user_id = v_uid and freezes > 0;
  if not found then
    return false;
  end if;
  insert into public.reward_events (user_id, source, ref, detail, seen)
    values (v_uid, 'freeze', p_day::text, '{}'::jsonb, false);
  return true;
end;
$$;

-- Weekly (Monday–Sunday, Colombia time) or all-time XP league.
create or replace function public.reward_xp_league(p_period text, p_limit int default 30)
returns table (rank bigint, username text, xp bigint, level int, title text, frame text, is_me boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.duel_require_auth();
  v_from timestamptz;
begin
  if p_period = 'week' then
    v_from := date_trunc('week', now() at time zone 'America/Bogota') at time zone 'America/Bogota';
  elsif p_period = 'all' then
    v_from := '-infinity';
  else
    raise exception 'invalid_period';
  end if;
  return query
  with s as (
    select e.user_id, sum(e.xp)::bigint as total
    from public.reward_events e
    where e.xp > 0 and e.created_at >= v_from
    group by e.user_id
  )
  select rank() over (order by s.total desc), public.duel_username(s.user_id), s.total,
         public.reward_level(p.xp), p.title, p.frame, s.user_id = v_uid
  from s join public.reward_profiles p on p.user_id = s.user_id
  order by s.total desc
  limit least(greatest(coalesce(p_limit, 30), 1), 100);
end;
$$;

-- Public cosmetics (level, title, frame) of a few players, e.g. both sides of a duel.
create or replace function public.reward_cosmetics(p_users uuid[])
returns table (user_id uuid, level int, title text, frame text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.duel_require_auth();
  if p_users is null or cardinality(p_users) > 10 then
    raise exception 'invalid_users';
  end if;
  return query
  select p.user_id, public.reward_level(p.xp), p.title, p.frame
  from public.reward_profiles p where p.user_id = any (p_users);
end;
$$;

revoke all on function public.reward_activity(text, text) from public, anon;
revoke all on function public.reward_pull() from public, anon;
revoke all on function public.reward_state() from public, anon;
revoke all on function public.reward_open_chest() from public, anon;
revoke all on function public.reward_buy(text) from public, anon;
revoke all on function public.reward_equip(text, text) from public, anon;
revoke all on function public.reward_use_streak_freeze(date) from public, anon;
revoke all on function public.reward_xp_league(text, int) from public, anon;
revoke all on function public.reward_cosmetics(uuid[]) from public, anon;
grant execute on function public.reward_activity(text, text) to authenticated, service_role;
grant execute on function public.reward_pull() to authenticated, service_role;
grant execute on function public.reward_state() to authenticated, service_role;
grant execute on function public.reward_open_chest() to authenticated, service_role;
grant execute on function public.reward_buy(text) to authenticated, service_role;
grant execute on function public.reward_equip(text, text) to authenticated, service_role;
grant execute on function public.reward_use_streak_freeze(date) to authenticated, service_role;
grant execute on function public.reward_xp_league(text, int) to authenticated, service_role;
grant execute on function public.reward_cosmetics(uuid[]) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Stickers in PvP (any kind of match). Players only see stickers of matches they play.
-- ---------------------------------------------------------------------------
create table if not exists public.pvp_stickers (
  id         bigint generated always as identity primary key,
  match_kind text not null check (match_kind ~ '^[a-z_]{2,24}$'),
  match_id   uuid not null,
  players    uuid[] not null check (cardinality(players) between 2 and 8),
  sender     uuid not null references auth.users (id) on delete cascade,
  sticker    text not null references public.reward_items (id),
  created_at timestamptz not null default now()
);
create index if not exists pvp_stickers_match_idx on public.pvp_stickers (match_id, id);

alter table public.pvp_stickers enable row level security;
alter table public.pvp_stickers force row level security;
revoke all on public.pvp_stickers from anon, authenticated;
grant select on public.pvp_stickers to authenticated;
grant select, insert, update, delete on public.pvp_stickers to service_role;
drop policy if exists "pvp_stickers_players" on public.pvp_stickers;
create policy "pvp_stickers_players" on public.pvp_stickers for select to authenticated
  using ((select auth.uid()) = any (players) and (select public.is_fully_authenticated()));

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'pvp_stickers') then
      alter publication supabase_realtime add table public.pvp_stickers;
    end if;
  end if;
end $$;

-- Server-only: the caller must already have checked that p_uid plays in that match.
create or replace function public.pvp_sticker_post(p_uid uuid, p_kind text, p_match uuid, p_players uuid[], p_sticker text)
returns public.pvp_stickers
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  r public.pvp_stickers;
begin
  if not (p_uid = any (p_players)) then
    raise exception 'not_a_player';
  end if;
  perform public.reward_ensure_profile(p_uid);
  if not exists (
    select 1 from public.reward_inventory v join public.reward_items i on i.id = v.item_id
    where v.user_id = p_uid and v.item_id = p_sticker and i.kind = 'sticker'
  ) then
    raise exception 'not_owned';
  end if;
  if exists (select 1 from public.pvp_stickers s where s.match_id = p_match and s.sender = p_uid and s.created_at > now() - interval '3 seconds') then
    raise exception 'too_fast';
  end if;
  if (select count(*) from public.pvp_stickers s where s.match_id = p_match and s.sender = p_uid) >= 30 then
    raise exception 'too_many';
  end if;
  insert into public.pvp_stickers (match_kind, match_id, players, sender, sticker)
    values (p_kind, p_match, p_players, p_uid, p_sticker)
    returning * into r;
  return r;
end;
$$;
revoke all on function public.pvp_sticker_post(uuid, text, uuid, uuid[], text) from public, anon, authenticated;
grant execute on function public.pvp_sticker_post(uuid, text, uuid, uuid[], text) to service_role;

-- Vocab / arcade duels: send a sticker during the duel or up to 2 minutes after it ends.
create or replace function public.duel_send_sticker(p_duel uuid, p_sticker text)
returns public.pvp_stickers
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.duel_require_auth();
  d public.vocab_duels;
begin
  select * into d from public.vocab_duels where id = p_duel;
  if not found or v_uid not in (d.challenger, d.opponent) then
    raise exception 'not_found';
  end if;
  if not (d.status = 'active' or (d.status = 'finished' and d.finished_at > now() - interval '2 minutes')) then
    raise exception 'not_active';
  end if;
  return public.pvp_sticker_post(v_uid, 'vocab', p_duel, array[d.challenger, d.opponent], p_sticker);
end;
$$;
revoke all on function public.duel_send_sticker(uuid, text) from public, anon;
grant execute on function public.duel_send_sticker(uuid, text) to authenticated, service_role;

notify pgrst, 'reload schema';
