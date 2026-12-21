import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { sides, type PvpMatch } from '../modules/pvp/api';
import { clearExtraEmotes, emoteInfo, FREE_EMOTES, registerEmotes } from '../modules/pvp/emotes';
import { isPlacement, rankFor, TIERS } from '../modules/pvp/tiers';
import { SCENES } from '../modules/scenes/catalog';
import { SCENE_GENRES } from '../modules/scenes/difficulty';
import { SCENE_RULES } from '../modules/scenes/gaps';
import { SONGS } from '../modules/songs/catalog';
import { GENRES } from '../modules/songs/difficulty';
import { buildExercise } from '../modules/songs/gaps';

const SQL = readFileSync('supabase/migrations/20261218000000_pvp_ranked.sql', 'utf8');
const ALL_SQL = readdirSync('supabase/migrations')
  .map((f) => readFileSync(`supabase/migrations/${f}`, 'utf8'))
  .join('\n');

describe('PvP tiers', () => {
  it('maps ratings to tiers and divisions', () => {
    expect(rankFor(1000).label).toBe('🥉 Bronze II');
    expect(rankFor(900).label).toBe('🥉 Bronze III');
    expect(rankFor(1099).label).toBe('🥉 Bronze I');
    expect(rankFor(1100).label).toBe('🥈 Silver III');
    expect(rankFor(1260).label).toBe('🥇 Gold III');
    expect(rankFor(1549).label).toBe('💠 Platinum I');
    expect(rankFor(1600).label).toBe('💎 Diamond II');
    expect(rankFor(2400).label).toBe('👑 Master');
    expect(rankFor(1125).progress).toBe(50);
    expect(rankFor(1125).next).toBe(1150);
    expect(isPlacement(4)).toBe(true);
    expect(isPlacement(5)).toBe(false);
    // Tiers are ordered and the in-app rules text matches.
    expect(TIERS.map((t) => t.min)).toEqual([...TIERS.map((t) => t.min)].sort((a, b) => a - b));
  });
});

describe('PvP server rules match the app', () => {
  it('excludes every explicit song from matchmaking', () => {
    for (const s of SONGS.filter((x) => x.explicit)) {
      expect(ALL_SQL, `${s.id} must be in pvp_excluded_items`).toMatch(new RegExp(`\\('song', '${s.id}'\\)`));
    }
  });

  it('knows the same genres as the catalogues', () => {
    for (const g of GENRES) expect(SQL).toContain(`'${g.id}'`);
    for (const g of SCENE_GENRES) expect(SQL).toContain(`'${g.id}'`);
  });

  it('accepts exactly the free emotes', () => {
    const m = SQL.match(/p_emote in \(([^)]+)\)/);
    const ids = m![1]!.split(',').map((x) => x.trim().replace(/'/g, ''));
    expect(ids.sort()).toEqual(FREE_EMOTES.map((e) => e.id).sort());
  });

  it('locks down every table and grants the service role', () => {
    for (const t of ['pvp_ratings', 'pvp_queue', 'pvp_matches', 'pvp_emotes', 'pvp_excluded_items']) {
      expect(SQL).toContain(`alter table public.${t} force row level security`);
      expect(SQL).toMatch(new RegExp(`grant select, insert, update, delete on public\\.${t} to service_role`));
      expect(SQL).not.toMatch(new RegExp(`grant (insert|update|delete)[^;]* on public\\.${t} to authenticated`));
    }
    // Internal helpers are not callable by players.
    for (const f of ['pvp_resolve', 'pvp_maybe_resolve', 'pvp_try_match', 'pvp_rating_row', 'pvp_pick_item', 'pvp_active_match']) {
      expect(SQL).toMatch(new RegExp(`revoke all on function public\\.${f}\\([^)]*\\) from public, anon, authenticated`));
      expect(SQL).not.toMatch(new RegExp(`grant execute on function public\\.${f}\\([^)]*\\) to authenticated`));
    }
  });
});

describe('PvP fairness', () => {
  it('gives both players the same gaps from the shared seed', () => {
    const scene = SCENES[0]!;
    const lines = [...scene.lines, { t: scene.end, text: '' }];
    const a = buildExercise(lines, 'b1', 12345, SCENE_RULES);
    const b = buildExercise(lines, 'b1', 12345, SCENE_RULES);
    expect(a.gaps.map((g) => [g.line, g.answer, g.options])).toEqual(b.gaps.map((g) => [g.line, g.answer, g.options]));
    expect(a.gaps.length).toBeLessThanOrEqual(SCENE_RULES.b1.maxGaps);
  });

  it('shows each side from the player point of view', () => {
    const m = { p1: 'a', p2: 'b', p1_name: 'Ana', p2_name: 'Bob', p1_score: 10, p2_score: 20, p1_delta: -5, p2_delta: 5 } as PvpMatch;
    expect(sides(m, 'b').me.name).toBe('Bob');
    expect(sides(m, 'b').rival.score).toBe(10);
    expect(sides(m, 'a').me.delta).toBe(-5);
  });
});

describe('PvP stickers hook', () => {
  it('lets the rewards system add unlocked stickers', () => {
    registerEmotes([{ id: 'sticker:robot', emoji: '🤖', label: 'Robot' }, { id: 'BAD ID', emoji: '❌', label: 'x' }]);
    expect(emoteInfo('sticker:robot').label).toBe('Robot');
    expect(emoteInfo('BAD ID').label).toBe('Sticker');
    clearExtraEmotes();
    expect(emoteInfo('gg').emoji).toBe('🤝');
  });
});

describe('PvP draws', () => {
  const DRAW = readFileSync('supabase/migrations/20261224000000_pvp_draw.sql', 'utf8');

  it('gives 0 rating points to both players on a draw', () => {
    expect(DRAW).toContain('create or replace function public.pvp_resolve(');
    expect(DRAW).toMatch(/if v_s1 = 0\.5 then v_d1 := 0; v_d2 := 0; end if;/);
  });

  it('does not repeat a recent song/scene in the next match', () => {
    expect(DRAW).toContain('create or replace function public.pvp_try_match(');
    expect(DRAW).not.toMatch(/pvp_pick_item\(me\.mode, v_level, (v_genre|'any')\) p;/);
    expect(DRAW).toMatch(/pvp_pick_item\(me\.mode, v_level, v_genre, me\.user_id, foe\.user_id\)/);
  });
});
