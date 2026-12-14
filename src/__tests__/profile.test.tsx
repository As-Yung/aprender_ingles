import { readdirSync, readFileSync } from 'node:fs';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BANNERS, GOALS, PROFILE_GENRES, profilePath, type PublicProfile } from '../modules/profile/api';
import { BLOCKED_WORDS, bioProblem, cleanBio } from '../modules/profile/moderation';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const SQL = readFileSync('supabase/migrations/20261221000000_public_profiles.sql', 'utf8');
const quoted = (s: string) => [...s.matchAll(/'([^']*)'/g)].map((m) => m[1]!);

describe('profile rules match the migration', () => {
  it('blocked words', () => {
    const block = SQL.split('v_blocked text[] := array[')[1]!.split('];')[0]!;
    expect(quoted(block)).toEqual(BLOCKED_WORDS);
  });
  it('banners, goals and genres', () => {
    expect(quoted(SQL.split('banner in (')[1]!.split(')')[0]!)).toEqual([...BANNERS]);
    expect(quoted(SQL.split('goal in (')[1]!.split(')')[0]!).sort()).toEqual(GOALS.map((g) => g.id).sort());
    const genres = quoted(SQL.split('select p_genre in (')[1]!.split(');')[0]!);
    expect(genres.sort()).toEqual(PROFILE_GENRES.map((g) => g.id).sort());
  });
  it('the migration is the newest one (db push refuses older timestamps)', () => {
    const files = readdirSync('supabase/migrations').filter((f) => f.endsWith('.sql')).sort();
    expect(files.indexOf('20261221000000_public_profiles.sql')).toBeGreaterThanOrEqual(files.indexOf('20261220000000_scene_catalog_batch2.sql'));
  });
});

describe('bio moderation', () => {
  it('accepts friendly bios', () => {
    expect(bioProblem('Hi! I love rock 🎸 and sci-fi.')).toBeNull();
    expect(bioProblem('Soy de Bogotá, me gusta la música. Class of 2024!')).toBeNull();
    expect(bioProblem('I like scunthorpe and classic songs')).toBeNull();
  });
  it('rejects links, contacts, bad words and long text', () => {
    expect(bioProblem('visit www.example.com')).toBe('bio_link');
    expect(bioProblem('my site: cool.io')).toBe('bio_link');
    expect(bioProblem('write me: ana_23@hotmail')).toBe('bio_contact');
    expect(bioProblem('call 300 123 4567')).toBe('bio_contact');
    expect(bioProblem('you are a b1tch')).toBe('bio_words');
    expect(bioProblem('qué MIERDA')).toBe('bio_words');
    expect(bioProblem('a'.repeat(161))).toBe('bio_long');
  });
  it('removes invisible characters and extra spaces', () => {
    expect(cleanBio('  hi​‮  there \n\n friend ')).toBe('hi there friend');
  });
  it('profile links are safe paths', () => {
    expect(profilePath('ana.b')).toBe('/perfil/ana.b');
    expect(profilePath('x/../y')).toBe('/perfil/x%2F..%2Fy');
  });
});

// ---------------------------------------------------------------------------
// Profile page
// ---------------------------------------------------------------------------
const server = vi.hoisted(() => {
  const s = { profiles: {} as Record<string, unknown>, calls: [] as string[], client: null as unknown };
  s.client = {
    rpc: async (fn: string, args: { p_username?: string }) => {
      s.calls.push(fn);
      if (fn === 'profile_get') return { data: s.profiles[args.p_username!] ?? null, error: null };
      return { data: null, error: { message: 'unknown' } };
    },
  };
  return s;
});
vi.mock('../modules/arcade/api', async (orig) => ({
  ...(await orig<object>()),
  useOnlineClient: () => server.client,
}));

const { default: ProfilePage } = await import('../modules/profile/ProfilePage');

let container: HTMLDivElement;
let root: Root;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

beforeEach(() => {
  localStorage.clear();
  server.calls = [];
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

async function open(name: string) {
  await act(async () => {
    root.render(
      <MemoryRouter initialEntries={[`/perfil/${name}`]}>
        <Routes>
          <Route path="/perfil/:username" element={<ProfilePage />} />
        </Routes>
      </MemoryRouter>,
    );
  });
  await act(async () => void (await sleep(20)));
}

const BOB: PublicProfile = {
  username: 'bob',
  is_me: false,
  private: false,
  bio: 'I study IoT 🤖',
  banner: 'grape',
  goal: 'tech',
  genres: ['rock', 'scifi'],
  showcase: ['hello'],
  level: 4,
  xp: 400,
  frame: null,
  title: null,
  streak: 6,
  lessons: 12,
  stickers: 5,
  achievements: [{ id: 'karaoke', tier: 2 }],
  pvp: [{ mode: 'song', rating: 1260, peak: 1300, games: 12, wins: 8, losses: 3, draws: 1 }],
  season: '2026-12',
  top_genres: ['pop'],
  recent: { songs: 3, scenes: 1, arcade: 2, duel_wins: 4, xp_week: 120, accuracy: 81 },
  matches: [{ mode: 'song', item: 'nope', at: '2026-12-14T10:00:00Z', opponent: 'ana', result: 'win', delta: 14 }],
};

describe('profile page', () => {
  it('shows the public profile with rank, badges and links to opponents', async () => {
    server.profiles.bob = BOB;
    await open('bob');
    const text = container.textContent ?? '';
    expect(text).toContain('I study IoT');
    expect(text).toContain('Gold');
    expect(text).toContain('Karaoke Star');
    expect(text).toContain('Rock');
    expect(text).not.toContain('Edit profile');
    const link = [...container.querySelectorAll('a')].find((a) => a.textContent === 'ana');
    expect(link?.getAttribute('href')).toBe('/perfil/ana');
  });

  it('private profiles only show the name', async () => {
    server.profiles.carl = { username: 'carl', is_me: false, private: true };
    await open('carl');
    expect(container.textContent).toContain('This profile is private');
  });

  it('unknown players', async () => {
    await open('ghost');
    expect(container.textContent).toContain('Player not found');
  });

  it('my own profile has an edit button', async () => {
    server.profiles.me = { ...BOB, username: 'me', is_me: true, private: true };
    await open('me');
    expect(container.textContent).toContain('Edit profile');
    expect(container.textContent).toContain('Private');
  });
});
