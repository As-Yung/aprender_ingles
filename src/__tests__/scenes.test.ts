import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { LevelId } from '../content/types';
import { SCENES, sceneDifficulty, sceneLength, sceneStats } from '../modules/scenes/catalog';
import { SCENE_GENRES, analyzeScene, scoreScene } from '../modules/scenes/difficulty';
import { SCENE_RULES } from '../modules/scenes/gaps';
import { buildExercise } from '../modules/songs/gaps';

const LEVELS: LevelId[] = ['a1', 'a2', 'b1', 'b2', 'c1', 'c2'];
const norm = (s: string) => s.toLowerCase().replace(/[’‘]/g, "'").replace(/[^a-z0-9' ]/g, ' ').replace(/\s+/g, ' ').trim();

describe('Scene catalogue', () => {
  it('has unique ids, valid YouTube ids and short excerpts with sorted lines inside them', () => {
    expect(new Set(SCENES.map((s) => s.id)).size).toBe(SCENES.length);
    for (const s of SCENES) {
      expect(s.id, s.id).toMatch(/^[a-z0-9-]{2,64}$/);
      expect(s.youtubeId, s.id).toMatch(/^[A-Za-z0-9_-]{11}$/);
      expect(SCENE_GENRES.some((g) => g.id === s.genre), s.id).toBe(true);
      // Only a short excerpt is kept (never a full script).
      expect(sceneLength(s), s.id).toBeGreaterThanOrEqual(15);
      expect(sceneLength(s), s.id).toBeLessThanOrEqual(60);
      expect(s.lines.length, s.id).toBeGreaterThanOrEqual(4);
      expect(s.lines.length, s.id).toBeLessThanOrEqual(14);
      s.lines.forEach((l, i) => {
        expect(l.t, `${s.id} line ${i}`).toBeGreaterThanOrEqual(s.start);
        expect(l.t, `${s.id} line ${i}`).toBeLessThan(s.end);
        if (i) expect(l.t, `${s.id} line ${i}`).toBeGreaterThan(s.lines[i - 1]!.t);
        expect(l.text.trim().length, `${s.id} line ${i}`).toBeGreaterThan(0);
      });
      expect(s.accent).toBeGreaterThanOrEqual(0);
      expect(s.accent).toBeLessThanOrEqual(1);
      expect(s.overlap).toBeGreaterThanOrEqual(0);
      expect(s.overlap).toBeLessThanOrEqual(1);
    }
  });

  it('every useful phrase is really said in the scene', () => {
    for (const s of SCENES) {
      expect(s.phrases.length, s.id).toBeGreaterThan(0);
      const all = norm(s.lines.map((l) => l.text).join(' '));
      for (const p of s.phrases) {
        expect(all, `${s.id}: ${p.text}`).toContain(norm(p.text));
        expect(p.meaning && p.es, `${s.id}: ${p.text}`).toBeTruthy();
      }
    }
  });

  it('matches the server catalogue (same ids, genres, difficulty and length)', () => {
    const files = readdirSync('supabase/migrations').filter((f) => /_scene_/.test(f));
    const sql = files.map((f) => readFileSync(`supabase/migrations/${f}`, 'utf8')).join('\n');
    const rows = [...sql.matchAll(/^\s+\('([a-z0-9-]+)', '([a-z]+)', (\d+), (\d+)\)/gm)];
    expect(rows).toHaveLength(SCENES.length);
    for (const s of SCENES) {
      const row = rows.find((r) => r[1] === s.id);
      expect(row, s.id).toBeTruthy();
      expect(row?.[2], s.id).toBe(s.genre);
      expect(Number(row?.[3]), s.id).toBe(sceneDifficulty(s).score);
      expect(Number(row?.[4]), s.id).toBe(sceneLength(s));
    }
    for (const l of LEVELS) expect(sql, l).toContain(`('${l}', ${SCENE_RULES[l].maxGaps}, ${SCENE_RULES[l].points})`);
    for (const g of SCENE_GENRES) expect(sql, g.id).toContain(`'${g.id}'`);
    expect(sql).toContain('grant select, insert, update, delete on public.scene_runs to service_role');
  });

  it('Home shows the right number of scenes', () => {
    const home = readFileSync('src/pages/DashboardPage.tsx', 'utf8');
    expect(home).toContain(`const SCENE_COUNT = ${SCENES.length};`);
  });

  it('covers every genre, every tier, series and movies, and tech scenes', () => {
    for (const g of SCENE_GENRES) expect(SCENES.some((s) => s.genre === g.id), g.id).toBe(true);
    for (const t of ['easy', 'medium', 'hard', 'expert']) expect(SCENES.some((s) => sceneDifficulty(s).tier === t), t).toBe(true);
    expect(SCENES.some((s) => s.kind === 'series')).toBe(true);
    expect(SCENES.some((s) => s.kind === 'movie')).toBe(true);
    expect(SCENES.filter((s) => s.tech).length).toBeGreaterThanOrEqual(5);
  });

  it('gives every level a playable exercise within the server limits', () => {
    for (const s of SCENES) {
      for (const l of LEVELS) {
        const ex = buildExercise([...s.lines, { t: s.end, text: '' }], l, 42, SCENE_RULES);
        expect(ex.gaps.length, `${s.id} ${l}`).toBeGreaterThan(0);
        expect(ex.gaps.length, `${s.id} ${l}`).toBeLessThanOrEqual(SCENE_RULES[l].maxGaps);
        expect(ex.lines).toHaveLength(s.lines.length);
        expect(ex.lines.at(-1)!.end, s.id).toBeLessThanOrEqual(s.end);
      }
    }
  });
});

describe('Scene difficulty', () => {
  const lines = [
    { t: 0, text: 'Hello. How are you today?' },
    { t: 3, text: 'I am fine, thank you.' },
    { t: 6, text: 'Do you want some coffee?' },
  ];

  it('is not only vocabulary: accent, overlap, speed and genre also count', () => {
    const st = analyzeScene(lines, 9);
    const base = scoreScene(st, 'animation', { accent: 0, overlap: 0, idioms: 0 }).score;
    expect(scoreScene(st, 'animation', { accent: 0.8, overlap: 0, idioms: 0 }).score).toBeGreaterThan(base);
    expect(scoreScene(st, 'animation', { accent: 0, overlap: 0.8, idioms: 0 }).score).toBeGreaterThan(base);
    expect(scoreScene(st, 'thriller', { accent: 0, overlap: 0, idioms: 0 }).score).toBeGreaterThan(base);
    const fast = analyzeScene(lines.map((l) => ({ ...l, t: l.t / 3 })), 3);
    expect(fast.wps).toBeGreaterThan(st.wps);
    expect(scoreScene(fast, 'animation', { accent: 0, overlap: 0, idioms: 0 }).score).toBeGreaterThan(base);
  });

  it('does not count names as hard vocabulary', () => {
    const a = analyzeScene([{ t: 0, text: 'Hey, Flash, meet my friend Judy from Zootopia.' }], 4);
    const b = analyzeScene([{ t: 0, text: 'Hey, buddy, meet my friend over there, please.' }], 4);
    expect(a.rareShare).toBeLessThanOrEqual(b.rareShare + 0.01);
  });

  it('rates slow, clear scenes easier than fast hacker or Sherlock scenes', () => {
    const score = (id: string) => sceneDifficulty(SCENES.find((s) => s.id === id)!).score;
    expect(score('matrix-red-pill')).toBeLessThan(score('mr-robot-ctf'));
    expect(score('forrest-gump-chocolates')).toBeLessThan(score('sherlock-pub-deduction'));
    expect(score('zootopia-sloth-dmv')).toBeLessThan(score('social-network-breakup'));
    expect(sceneStats(SCENES.find((s) => s.id === 'social-network-breakup')!).wps).toBeGreaterThan(sceneStats(SCENES.find((s) => s.id === 'matrix-red-pill')!).wps);
  });
});
