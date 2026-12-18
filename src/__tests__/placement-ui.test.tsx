/** Placement test UI: a beginner who answers "I don't know" is placed at A1; a strong learner climbs. */
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
vi.mock('../core/auth/index', async (orig) => ({ ...(await orig<object>()), getAuthService: () => Promise.resolve(null) }));
vi.mock('../core/speech/speech', async (orig) => ({ ...(await orig<object>()), speak: () => Promise.resolve(), stopSpeaking: () => undefined }));

import { AuthProvider } from '../core/auth/AuthContext';
import { ProgressProvider } from '../core/progress/ProgressContext';
import { BANK, PLACEMENT_LEVELS } from '../modules/placement/bank';
import PlacementPage from '../modules/placement/PlacementPage';

let container: HTMLDivElement;
let root: Root;
const settle = () => act(async () => void (await new Promise((r) => setTimeout(r, 50))));
const buttons = () => [...container.querySelectorAll('button')];
const click = (label: string) =>
  act(() => (buttons().find((b) => b.textContent?.trim() === label) ?? buttons().find((b) => b.textContent?.includes(label)))!.click());
const correctOf = (prompt: string) => PLACEMENT_LEVELS.flatMap((l) => BANK[l]).find((q) => q.prompt === prompt)!.options[0];

beforeEach(async () => {
  localStorage.clear();
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root.render(
      <AuthProvider>
        <ProgressProvider>
          <MemoryRouter initialEntries={['/prueba-nivel']}>
            <Routes>
              <Route path="/prueba-nivel" element={<PlacementPage />} />
            </Routes>
          </MemoryRouter>
        </ProgressProvider>
      </AuthProvider>,
    );
  });
  await settle();
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe('placement UI', () => {
  it('places a beginner at A1 and shows the mistakes with Spanish explanations', async () => {
    expect(container.textContent).toContain('English level test');
    click('Start the test');
    for (let i = 0; i < 5; i++) click("I don't know");
    expect(container.textContent).toContain('Your level');
    expect(container.querySelector('.placement-result__badge')?.textContent).toBe('A1');
    expect(container.textContent).toContain('Review your mistakes');
    expect(container.querySelector('a[href="/nivel/a1"]')).toBeTruthy();
  });

  it('climbs to the next level when a stage is passed', async () => {
    click('Start the test');
    for (let i = 0; i < 5; i++) {
      const prompt = container.querySelector('.quiz__prompt')!.textContent!;
      click(correctOf(prompt));
    }
    expect(container.querySelector('.placement-q .level-card__badge')?.textContent).toBe('A2');
    for (let i = 0; i < 5; i++) click("I don't know");
    expect(container.querySelector('.placement-result__badge')?.textContent).toBe('A2');
  });
});
