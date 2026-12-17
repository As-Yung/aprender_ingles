/** Notes UI: the “Explained simply” block, grammar words and the simple-words card render. */
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { loadLevel } from '../content';
import { grammarWordsIn } from '../content/grammarWords';
import NotesSection from '../modules/notes/NotesSection';
import VisualCardsSection from '../modules/visual-cards/VisualCardsSection';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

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
});

describe('Notes: explained simply', () => {
  it('shows the plain-language block before the detailed notes', async () => {
    const level = await loadLevel('b2');
    const topic = level.topics.find((t) => t.id === 'conditionals')!;
    act(() => root.render(<NotesSection level={level} topic={topic} topicKey="b2/conditionals" onComplete={() => {}} />));
    const text = container.textContent ?? '';
    expect(text).toContain('Explained simply');
    expect(text).toContain(topic.explain!.idea);
    expect(text).toContain('Common mistakes');
    expect(text.indexOf('Explained simply')).toBeLessThan(text.indexOf('Detailed notes'));
    expect(text).toContain('Grammar words in these notes');
  });

  it('visual cards include an “In simple words” card and word examples', async () => {
    const level = await loadLevel('a1');
    const topic = level.topics[0]!;
    act(() => root.render(<VisualCardsSection level={level} topic={topic} topicKey={`a1/${topic.id}`} onComplete={() => {}} />));
    const text = container.textContent ?? '';
    expect(text).toContain('In simple words');
    expect(text).toContain(topic.vocabulary[0]!.example);
  });

  it('finds the grammar words used in a text', () => {
    const found = grammarWordsIn(['Pasiva = be + participio; el sujeto va primero.']).map((w) => w.term);
    expect(found).toEqual(expect.arrayContaining(['Sujeto', 'Participio', 'Voz pasiva']));
    expect(found).not.toContain('Subjuntivo');
  });
});
