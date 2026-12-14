/**
 * A song played as one side of a PvP match: level comes from the match, answers go to the match
 * run (not the solo leaderboard) and the solo results card is not shown.
 */
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const fake = vi.hoisted(() => ({ time: 0, playing: false, events: null as null | { onEnded?: () => void } }));
vi.mock('../core/auth/index', async (orig) => ({ ...(await orig<object>()), getAuthService: () => Promise.resolve(null) }));
vi.mock('../modules/songs/players', () => ({
  createYouTubePlayer: async (_h: HTMLElement, _id: string, ev: { onEnded?: () => void; onPlayingChange?: (p: boolean) => void }) => {
    fake.events = ev;
    return {
      play: () => ((fake.playing = true), ev.onPlayingChange?.(true)),
      pause: () => ((fake.playing = false), ev.onPlayingChange?.(false)),
      seek: (s: number) => (fake.time = s),
      time: () => fake.time,
      playing: () => fake.playing,
      destroy: () => undefined,
    };
  },
}));

import { AuthProvider } from '../core/auth/AuthContext';
import { ProgressProvider } from '../core/progress/ProgressContext';
import { SongPlayer } from '../modules/songs/SongPlayPage';
import { findSong } from '../modules/songs/catalog';

const LRC = `[00:01.00] I wake up early in the morning
[00:04.00] I open my window and I see the sun
[00:07.00] my coffee is hot and my day is new
[00:10.00] I call my friend and we talk about the rain`;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
let container: HTMLDivElement;
let root: Root;
const settle = (ms = 50) => act(async () => void (await sleep(ms)));
const click = (el: Element | null | undefined) => act(() => void (el as HTMLElement).click());

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ id: 1, duration: 14, syncedLyrics: LRC }), { status: 200 })));
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

describe('PvP song side', () => {
  it('uses the match level and sends answers to the match', async () => {
    const calls: string[] = [];
    const run = {
      online: true,
      start: async (_s: string, level: string, gaps: number) => (calls.push(`start ${level} ${gaps}`), null),
      answer: async (q: number, ok: boolean) => (calls.push(`answer ${q} ${ok}`), null),
      finish: async () => (calls.push('finish'), null),
    };
    act(() =>
      root.render(
        <AuthProvider>
          <ProgressProvider>
          <MemoryRouter>
            <SongPlayer song={findSong('adele-someone-like-you')!} duel={{ level: 'a1', seed: 42, run, panel: <div className="test-panel">VS</div> }} />
          </MemoryRouter>
          </ProgressProvider>
        </AuthProvider>,
      ),
    );
    await settle(100);
    expect(container.querySelector('.test-panel')).toBeTruthy();
    expect(container.textContent).toContain('Match level: A1');
    expect(container.querySelector('[aria-label="Level"]')).toBeNull();
    const start = [...container.querySelectorAll('button')].find((b) => b.textContent?.includes('Start the battle'))!;
    await click(start);
    await settle();
    expect(calls[0]).toMatch(/^start a1 \d+$/);
    fake.time = 13.9;
    await settle(250);
    for (let i = 0; i < 20 && container.querySelector('.sg-options'); i++) {
      await click(container.querySelector('.sg-options button'));
      await settle(20);
    }
    await act(async () => fake.events?.onEnded?.());
    await settle(100);
    expect(calls.filter((c) => c.startsWith('answer'))[0]).toMatch(/^answer 0 /);
    expect(calls).toContain('finish');
    expect(container.querySelector('.sg-results-card')).toBeNull();
  });
});
