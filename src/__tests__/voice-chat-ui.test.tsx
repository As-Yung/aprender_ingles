/** Talk (/hablar) smoke test: a full voice call with the AI, microphone and voice mocked. */
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
vi.mock('../core/auth/index', async (orig) => ({ ...(await orig<object>()), getAuthService: () => Promise.resolve(null) }));

const spoken: string[] = [];
vi.mock('../modules/audiobooks/ai/client', () => ({
  aiSupported: () => true,
  aiUnlockAudio: async () => undefined,
  aiWarmUp: async () => undefined,
  aiWarmUpEar: async () => undefined,
  aiPrefetch: () => undefined,
  aiStop: () => undefined,
  onModelProgress: () => () => undefined,
  aiSpeak: async (t: string) => void spoken.push(t),
}));

let pendingTurn: ((text: string) => void) | null = null;
vi.mock('../modules/voice-chat/listen', () => ({
  canHear: () => true,
  canHearWith: () => true,
  defaultEngine: () => 'browser',
  isBrave: () => false,
  listenTurn: (o: { onDone: (t: string) => void }) => {
    pendingTurn = o.onDone;
    return { finish: () => undefined, cancel: () => (pendingTurn = null) };
  },
}));

const sentTurns: { role: string; text: string }[][] = [];
const replies = ["Hey, I'm Alex! How's your day going so far?", 'Oh nice, you deployed it! What broke first?', 'You did great today. Say "I went", not "I goed".'];
vi.mock('../core/ai/providers', async (orig) => ({
  ...(await orig<object>()),
  streamChat: async (o: { turns: { role: string; text: string }[]; onText: (c: string) => void }) => {
    sentTurns.push(o.turns);
    const r = replies[sentTurns.length - 1] ?? 'Okay.';
    for (const c of r.match(/.{1,7}/g)!) o.onText(c);
    return { refused: false };
  },
}));

import { connectAi, disconnectAi } from '../core/ai/store';
import { AuthProvider } from '../core/auth/AuthContext';
import { ProgressProvider } from '../core/progress/ProgressContext';
import VoiceChatPage from '../modules/voice-chat/VoiceChatPage';
import { FEEDBACK_CUE, OPENING_CUE } from '../modules/voice-chat/talk';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
let container: HTMLDivElement;
let root: Root;
const settle = (ms = 30) => act(async () => void (await sleep(ms)));
const byText = (sel: string, text: string) => [...container.querySelectorAll(sel)].find((e) => e.textContent?.includes(text)) as HTMLElement | undefined;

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
          <MemoryRouter initialEntries={['/hablar']}>
            <Routes>
              <Route path="/hablar" element={<VoiceChatPage />} />
            </Routes>
          </MemoryRouter>
        </ProgressProvider>
      </AuthProvider>,
    ),
  );
}

describe('Talk', () => {
  it('asks for an AI key before the call', async () => {
    render();
    await settle();
    expect(container.textContent).toContain('Connect an AI with an API key');
    expect(byText('button', 'Start the call')?.hasAttribute('disabled')).toBe(true);
  });

  it('runs a voice call: bot greets, listens, answers, then gives feedback', async () => {
    render();
    await settle();
    // After the auth layer settled (it drops connections of other users).
    act(() => connectAi({ provider: 'gemini', mode: 'key', apiKey: 'AIza-test-key-0123456789', model: 'gemini-flash-latest', ownerId: '' }));
    await settle();
    act(() => byText('button', 'Start the call')!.click());
    await settle();
    expect(spoken.join(' ')).toContain("How's your day going so far?");
    expect(sentTurns[0]![0]!.text).toBe(OPENING_CUE);
    expect(container.textContent).toContain('Your turn: speak now');

    act(() => pendingTurn!('i deployed my sensor api yesterday'));
    await settle();
    expect(sentTurns[1]!.map((t) => t.role)).toEqual(['user', 'assistant', 'user']);
    expect(sentTurns[1]![2]!.text).toBe('i deployed my sensor api yesterday');
    expect(spoken.join(' ')).toContain('What broke first?');

    act(() => byText('button', 'End call')!.click());
    await settle();
    expect(container.textContent).toContain('Call ended');
    // Only one learner turn: no feedback button yet.
    expect(byText('button', 'How did I do?')).toBeUndefined();
  });

  it('gives spoken feedback after a longer call', async () => {
    spoken.length = 0;
    sentTurns.length = 0;
    render();
    await settle();
    // After the auth layer settled (it drops connections of other users).
    act(() => connectAi({ provider: 'gemini', mode: 'key', apiKey: 'AIza-test-key-0123456789', model: 'gemini-flash-latest', ownerId: '' }));
    await settle();
    act(() => byText('button', 'Start the call')!.click());
    await settle();
    act(() => pendingTurn!('i goed to work'));
    await settle();
    act(() => pendingTurn!('the mqtt broker'));
    await settle();
    act(() => byText('button', 'End call')!.click());
    await settle();
    act(() => byText('button', 'How did I do?')!.click());
    await settle();
    expect(sentTurns[sentTurns.length - 1]!.at(-1)!.text).toBe(FEEDBACK_CUE);
    expect(container.textContent).toContain('Your coach says');
  });
});
