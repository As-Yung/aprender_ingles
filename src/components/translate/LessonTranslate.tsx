import { useEffect, useRef, useState, type ReactNode } from 'react';
import { cleanWord } from '../../modules/audiobooks/dictionary';
import { SelectionButton, TranslatePop, useSelectionIn, useTapDict, type TapPick } from './TapTranslate';
import './tap-translate.css';

/**
 * Translate mode for lesson exercises (any section: practice games, lab, quiz, dictation, conversation…).
 * The sections render their English in many shapes (buttons, chips, cards), so instead of marking every word,
 * this wraps the whole section: while "🌐 Translate" is on, a tap on any English word shows its Spanish
 * meaning and does NOT answer the exercise. Selecting several words works with the mode on or off.
 */

const WORD_CH = /[\p{L}\p{N}'’-]/u;
/** Spanish text, typing fields and the translator's own UI are never translated. */
const SKIP = '[lang="es"], input, textarea, select, [contenteditable="true"], .tw-pop, .lt-toggle, .tw-selbtn';
const BLOCK = 'p, li, button, label, td, th, h1, h2, h3, h4, blockquote, figcaption, [role="button"], [role="option"]';

interface Caret {
  node: Node;
  offset: number;
}

function caretAt(x: number, y: number): Caret | null {
  const d = document as Document & {
    caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null;
    caretRangeFromPoint?: (x: number, y: number) => Range | null;
  };
  if (typeof d.caretPositionFromPoint === 'function') {
    const p = d.caretPositionFromPoint(x, y);
    return p ? { node: p.offsetNode, offset: p.offset } : null;
  }
  if (typeof d.caretRangeFromPoint === 'function') {
    const r = d.caretRangeFromPoint(x, y);
    return r ? { node: r.startContainer, offset: r.startOffset } : null;
  }
  return null;
}

/** The word under the pointer, or null when the tap was on blank space, padding or a non-text element. */
export function wordAtPoint(target: EventTarget | null, x: number, y: number): { word: string; el: Element } | null {
  const caret = caretAt(x, y);
  if (caret && caret.node.nodeType === Node.TEXT_NODE) {
    const text = caret.node.textContent ?? '';
    let s = Math.min(caret.offset, text.length);
    let e = s;
    while (s > 0 && WORD_CH.test(text[s - 1]!)) s--;
    while (e < text.length && WORD_CH.test(text[e]!)) e++;
    const word = text.slice(s, e);
    if (!cleanWord(word)) return null;
    // The caret API snaps to the nearest character: make sure the pointer is really over the word.
    const range = document.createRange();
    range.setStart(caret.node, s);
    range.setEnd(caret.node, e);
    const over = Array.from(range.getClientRects()).some((r) => x >= r.left - 2 && x <= r.right + 2 && y >= r.top - 2 && y <= r.bottom + 2);
    const el = caret.node.parentElement;
    return over && el ? { word, el } : null;
  }
  // No caret API (old browsers, tests): use the tapped element when it holds a single word.
  const el = target instanceof Element ? target : null;
  const t = (el?.textContent ?? '').trim();
  if (!el || caret || !t || /\s/.test(t) || !cleanWord(t)) return null;
  return { word: t, el };
}

/** Sentence the word comes from, so the learner can translate the whole line. */
function lineOf(el: Element): string {
  const block = el.closest(BLOCK) ?? el.parentElement ?? el;
  return (block.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 300);
}

export function LessonTranslate({ children }: { children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState(false);
  const [pick, setPick] = useState<TapPick | null>(null);
  const selection = useSelectionIn(box);
  const dict = useTapDict();
  const onRef = useRef(on);
  onRef.current = on;

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    // Capture phase: runs before the exercise's own click handlers, so a translated tap never answers.
    const onClick = (e: MouseEvent) => {
      if (!onRef.current) return;
      const t = e.target as Element | null;
      if (t?.closest?.(SKIP)) return;
      const hit = wordAtPoint(e.target, e.clientX, e.clientY);
      if (!hit || hit.el.closest(SKIP)) return;
      e.preventDefault();
      e.stopPropagation();
      setPick({ text: hit.word, line: lineOf(hit.el) });
    };
    el.addEventListener('click', onClick, true);
    return () => el.removeEventListener('click', onClick, true);
  }, []);

  const toggle = () => {
    setOn((v) => !v);
    setPick(null);
  };

  return (
    <div ref={box} className={on ? 'lt-box is-on' : 'lt-box'}>
      {on && (
        <p className="callout lt-hint" role="status">
          🌐 <b>Translate mode:</b> tap any English word to see it in Spanish, or select several words for a phrase. Turn it off to answer.
        </p>
      )}
      {children}
      {pick ? (
        <TranslatePop pick={pick} dict={dict} onClose={() => setPick(null)} />
      ) : (
        <SelectionButton
          text={selection}
          onPick={(t) => {
            const anchor = window.getSelection()?.anchorNode?.parentElement;
            setPick({ text: t, line: anchor ? lineOf(anchor) : undefined });
          }}
        />
      )}
      <button
        type="button"
        className={`lt-toggle btn ${on ? 'btn--primary' : ''}`}
        aria-pressed={on}
        title="Tap words in the exercise to see them in Spanish"
        onClick={toggle}
      >
        🌐 {on ? 'Translate: ON' : 'Translate'}
      </button>
    </div>
  );
}
