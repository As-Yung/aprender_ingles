/** Writing (/escribir) smoke test: quick check without AI, and a full AI correction (AI mocked). */
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
vi.mock('../core/auth/index', async (orig) => ({ ...(await orig<object>()), getAuthService: () => Promise.resolve(null) }));

const sent: { system: string; text: string }[] = [];
const AI_REPLY = JSON.stringify({
  corrected: 'Yesterday I went to the office and I fixed a bug.',
  score: 72,
  level_guess: 'A2',
  summary_es: 'Buen texto. Repasa el pasado de los verbos irregulares.',
  mistakes: [{ original: 'goed', fix: 'went', type: 'grammar', explanation_es: '«Go» es irregular: su pasado es «went».' }],
  better_version: 'Yesterday I went to the office and fixed a bug.',
  tips_es: ['Practica los verbos irregulares.'],
});
vi.mock('../core/ai/providers', async (orig) => ({
  ...(await orig<object>()),
  streamChat: async (o: { system: string; turns: { text: string }[]; onText: (c: string) => void }) => {
    sent.push({ system: o.system, text: o.turns[0]!.text });
    for (const c of AI_REPLY.match(/.{1,9}/gs)!) o.onText(c);
    return { refused: false };
  },
}));

import { connectAi, disconnectAi } from '../core/ai/store';
import { AuthProvider } from '../core/auth/AuthContext';
import { ProgressProvider } from '../core/progress/ProgressContext';
import WritingPage from '../modules/writing/WritingPage';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
let container: HTMLDivElement;
let root: Root;
const settle = (ms = 30) => act(async () => void (await sleep(ms)));
const byText = (sel: string, text: string) => [...container.querySelectorAll(sel)].find((e) => e.textContent?.includes(text)) as HTMLElement | undefined;

function type(text: string) {
  const ta = container.querySelector('textarea')!;
  const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!;
  act(() => {
    setter.call(ta, text);
    ta.dispatchEvent(new Event('input', { bubbles: true }));
  });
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
  disconnectAi();
});

function render() {
  act(() =>
    root.render(
      <AuthProvider>
        <ProgressProvider>
          <MemoryRouter initialEntries={['/escribir']}>
            <Routes>
              <Route path="/escribir" element={<WritingPage />} />
            </Routes>
          </MemoryRouter>
        </ProgressProvider>
      </AuthProvider>,
    ),
  );
}

describe('Writing', () => {
  it('quick check works without an AI and explains in Spanish', async () => {
    render();
    await settle();
    expect(byText('button', 'Check with')).toBeUndefined();
    type('i have 20 years and i live in Bogota');
    act(() => byText('button', 'Quick check')!.click());
    await settle();
    expect(container.textContent).toContain('Quick check');
    expect(container.querySelector('.writing-diff ins')?.textContent).toContain('I');
    expect(container.textContent).toContain('La edad se dice con «to be»');
    // Saved to the history on this device.
    expect(container.textContent).toContain('Your past texts (1)');
  });

  it('full AI correction with score, mistakes and a better version', async () => {
    render();
    await settle();
    act(() => connectAi({ provider: 'gemini', mode: 'key', apiKey: 'AIza-test-key-0123456789', model: 'gemini-flash-lite-latest', ownerId: '' }));
    await settle();
    act(() => byText('button', 'B1')!.click());
    act(() => byText('button', 'A project I built')!.click());
    type('Yesterday I goed to the office and I fixed a bug.');
    act(() => byText('button', 'Check with Gemini')!.click());
    await settle();
    expect(sent[0]!.system).toContain('target level is B1');
    expect(sent[0]!.text).toContain('<learner_text>');
    expect(sent[0]!.text).toContain('Describe a project you built');
    expect(container.textContent).toContain('72/100');
    expect(container.textContent).toContain('«Go» es irregular');
    expect(container.textContent).toContain('How a native speaker might write it');
    act(() => byText('button', 'Keep editing the corrected text')!.click());
    expect(container.querySelector('textarea')!.value).toBe('Yesterday I went to the office and I fixed a bug.');
  });
});
