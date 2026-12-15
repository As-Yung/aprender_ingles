/**
 * 🔗 "Your video" in Scene Practice: transcript parsing, intro skipping, and a full practice-only
 * play with a fake YouTube player (no server run is started).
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
  getYouTubeInfo: async () => ({ title: 'Funny office scene', author: 'Some Channel', duration: 200 }),
}));

import { AuthProvider } from '../core/auth/AuthContext';
import { ProgressProvider } from '../core/progress/ProgressContext';
import { SCENES } from '../modules/scenes/catalog';
import { customToScene, parseTranscript, suggestExcerpt } from '../modules/scenes/custom';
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


const YT_COPY = `0:00
[Music]
0:04
Hey guys, welcome back to my channel!
0:07
Today we're watching a classic scene, don't forget to subscribe.
0:12
4 seconds
Where were you last night?
0:15
I was at the office, working late.
0:18
At midnight? You never work late.
0:21
Okay, fine. I was at the bowling alley with Kevin.
0:25
Bowling? You hate bowling.
0:28
I don't hate it. I'm just really bad at it.
0:32
[Laughter]
0:33
So you lied to me because of bowling?`;

const SRT = `1
00:01:02,500 --> 00:01:04,000
<i>What are you doing here?</i>

2
00:01:04,200 --> 00:01:06,000
- I could ask you the same thing.
`;

describe('custom scene transcript', () => {
  it('reads YouTube transcript copies, drops noise and screen-reader times', () => {
    const lines = parseTranscript(YT_COPY);
    expect(lines[0]).toEqual({ t: 4, text: 'Hey guys, welcome back to my channel!' });
    expect(lines.find((l) => l.t === 12)?.text).toBe('Where were you last night?');
    expect(lines.some((l) => /Music|Laughter|seconds/.test(l.text))).toBe(false);
    expect(parseTranscript('0:05 Hi there.\n1:02:03 Bye now.')).toEqual([
      { t: 5, text: 'Hi there.' },
      { t: 3723, text: 'Bye now.' },
    ]);
  });

  it('reads SRT / VTT files', () => {
    expect(parseTranscript(SRT)).toEqual([
      { t: 62.5, text: 'What are you doing here?' },
      { t: 64.2, text: 'I could ask you the same thing.' },
    ]);
    expect(parseTranscript('WEBVTT\n\n00:05.000 --> 00:07.000\nHello &amp; bye')).toEqual([{ t: 5, text: 'Hello & bye' }]);
  });

  it('skips the channel intro, or starts at the first line when there is none', () => {
    const lines = parseTranscript(YT_COPY);
    const s = suggestExcerpt(lines);
    expect(s.skipped).toBe(2);
    expect(lines[s.from]!.text).toBe('Where were you last night?');
    expect(s.to).toBe(lines.length - 1);
    const plain = parseTranscript('0:30\nWhere were you?\n0:33\nAt work.');
    expect(suggestExcerpt(plain)).toEqual({ from: 0, to: 1, skipped: 0 });
    // The excerpt starts at the first spoken line, not at 0:00 (music intros are skipped).
    const sc = customToScene({ youtubeId: 'abcdefghijk', title: 'x', channel: 'c', duration: 60, genre: 'sitcom', lines: plain, from: 0, to: 1, offset: 0 });
    expect(sc.start).toBe(29.5);
    expect(sc.end).toBeGreaterThan(33);
    // A sync offset moves every line.
    expect(customToScene({ youtubeId: 'abcdefghijk', title: 'x', channel: 'c', duration: 60, genre: 'sitcom', lines: plain, from: 0, to: 1, offset: -2 }).lines[0]!.t).toBe(28);
  });
});

describe('Your video', () => {
  it('builds a practice-only scene from a link + transcript and plays it', async () => {
    localStorage.setItem('scenes.level', JSON.stringify('a1'));
    render('/escenas?tab=any');
    await settle();
    const linkInput = container.querySelector('input[aria-label="YouTube link"]') as HTMLInputElement;
    const setValue = (el: HTMLInputElement | HTMLTextAreaElement, v: string) =>
      act(() => {
        const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
        Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(el, v);
        el.dispatchEvent(new Event('input', { bubbles: true }));
      });
    await setValue(linkInput, 'https://youtu.be/AbCdEfGhIjK');
    await click(byText('button', 'Use this video'));
    await settle();
    expect(container.textContent).toContain('Funny office scene');
    await setValue(container.querySelector('textarea')!, YT_COPY);
    await settle();
    expect(container.textContent).toContain("We skipped 2 lines");
    expect(container.querySelectorAll('.sc-pick li.is-in')).toHaveLength(7);
    // Move the end two lines earlier.
    const rows = [...container.querySelectorAll('.sc-pick li')];
    await click(byText('.sc-pick li', 'You hate bowling')!.querySelectorAll('button')[1]);
    expect(container.querySelectorAll('.sc-pick li.is-in')).toHaveLength(5);
    expect(rows.length).toBe(9);
    await click(byText('button', 'Practice this part'));
    await settle(100);

    expect(container.textContent).toContain('Your video');
    expect(container.textContent).toContain('practice only');
    // Sync: +0.5 s moves the excerpt.
    await click(byText('button', '+0.5 s'));
    expect(container.textContent).toContain('+0.5 s');
    await click(byText('button', 'reset'));
    // Tap a line while watching the whole clip = it starts now.
    await click(byText('button', 'Whole clip'));
    fake.time = 13;
    await click(container.querySelector('.sc-tap'));
    expect(container.textContent).toContain('+1.0 s');
    await click(byText('button', 'reset'));

    await click(byText('button', 'Start the exercise'));
    await settle();
    expect(fake.time).toBe(11.5);
    expect(container.querySelectorAll('.sg-line')).toHaveLength(5);
    const end = 28; // last line (0:25) ends when the next one starts (0:28)
    for (let i = 0; i < 20 && container.querySelector('.sg-answer'); i++) {
      fake.time = end;
      await settle(150);
      await click(container.querySelector('.sg-options button'));
      await settle(20);
    }
    fake.time = end + 5;
    fake.playing = true;
    await settle(300);
    expect(container.querySelector('.sg-results-card')).toBeTruthy();
    expect(container.textContent).toContain('your own videos are not ranked');
  });

  it('opens a catalogue scene when its link is pasted', async () => {
    const scene = SCENES[0]!;
    render('/escenas?tab=any');
    await settle();
    const input = container.querySelector('input[aria-label="YouTube link"]') as HTMLInputElement;
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, `https://www.youtube.com/watch?v=${scene.youtubeId}`);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await click(byText('button', 'Use this video'));
    await settle();
    expect(container.textContent).toContain(scene.title);
  });
});
