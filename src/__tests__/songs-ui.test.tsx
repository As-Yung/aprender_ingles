/**
 * Sing & Learn UI smoke test: list + filters, then a full play with a fake player
 * (the song pauses at a gap, the learner answers, the song resumes and the results show up).
 */
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const fake = vi.hoisted(() => ({ time: 0, playing: false, plays: 0, pauses: 0, duration: 0, events: null as null | { onEnded?: () => void } }));
vi.mock('../core/auth/index', async (orig) => ({ ...(await orig<object>()), getAuthService: () => Promise.resolve(null) }));
vi.mock('../modules/songs/players', async (orig) => ({
  songQueryFromVideo: (await orig<typeof import('../modules/songs/players')>()).songQueryFromVideo,
  getYouTubeInfo: async () => ({ title: 'Adele - Hello (Official Music Video)', author: 'AdeleVEVO', duration: 367 }),
  createYouTubePlayer: async (_host: HTMLElement, _id: string, ev: { onEnded?: () => void; onPlayingChange?: (p: boolean) => void }) => {
    fake.events = ev;
    return {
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
      duration: () => fake.duration,
      destroy: () => undefined,
    };
  },
}));

import { AuthProvider } from '../core/auth/AuthContext';
import { ProgressProvider } from '../core/progress/ProgressContext';
import SongPlayPage from '../modules/songs/SongPlayPage';
import SongsPage from '../modules/songs/SongsPage';
import { SONGS } from '../modules/songs/catalog';

const LRC = `[00:01.00] I wake up early in the morning
[00:04.00] I open my window and I see the sun
[00:07.00] my coffee is hot and my day is new
[00:10.00] I call my friend and we talk about the rain`;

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
            <Route path="/canciones" element={<SongsPage />} />
            <Route path="/canciones/:songId" element={<SongPlayPage />} />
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
  Object.assign(fake, { time: 0, playing: false, plays: 0, pauses: 0, duration: 0, events: null });
  localStorage.clear();
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      const rec = { id: 1, trackName: 'x', artistName: 'y', albumName: '', duration: 14, instrumental: false, syncedLyrics: LRC };
      if (String(url).includes('/api/search')) {
        return new Response(JSON.stringify([{ ...rec, id: 7, trackName: 'Hello', artistName: 'Adele', duration: 300 }, { ...rec, id: 8, trackName: 'Hello', artistName: 'Adele', duration: 366 }]), { status: 200 });
      }
      return new Response(JSON.stringify(rec), { status: 200 });
    }),
  );
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

describe('Sing & Learn', () => {
  it('lists the songs and filters by genre and difficulty', async () => {
    render('/canciones');
    await settle();
    expect(container.querySelectorAll('a[href*="/pvp?mode=song"]').length).toBeGreaterThanOrEqual(2);
    const explicit = SONGS.filter((s) => s.explicit).length;
    expect(container.querySelectorAll('.sg-card')).toHaveLength(SONGS.length - explicit);
    await click(byText('.sg-filter', 'Rap'));
    const raps = SONGS.filter((s) => s.genre === 'rap' && !s.explicit).length;
    expect(container.querySelectorAll('.sg-card')).toHaveLength(raps);
    await click(byText('.sg-filter', 'All genres'));
    await click(byText('.sg-filter', 'Easy'));
    expect(container.querySelectorAll('.sg-tier--easy').length).toBe(container.querySelectorAll('.sg-card').length);
    expect(container.querySelector('.sg-tier--expert')).toBeNull();
  });

  it('plays, pauses at a gap, takes the answer and shows results', async () => {
    localStorage.setItem('songs.level', JSON.stringify('a1'));
    render('/canciones/adele-someone-like-you');
    await settle(100);
    const start = byText('button', 'Start') as HTMLButtonElement;
    expect(start.disabled).toBe(false);
    await click(start);
    await settle();
    expect(fake.plays).toBe(1);
    expect(container.querySelectorAll('.sg-line')).toHaveLength(4);
    const gaps = container.querySelectorAll('.sg-gap');
    expect(gaps.length).toBeGreaterThan(0);

    // Play past every line: the player must pause at the first gap.
    fake.time = 13.9;
    await settle(250);
    expect(fake.pauses).toBeGreaterThan(0);
    expect(container.querySelector('.sg-answer.is-waiting')).toBeTruthy();

    // ⏪ goes back a few seconds and plays again.
    const before = fake.plays;
    fake.time = 12;
    await click(byText('button', 'Listen again'));
    expect(fake.time).toBe(7);
    expect(fake.plays).toBe(before + 1);
    fake.time = 13.9;
    await settle(250);

    // Answer every gap with the first option (A1 = multiple choice).
    for (let i = 0; i < 20 && container.querySelector('.sg-options'); i++) {
      await click(container.querySelector('.sg-options button'));
      await settle(20);
    }
    expect(container.querySelector('.sg-answer')).toBeNull();
    await act(async () => fake.events?.onEnded?.());
    await settle(100);
    expect(container.querySelector('.sg-results-card')).toBeTruthy();
    expect(container.textContent).toContain('Leaderboards need the online version');
  });

  it('catalogue song: a video with a long intro (longer than the lyrics) waits for one tap', async () => {
    localStorage.setItem('songs.level', JSON.stringify('a1'));
    const song = SONGS.find((x) => x.id === 'adele-someone-like-you')!;
    fake.duration = song.duration + 40;
    render('/canciones/adele-someone-like-you');
    await settle(100);
    await click(byText('button', 'Start'));
    await settle();
    expect(container.textContent).toContain('40 s longer');
    fake.time = 13.9;
    await settle(250);
    expect(fake.pauses).toBe(0);
    fake.time = 41;
    await click(byText('button', 'The singing starts now'));
    expect(container.textContent).toContain('+40.00s');
    expect(JSON.parse(localStorage.getItem('songs.offsets') ?? '{}')['adele-someone-like-you']).toBe(40);
  });

  it('tapping a word shows its Spanish translation and the song waits meanwhile', async () => {
    localStorage.setItem('songs.level', JSON.stringify('a1'));
    render('/canciones/adele-someone-like-you');
    await settle(100);
    await click(byText('button', 'Start'));
    await settle();
    // Gaps are random: use a dictionary word that is not hidden in a gap.
    const words = [...container.querySelectorAll('.sg-line .tw-w')];
    const word = ['morning', 'friend', 'early', 'day'].map((t) => words.find((w) => w.textContent === t)).find(Boolean);
    expect(word).toBeTruthy();
    await click(word);
    const pop = container.querySelector('.tw-pop');
    expect(pop?.textContent).toContain(word!.textContent);
    expect(pop?.textContent).toContain('🇪🇸');
    expect(fake.pauses).toBe(1);
    // Tapping a word is not a sync tap.
    expect(container.textContent).not.toContain('Synced ✓');
    await click(pop!.querySelector('[aria-label="Close"]'));
    expect(container.querySelector('.tw-pop')).toBeNull();
    expect(fake.plays).toBe(2);
  });

  it('"Lyrics out of time? Fix it" keeps the music going until you tap the line you hear', async () => {
    localStorage.setItem('songs.level', JSON.stringify('a1'));
    render('/canciones/adele-someone-like-you');
    await settle(100);
    await click(byText('button', 'Start'));
    await settle();
    expect(container.querySelector('.sg-sync-tip')).toBeNull();
    await click(byText('button', 'Lyrics out of time'));
    expect(container.querySelector('.sg-sync-tip')).toBeTruthy();
    fake.time = 13.9;
    await settle(250);
    expect(fake.pauses).toBe(0);
    fake.time = 20;
    await click(container.querySelectorAll('.sg-line')[1]);
    expect(container.textContent).toContain('+16.00s');
    expect(container.querySelector('.sg-sync-tip')).toBeNull();
  });

  it('"Any song": a pasted YouTube link finds the lyrics with the same length', async () => {
    render('/canciones?tab=any');
    await settle();
    const input = container.querySelector<HTMLInputElement>('.sg-any input[type="search"]')!;
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
    act(() => {
      setter.call(input, 'https://www.youtube.com/watch?v=YQHsXMglC9A');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await act(async () => {
      container.querySelector('.sg-any form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    await settle(100);
    expect(container.textContent).toContain('Adele - Hello (Official Music Video)');
    expect(container.textContent).toContain('Lyrics found');
    expect(container.textContent).toContain('6:06');
    expect(input.value).toBe('Adele Hello');
    expect((byText('button', 'Practice this song') as HTMLButtonElement).disabled).toBe(false);
    // The video length travels to the player, so it can warn about intros.
    await click(byText('button', 'Practice this song'));
    await settle(100);
    expect(container.textContent).not.toContain("This song doesn't exist");
    expect(container.textContent).toContain('Hello');
  });

  it('"Any song": a longer official video waits for one tap, then the lyrics follow the video', async () => {
    localStorage.setItem('songs.level', JSON.stringify('a1'));
    render('/canciones/libre?lrc=1&yt=YQHsXMglC9A&g=pop&t=Hello&a=Adele&d=14&vd=60');
    await settle(100);
    await click(byText('button', 'Start'));
    await settle();
    // 30 s longer than the lyrics (0:30 min. length) → warning, and no pause at gaps while out of sync (intro).
    expect(container.textContent).toContain('30 s longer');
    fake.time = 20;
    await settle(250);
    expect(fake.pauses).toBe(0);

    // The singing starts at 0:30 → one tap moves the lyrics +29 s (first line is at 0:01).
    fake.time = 30;
    await click(byText('button', 'The singing starts now'));
    expect(container.textContent).toContain('+29.00s');
    expect(container.querySelector('.sg-sync-tip')).toBeNull();
    expect(JSON.parse(localStorage.getItem('songs.offsets') ?? '{}')['libre-1-YQHsXMglC9A']).toBe(29);

    // Now gaps pause again, in the right place.
    fake.time = 29 + 13.9;
    await settle(250);
    expect(fake.pauses).toBeGreaterThan(0);
    expect(container.querySelector('.sg-answer.is-waiting')).toBeTruthy();

    // While paused, tapping a line doesn't sync (wrong moment): the music plays on and waits for a tap on the line you hear…
    const plays = fake.plays;
    await click(container.querySelectorAll('.sg-line')[2]);
    expect(container.textContent).toContain('+29.00s');
    expect(fake.plays).toBe(plays + 1);
    expect(container.textContent).toContain('when you hear a line, tap it');
    // …and no stop at gaps meanwhile.
    const pauses = fake.pauses;
    await settle(250);
    expect(fake.pauses).toBe(pauses);
    // …while playing, tapping the line you hear syncs to it (line 3 starts at 0:07).
    fake.time = 50;
    await click(container.querySelectorAll('.sg-line')[2]);
    expect(container.textContent).toContain('+43.00s');
    await click(byText('button', 'reset'));
    expect(container.textContent).toContain('0.00s');
  });

  it('shows a friendly message for an unknown song', async () => {
    render('/canciones/nope');
    await settle();
    expect(container.textContent).toContain("This song doesn't exist");
  });
});
