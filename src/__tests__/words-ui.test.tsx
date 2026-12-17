/** Words section smoke test: learn a batch of new words end to end, missing one on purpose. */
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
vi.mock('../core/auth/index', async (orig) => ({ ...(await orig<object>()), getAuthService: () => Promise.resolve(null) }));

import { loadAllLevels } from '../content';
import { AuthProvider } from '../core/auth/AuthContext';
import { ProgressProvider } from '../core/progress/ProgressContext';
import { collectWords, pickNew } from '../modules/words/logic';
import WordsPage from '../modules/words/WordsPage';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
let container: HTMLDivElement;
let root: Root;
const settle = (ms = 50) => act(async () => void (await sleep(ms)));
const click = (el: Element | null | undefined) => {
  if (!el) throw new Error('element not found');
  act(() => void (el as HTMLElement).click());
};
const byText = (sel: string, text: string) => [...container.querySelectorAll(sel)].find((e) => e.textContent?.includes(text));

beforeEach(() => {
  localStorage.clear();
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe('Words', () => {
  it('teaches a batch of new words, re-asks the missed one and counts the day', async () => {
    const batch = pickNew(collectWords(await loadAllLevels()), {}, 'a1', 5);
    act(() =>
      root.render(
        <AuthProvider>
          <ProgressProvider>
            <MemoryRouter initialEntries={['/palabras']}>
              <Routes>
                <Route path="/palabras" element={<WordsPage />} />
              </Routes>
            </MemoryRouter>
          </ProgressProvider>
        </AuthProvider>,
      ),
    );
    await settle(200);
    expect(container.textContent).toContain('Today: 0 / 10 new words');
    expect(container.querySelectorAll('.words-item').length).toBeGreaterThan(5);

    click(byText('button', 'Learn 5 new words'));
    for (const w of batch) {
      expect(container.querySelector('.words-intro__term')?.textContent).toBe(w.item.term);
      click(byText('button', 'Got it'));
    }

    // Quick check: miss the first word, get the rest right; the missed one comes back at the end.
    for (let n = 0; n < 6; n++) {
      const term = container.querySelector('.words-intro__term')?.textContent;
      const w = batch.find((b) => b.item.term === term)!;
      const options = [...container.querySelectorAll('.quiz__option')];
      const pick = n === 0 ? options.find((o) => o.textContent !== w.item.es) : options.find((o) => o.textContent === w.item.es);
      click(pick);
      expect(container.querySelector('.feedback')?.className).toContain(n === 0 ? 'feedback--bad' : 'feedback--ok');
      click(byText('button', 'Next'));
    }
    expect(container.textContent).toContain('4 of 5 right on the first try');
    await settle();
    click(byText('button', 'Done'));
    expect(container.textContent).toContain('Today: 5 / 10 new words');
    // 4 known words wait until tomorrow; the missed one is due again today.
    expect(container.textContent).toContain('1 word is waiting for review');
    expect(byText('.words-stat', 'learning')?.textContent).toContain('5');
  });

  it('practices seen words anytime without changing the review schedule', async () => {
    const batch = pickNew(collectWords(await loadAllLevels()), {}, 'a1', 5);
    act(() =>
      root.render(
        <AuthProvider>
          <ProgressProvider>
            <MemoryRouter initialEntries={['/palabras']}>
              <Routes>
                <Route path="/palabras" element={<WordsPage />} />
              </Routes>
            </MemoryRouter>
          </ProgressProvider>
        </AuthProvider>,
      ),
    );
    await settle(200);
    expect(container.textContent).toContain('Learn your first words and you can practice them here anytime');

    // Learn 5 words, all right: nothing is due until tomorrow.
    click(byText('button', 'Learn 5 new words'));
    for (let n = 0; n < 5; n++) click(byText('button', 'Got it'));
    for (let n = 0; n < 5; n++) {
      const w = batch.find((b) => b.item.term === container.querySelector('.words-intro__term')?.textContent)!;
      click([...container.querySelectorAll('.quiz__option')].find((o) => o.textContent === w.item.es));
      click(byText('button', 'Next'));
    }
    await settle();
    click(byText('button', 'Done'));
    expect(container.textContent).toContain('Nothing to review right now');

    // Practice anyway: answer anything until the round ends.
    click(byText('button', 'Practice 5 words'));
    expect(container.textContent).toContain('🎯 Practice');
    for (let n = 0; n < 30 && !byText('button', 'Done'); n++) {
      const option = container.querySelector('.quiz__option');
      if (option) click(option);
      else {
        const form = container.querySelector('form');
        const input = container.querySelector('input.input') as HTMLInputElement;
        act(() => {
          Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, 'zzz');
          input.dispatchEvent(new Event('input', { bubbles: true }));
        });
        act(() => void form?.requestSubmit());
      }
      click(byText('button', 'Next'));
    }
    expect(container.textContent).toContain('review schedule did not change');
    expect(byText('button', 'Practice again')).toBeTruthy();
    await settle();
    click(byText('button', 'Done'));
    // Still nothing due, and the 5 words keep their boxes.
    expect(container.textContent).toContain('Nothing to review right now');
    expect(byText('.words-stat', 'learning')?.textContent).toContain('5');
  });
});
