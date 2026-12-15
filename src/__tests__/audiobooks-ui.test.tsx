/** Audiobooks smoke test: library, bilingual reader, word/phrase translation and chapter progress. */
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
vi.mock('../core/auth/index', async (orig) => ({ ...(await orig<object>()), getAuthService: () => Promise.resolve(null) }));

import { AuthProvider } from '../core/auth/AuthContext';
import { ProgressProvider } from '../core/progress/ProgressContext';
import AudiobookPage from '../modules/audiobooks/AudiobookPage';
import AudiobooksPage from '../modules/audiobooks/AudiobooksPage';
import { BOOKS } from '../modules/audiobooks/catalog';
import { getBookProgress } from '../modules/audiobooks/progress';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
let container: HTMLDivElement;
let root: Root;
const settle = (ms = 50) => act(async () => void (await sleep(ms)));
const click = (el: Element | null | undefined) => {
  if (!el) throw new Error('element not found');
  act(() => void (el as HTMLElement).dispatchEvent(new MouseEvent('click', { bubbles: true })));
};
const byText = (sel: string, text: string) => [...container.querySelectorAll(sel)].find((e) => e.textContent?.trim() === text);

function renderAt(path: string) {
  act(() =>
    root.render(
      <AuthProvider>
        <ProgressProvider>
          <MemoryRouter initialEntries={[path]}>
            <Routes>
              <Route path="/audiolibros" element={<AudiobooksPage />} />
              <Route path="/audiolibros/:bookId" element={<AudiobookPage />} />
            </Routes>
          </MemoryRouter>
        </ProgressProvider>
      </AuthProvider>,
    ),
  );
}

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

describe('Audiobooks', () => {
  it('lists every built-in book and explains shared books need the server in local mode', async () => {
    renderAt('/audiolibros');
    await settle();
    expect(container.querySelectorAll('.ab-book').length).toBe(BOOKS.length);
    click(byText('button', '📤 Shared by learners'));
    await settle();
    expect(container.textContent).toContain('need the online server');
  });

  it('reads a book with the Spanish version, translates words and phrases and saves progress', async () => {
    renderAt('/audiolibros/mayas-first-day');
    await settle(100);
    expect(container.querySelector('h1')?.textContent).toBe("Maya's First Day");
    // Side by side by default: Spanish sentences next to the English ones.
    expect(container.querySelector('.ab-es')?.textContent).toContain('Esta es Maya.');

    // A glossary expression is translated as a whole.
    click([...container.querySelectorAll('.ab-w')].find((w) => w.textContent === 'sensors'));
    expect(container.querySelector('.ab-pop__es')?.textContent).toContain('sensores inteligentes');
    expect(container.querySelector('.ab-pop__sentence')?.textContent).toContain('La empresa fabrica sensores inteligentes');
    click(container.querySelector('[aria-label="Close"]'));
    expect(container.querySelector('.ab-pop')).toBeNull();

    // A common word (inflected) comes from the built-in dictionary.
    click([...container.querySelectorAll('.ab-w')].find((w) => w.textContent === 'lives'));
    expect(container.querySelector('.ab-pop__text')?.textContent).toContain('lives');

    click(byText('button', 'Line by line'));
    expect(container.querySelector('.ab-line__es')?.textContent).toBe('Esta es Maya.');

    click(byText('button', 'Mark chapter as read'));
    expect(container.textContent).toContain('Chapter finished');
    expect(getBookProgress('mayas-first-day').done).toEqual([0]);

    click([...container.querySelectorAll('button')].find((b) => b.textContent?.startsWith('Next: The Team')));
    expect(container.querySelector('.ab-chtitle')?.textContent).toContain('The Team');
  });
});
