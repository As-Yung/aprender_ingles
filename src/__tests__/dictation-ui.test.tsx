/** Dictation page smoke test: play a whole round, one answer right, one with a typo, the rest skipped. */
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
vi.mock('../core/auth/index', async (orig) => ({ ...(await orig<object>()), getAuthService: () => Promise.resolve(null) }));
const spoken: string[] = [];
vi.mock('../core/speech/speech', async (orig) => ({
  ...(await orig<object>()),
  canPlayAudio: () => true,
  speak: (t: string) => {
    spoken.push(t);
    return Promise.resolve();
  },
  stopSpeaking: () => {},
}));

import { AuthProvider } from '../core/auth/AuthContext';
import { ProgressProvider } from '../core/progress/ProgressContext';
import DictationPage from '../modules/dictation/DictationPage';
import { getBest } from '../modules/dictation/logic';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
let container: HTMLDivElement;
let root: Root;
const settle = (ms = 50) => act(async () => void (await sleep(ms)));
const click = (el: Element | null | undefined) => {
  if (!el) throw new Error('element not found');
  act(() => void (el as HTMLElement).click());
};
const byText = (sel: string, text: string) => [...container.querySelectorAll(sel)].find((e) => e.textContent?.includes(text));
const type = (value: string) => {
  const input = container.querySelector('input.dict-input') as HTMLInputElement;
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
  act(() => {
    setter.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
};

beforeEach(() => {
  localStorage.clear();
  spoken.length = 0;
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe('Dictation page', () => {
  it('plays a round with word-by-word correction and saves the best score', async () => {
    act(() =>
      root.render(
        <AuthProvider>
          <ProgressProvider>
            <MemoryRouter initialEntries={['/dictados']}>
              <Routes>
                <Route path="/dictados" element={<DictationPage />} />
              </Routes>
            </MemoryRouter>
          </ProgressProvider>
        </AuthProvider>,
      ),
    );
    await settle(200);
    expect(container.textContent).toContain('Dictation');
    click(byText('.dict-mode', 'Short sentences'));
    click(byText('button', 'Start'));
    await settle();

    // 1: perfect answer (lowercase, no punctuation)
    const first = spoken.at(-1)!;
    type(first.toLowerCase().replace(/[.,!?]/g, ''));
    click(byText('button', 'Check'));
    expect(container.querySelector('.feedback--ok')).not.toBeNull();
    expect(container.querySelectorAll('.dict-tok--ok').length).toBeGreaterThan(2);
    click(byText('button', 'Next'));
    await settle();

    // 2: drop the last two words
    const second = spoken.at(-1)!;
    expect(second).not.toBe(first);
    type(second.split(' ').slice(0, -2).join(' '));
    click(byText('button', 'Check'));
    expect(container.querySelector('.dict-diff .dict-tok--missing')).not.toBeNull();
    click(byText('button', 'Next'));
    await settle();

    // rest: hint + give up
    for (let i = 2; i < 10; i++) {
      click(byText('button', 'Hint'));
      expect(container.querySelector('.dict-hint')?.textContent).toMatch(/_/);
      click(byText('button', "I don't know"));
      click(byText('button', i === 9 ? 'See results' : 'Next'));
      await settle(10);
    }
    expect(container.textContent).toContain('1 of 10 right');
    expect(container.textContent).toContain('To review');
    expect(Object.values(getBest()).length).toBe(1);
    click(byText('button', 'Practice the 9 I missed'));
    await settle();
    expect(container.textContent).toContain('1 / 9');
  });
});
