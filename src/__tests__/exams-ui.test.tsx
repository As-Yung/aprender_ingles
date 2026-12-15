/** Lesson exams UI smoke test: the list and one exam render, and the final test stays locked. */
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
vi.mock('../core/auth/index', async (orig) => ({ ...(await orig<object>()), getAuthService: () => Promise.resolve(null) }));

import { AuthProvider } from '../core/auth/AuthContext';
import { ProgressProvider } from '../core/progress/ProgressContext';
import ExamPage from '../modules/exams/ExamPage';
import ExamsPage from '../modules/exams/ExamsPage';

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
              <Route path="/examenes" element={<ExamsPage />} />
              <Route path="/examenes/:levelId/:topicId" element={<ExamPage />} />
            </Routes>
          </MemoryRouter>
        </ProgressProvider>
      </AuthProvider>,
    );
  });
}
const settle = (ms = 100) => act(async () => void (await sleep(ms)));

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

describe('exams UI', () => {
  it('lists every lesson exam by level', async () => {
    render('/examenes');
    await settle(300);
    expect(container.textContent).toContain('Lesson exams');
    const rows = container.querySelectorAll('a.exam-row');
    expect(rows.length).toBeGreaterThan(20);
    expect(rows[0]!.getAttribute('href')).toMatch(/^\/examenes\/a1\//);
  });

  it('shows the four parts and keeps the final test locked', async () => {
    render('/examenes');
    await settle(300);
    const href = container.querySelector('a.exam-row')!.getAttribute('href')!;
    act(() => root.unmount());
    root = createRoot(container);
    render(href);
    await settle(300);
    expect(container.querySelectorAll('.exam-part')).toHaveLength(4);
    expect(container.querySelectorAll('a[href^="/canciones/"]')).toHaveLength(3);
    expect(container.querySelectorAll('a[href^="/escenas/"]')).toHaveLength(3);
    expect(container.querySelector('.exam-final.is-locked')).not.toBeNull();
  });
});
