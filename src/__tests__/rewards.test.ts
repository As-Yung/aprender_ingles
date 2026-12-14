import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { describeEvent, gainsText } from '../modules/rewards/describe';
import { ACHIEVEMENTS, ITEMS, ITEM_BY_ID, levelFromXp, levelXp, QUESTS, STARTER_STICKERS } from '../modules/rewards/catalog';

const SQL = readFileSync('supabase/migrations/20261219000000_rewards.sql', 'utf8');

function sqlRows(table: string): string[][] {
  const block = SQL.split(`insert into public.${table}`)[1]!.split('on conflict')[0]!;
  return [...block.matchAll(/^\s*\(([^)]*)\)/gm)].map((m) => m[1]!.split(',').map((x) => x.trim().replace(/^'|'$/g, '')));
}

describe('rewards catalog matches the migration', () => {
  it('items: same ids, kinds, rarities, prices, chests and unlock levels', () => {
    const rows = sqlRows('reward_items (id, kind, rarity, price, in_chest, unlock_level) values');
    expect(rows.length).toBe(ITEMS.length);
    for (const [id, kind, rarity, price, inChest, unlock] of rows) {
      const it = ITEM_BY_ID[id!];
      expect(it, id).toBeDefined();
      expect(it!.kind).toBe(kind);
      expect(it!.rarity).toBe(rarity);
      expect(it!.price ?? null).toBe(price === 'null' ? null : Number(price));
      expect(!!it!.inChest).toBe(inChest === 'true');
      expect(it!.unlockLevel ?? null).toBe(unlock === 'null' ? null : Number(unlock));
    }
  });

  it('achievements and quests match', () => {
    const ach = sqlRows('reward_achievement_defs (id, metric, t1, t2, t3, title, sticker) values');
    expect(ach.length).toBe(ACHIEVEMENTS.length);
    for (const [id, metric, t1, t2, t3, title, sticker] of ach) {
      const a = ACHIEVEMENTS.find((x) => x.id === id)!;
      expect(a, id).toBeDefined();
      expect([a.metric, ...a.tiers.map(String), a.title, a.sticker]).toEqual([metric, t1, t2, t3, title, sticker]);
      expect(ITEM_BY_ID[a.title]?.kind).toBe('title');
      expect(ITEM_BY_ID[a.sticker]?.kind).toBe('sticker');
    }
    const qs = sqlRows('reward_quest_defs (id, source, target) values');
    expect(qs.map(([id, s, t]) => `${id}|${s}|${t}`).sort()).toEqual(QUESTS.map((q) => `${q.id}|${q.source}|${q.target}`).sort());
  });

  it('starter stickers exist and every sticker has art', () => {
    for (const s of STARTER_STICKERS) expect(SQL).toContain(`(p_uid, '${s}')`);
    for (const it of ITEMS.filter((i) => i.kind === 'sticker')) expect(it.art?.caption, it.id).toBeTruthy();
  });

  it('no pay-to-win: the shop only sells cosmetics and streak freezes', () => {
    for (const it of ITEMS.filter((i) => i.price)) expect(['sticker', 'frame', 'title', 'consumable']).toContain(it.kind);
    expect(ITEMS.filter((i) => i.kind === 'consumable').map((i) => i.id)).toEqual(['streak-freeze']);
  });
});

describe('levels', () => {
  it('uses 25·L·(L−1) like the SQL', () => {
    expect(SQL).toContain('25 * p_level * (p_level - 1)');
    expect([0, 49, 50, 149, 150, 500, 2250, 2249].map(levelFromXp)).toEqual([1, 1, 2, 2, 3, 5, 10, 9]);
    for (let l = 1; l < 60; l++) {
      expect(levelFromXp(levelXp(l))).toBe(l);
      expect(levelFromXp(levelXp(l + 1) - 1)).toBe(l);
    }
  });
});

describe('reward pop-ups', () => {
  const ev = (source: string, detail: Record<string, unknown> = {}, xp = 10, coins = 5, chests = 0) => ({
    id: 1,
    source,
    ref: 'x',
    xp,
    coins,
    chests,
    detail,
    created_at: '',
  });
  it('describes levels, achievements, quests and duels', () => {
    expect(gainsText({ xp: 29, coins: 11, chests: 1 })).toBe('+29 XP · +11 🪙 · +1 🎁');
    expect(describeEvent(ev('level', { level: 5, items: ['frame-circuit', 'title-explorer'] })).text).toBe(
      'Level 5! Unlocked: Circuit board, Explorer',
    );
    expect(describeEvent(ev('achievement', { achievement: 'karaoke', tier: 3, item: 'ach-mic-drop' })).text).toContain('Karaoke Star (Gold)');
    expect(describeEvent(ev('quest', { quest: 'q-song' })).text).toBe('Quest complete: Finish a song in Sing & Learn');
    expect(describeEvent(ev('duel_win', { vs: 'bob' })).text).toBe('You won the duel vs bob!');
  });
});

describe('security of the migration', () => {
  it('server-only functions are not callable by clients', () => {
    for (const fn of ['reward_grant(uuid, text, text, int, int, int, jsonb)', 'reward_give_item(uuid, text)', 'pvp_sticker_post(uuid, text, uuid, uuid[], text)', 'reward_ensure_profile(uuid)']) {
      expect(SQL).toContain(`revoke all on function public.${fn} from public, anon, authenticated;`);
      const grants = SQL.split('\n').filter((l) => l.startsWith(`grant execute on function public.${fn} to`));
      for (const g of grants) expect(g).not.toContain('authenticated');
    }
    expect(SQL).not.toMatch(/grant (insert|update|delete)[^;]* to authenticated/);
  });
});
