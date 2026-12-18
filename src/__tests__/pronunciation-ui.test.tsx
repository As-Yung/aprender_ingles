/** Pronunciation drill: say a phrase (microphone mocked) and see each word graded. */
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let pendingTurn: ((text: string) => void) | null = null;
vi.mock('../modules/voice-chat/listen', () => ({
  canHear: () => true,
  canHearWith: () => true,
  defaultEngine: () => 'browser',
  listenTurn: (o: { onDone: (t: string) => void }) => {
    pendingTurn = o.onDone;
    return { finish: () => undefined, cancel: () => (pendingTurn = null) };
  },
}));
const spoken: string[] = [];
vi.mock('../core/speech/speech', () => ({
  speak: async (t: string) => void spoken.push(t),
  stopSpeaking: () => undefined,
}));

import { PronunciationDrill, type DrillSummary } from '../modules/pronunciation/PronunciationDrill';

let container: HTMLDivElement;
let root: Root;
const btn = (text: string) => [...container.querySelectorAll('button')].find((b) => b.textContent?.includes(text)) as HTMLButtonElement;

beforeEach(() => {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe('PronunciationDrill', () => {
  it('colours each word, lets you hear a word and finishes with a score', () => {
    let summary: DrillSummary | null = null;
    act(() => root.render(<PronunciationDrill phrases={[{ en: 'I think the server is down.' }]} onFinish={(s) => (summary = s)} />));
    act(() => btn('Say it').click());
    expect(btn('Done')).toBeTruthy();
    act(() => pendingTurn!('I sink the server down'));
    const words = [...container.querySelectorAll('.pron-word')];
    expect(words.map((w) => w.className.replace('pron-word pron-word--', ''))).toEqual(['ok', 'close', 'ok', 'ok', 'missed', 'ok']);
    expect(container.textContent).toContain('75% of the words were clear');
    expect(container.textContent).toContain('I heard: “I sink the server down”');
    act(() => (words[4] as HTMLButtonElement).click());
    expect(spoken).toContain('is');
    // A better try replaces the best score.
    act(() => btn('Try again').click());
    act(() => pendingTurn!('I think the server is down'));
    expect(container.textContent).toContain('100% of the words were clear');
    act(() => btn('See results').click());
    expect(summary).toEqual({ score: 100, weak: [] });
    expect(container.textContent).toContain('Every word was clear');
  });
});
