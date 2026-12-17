/** Translate mode in lesson exercises: a tap on a word shows Spanish and does not answer; off again, taps answer. */
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
vi.mock('../core/auth/index', async (orig) => ({ ...(await orig<object>()), getAuthService: () => Promise.resolve(null) }));

import { AuthProvider } from '../core/auth/AuthContext';
import { ProgressProvider } from '../core/progress/ProgressContext';
import TopicPage from '../pages/TopicPage';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const settle = (ms = 100) => act(async () => void (await sleep(ms)));
let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  localStorage.clear();
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  delete (document as { caretRangeFromPoint?: unknown }).caretRangeFromPoint;
  vi.restoreAllMocks();
});

/** Pretends the pointer is over the first word of `el` (jsdom has no layout). */
function pointAtFirstWord(el: Element) {
  const text = Array.from(el.childNodes).find((n) => n.nodeType === Node.TEXT_NODE)!;
  (document as { caretRangeFromPoint?: unknown }).caretRangeFromPoint = () => {
    const r = document.createRange();
    r.setStart(text, 0);
    return r;
  };
  if (!Range.prototype.getClientRects) (Range.prototype as { getClientRects: unknown }).getClientRects = () => [];
  vi.spyOn(Range.prototype, 'getClientRects').mockReturnValue([{ left: 0, right: 1000, top: 0, bottom: 1000 }] as unknown as DOMRectList);
}

const click = (el: Element) => act(() => void el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX: 5, clientY: 5 })));

describe('lesson translate mode', () => {
  it('translates a tapped word without answering the exercise', async () => {
    act(() => {
      root.render(
        <AuthProvider>
          <ProgressProvider>
            <MemoryRouter initialEntries={['/nivel/a1/greetings-to-be/evaluacion']}>
              <Routes>
                <Route path="/nivel/:levelId/:topicId/:sectionId" element={<TopicPage />} />
              </Routes>
            </MemoryRouter>
          </ProgressProvider>
        </AuthProvider>,
      );
    });
    await settle(400);
    const toggle = container.querySelector<HTMLButtonElement>('.lt-toggle')!;
    expect(toggle).not.toBeNull();
    expect(toggle.getAttribute('aria-pressed')).toBe('false');

    click(toggle);
    expect(toggle.getAttribute('aria-pressed')).toBe('true');
    expect(container.textContent).toContain('Translate mode');

    await settle(600);
    const option = container.querySelector('.quiz__option')!;
    pointAtFirstWord(option);
    click(option);
    await settle();
    expect(container.querySelector('.tw-pop')).not.toBeNull();
    expect(container.querySelector('.quiz__option[aria-checked="true"]')).toBeNull();
    expect(container.querySelector('.feedback')).toBeNull();

    click(container.querySelector('.tw-pop [aria-label="Close"]')!);
    click(toggle);
    click(option);
    expect(container.querySelector('.tw-pop')).toBeNull();
    expect(container.querySelector('.quiz__option[aria-checked="true"]')).not.toBeNull();
  });
});
