/**
 * Scene Practice UI smoke test: list + filters, then a full play with a fake YouTube player
 * (the scene pauses at a gap, the learner repeats the line, answers, and the results show up).
 */
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const fake = vi.hoisted(() => ({ time: 0, playing: false, plays: 0, pauses: 0, rate: 1, captions: false }));
vi.mock('../core/auth/index', async (orig) => ({ ...(await orig<object>()), getAuthService: () => Promise.resolve(null) }));
vi.mock('../modules/songs/players', () => ({
  createYouTubePlayer: async (_host: HTMLElement, _id: string, ev: { onPlayingChange?: (p: boolean) => void }) => ({
    play: () => {
      fake.playing = true;
      fake.plays++;
      ev.onPlayingChange?.(true);
    },
    pause: () => {
      fake.playing = false;
      fake.pauses++;
      ev.onPlayingChange?.(false);
    },
    seek: (s: number) => (fake.time = s),
    time: () => fake.time,
    playing: () => fake.playing,
    setRate: (r: number) => (fake.rate = r),
    setCaptions: (on: boolean) => (fake.captions = on),
    destroy: () => undefined,
  }),
}));

import { AuthProvider } from '../core/auth/AuthContext';
import { ProgressProvider } from '../core/progress/ProgressContext';
import { SCENES } from '../modules/scenes/catalog';
import ScenePlayPage from '../modules/scenes/ScenePlayPage';
import ScenesPage from '../modules/scenes/ScenesPage';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
let container: HTMLDivElement;
let root: Root;

function render(path: string) {
  act(() => {
    root.render(
      <AuthProvider>
        <ProgressProvider>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/escenas" element={<ScenesPage />} />
            <Route path="/escenas/:sceneId" element={<ScenePlayPage />} />
          </Routes>
        </MemoryRouter>
      </ProgressProvider>
      </AuthProvider>,
    );
  });
}
const settle = (ms = 50) => act(async () => void (await sleep(ms)));
const click = (el: Element | null | undefined) => act(() => void (el as HTMLElement).click());
const byText = (sel: string, text: string) => [...container.querySelectorAll(sel)].find((e) => e.textContent?.includes(text));

beforeEach(() => {
  Object.assign(fake, { time: 0, playing: false, plays: 0, pauses: 0, rate: 1, captions: false });
  localStorage.clear();
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe('Scene Practice', () => {
  it('lists the scenes and filters by genre, kind and tech', async () => {
    render('/escenas');
    await settle();
    expect(container.querySelectorAll('.sg-card')).toHaveLength(SCENES.length);
    await click(byText('.sg-filter', 'Sitcom'));
    expect(container.querySelectorAll('.sg-card')).toHaveLength(SCENES.filter((s) => s.genre === 'sitcom').length);
    await click(byText('.sg-filter', 'All genres'));
    await click(byText('.sg-filter', 'Expert'));
    expect(container.querySelectorAll('.sg-tier--expert').length).toBe(container.querySelectorAll('.sg-card').length);
    expect(container.querySelector('.sg-tier--easy')).toBeNull();
    await click(byText('.tab', 'How difficulty works'));
    expect(container.textContent).toContain('Accent');
  });

  it('plays the excerpt, pauses at a gap, lets you repeat it, and shows results + phrases', async () => {
    const scene = SCENES.find((s) => s.id === 'matrix-red-pill')!;
    localStorage.setItem('scenes.level', JSON.stringify('a1'));
    render(`/escenas/${scene.id}`);
    await settle(100);

    // Watch first (no gaps), as many times as you want, also slower.
    await click(byText('button', 'Normal speed'));
    await click(byText('button', 'Watch first'));
    expect(fake.time).toBe(scene.start);
    expect(fake.rate).toBe(0.75);
    fake.time = scene.end + 0.1;
    await settle(250);
    expect(fake.playing).toBe(false);

    // The whole official clip, from 0:00, with YouTube's subtitles, and it does not stop at the end of the excerpt.
    await click(byText('button', 'Whole clip'));
    expect(fake.time).toBe(0);
    expect(fake.playing).toBe(true);
    await settle(150);
    expect(fake.captions).toBe(true);
    expect(container.textContent).toContain('Before the scene');
    fake.time = scene.start + 0.5;
    await settle(250);
    expect(container.textContent).toContain('This is the part of the exercise');
    expect(container.querySelector('.sc-watch .sg-line.is-current')).toBeTruthy();
    fake.time = scene.end + 5;
    await settle(250);
    expect(fake.playing).toBe(true);
    expect(container.textContent).toContain('After the scene');
    // Subtitles can be switched off (and the choice is remembered).
    await click(byText('button', 'Subtitles on'));
    await settle();
    expect(fake.captions).toBe(false);
    await click(byText('button', 'Subtitles off'));
    await settle();
    expect(fake.captions).toBe(true);

    await click(byText('button', 'Start the exercise'));
    await settle();
    expect(fake.time).toBe(scene.start);
    // Subtitles would give the answers away: always hidden during the exercise.
    expect(fake.captions).toBe(false);
    expect(container.querySelectorAll('.sg-line')).toHaveLength(scene.lines.length);
    expect(container.querySelectorAll('.sg-gap').length).toBeGreaterThan(0);

    // Tap a word: a translation card shows up; the open gaps stay hidden in "translate the whole line".
    const word = container.querySelector<HTMLElement>('.sc-exercise .tw-w');
    expect(word).toBeTruthy();
    await click(word);
    expect(container.querySelector('.tw-pop')?.textContent).toContain(word!.textContent!.replace(/^[^\p{L}\p{N}']+|[^\p{L}\p{N}']+$/gu, ''));
    await click(container.querySelector('.tw-pop [aria-label="Close"]'));
    expect(container.querySelector('.tw-pop')).toBeNull();

    // Go past every line: the scene must pause at the first gap.
    fake.time = scene.end - 0.5;
    await settle(250);
    expect(container.querySelector('.sg-answer.is-waiting')).toBeTruthy();

    // ⏪ 5 s and 🔁 replay the scene.
    const before = fake.plays;
    fake.time = 100;
    await click(container.querySelector('.sg-answer button[title^="Go back"]'));
    expect(fake.time).toBe(95);
    await click(container.querySelector('.sg-answer button[title="Watch the whole scene again"]'));
    expect(fake.time).toBe(scene.start);
    expect(fake.plays).toBe(before + 2);

    // Answer every gap with the first option (A1 = multiple choice).
    for (let i = 0; i < 20 && container.querySelector('.sg-answer'); i++) {
      fake.time = scene.end - 0.5;
      await settle(150);
      await click(container.querySelector('.sg-options button'));
      await settle(20);
    }
    expect(container.querySelector('.sg-answer')).toBeNull();
    fake.time = scene.end + 0.2;
    fake.playing = true;
    await settle(300);
    expect(container.querySelector('.sg-results-card')).toBeTruthy();
    expect(container.textContent).toContain('Useful phrases');
    expect(container.textContent).toContain('no turning back');
    await click(byText('button', 'Whole clip with subtitles'));
    expect(fake.time).toBe(0);
    expect(fake.captions).toBe(true);
  });

  it('shows a friendly message for an unknown scene', async () => {
    render('/escenas/nope');
    await settle();
    expect(container.textContent).toContain("This scene doesn't exist");
  });
});
