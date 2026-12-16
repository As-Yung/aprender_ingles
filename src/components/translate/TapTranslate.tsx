import { Fragment, useCallback, useEffect, useMemo, useState, type RefObject } from 'react';
import { loadAllLevels } from '../../content';
import { speak } from '../../core/speech/speech';
import { buildDict, cleanPhrase, cleanWord, glossWords, googleTranslateUrl, lookup, type Dict } from '../../modules/audiobooks/dictionary';
import './tap-translate.css';

/**
 * Tap-to-translate for songs and scenes (solo and PvP): tap a word, or select several words,
 * and a small card shows the Spanish meaning. Dictionary first (glossary > course vocabulary > common words);
 * the whole line can be machine-translated on demand (browser translator, or the in-browser model).
 */

let vocabPromise: Promise<Record<string, string>> | null = null;
/** Course vocabulary (all levels) as a dictionary, loaded once per page. */
export function loadVocabDict(): Promise<Record<string, string>> {
  vocabPromise ??= loadAllLevels()
    .then((levels) => {
      const out: Record<string, string> = {};
      for (const l of levels) for (const t of l.topics) t.vocabulary.forEach((v) => (out[v.term] = v.es));
      return out;
    })
    .catch(() => ({}));
  return vocabPromise;
}

const NO_GLOSSARY: Record<string, string> = {};

/** Dictionary for tap-to-translate: common words + course vocabulary + an optional glossary (wins). */
export function useTapDict(glossary: Record<string, string> = NO_GLOSSARY): Dict {
  const [vocab, setVocab] = useState<Record<string, string>>({});
  useEffect(() => {
    let alive = true;
    void loadVocabDict().then((v) => alive && setVocab(v));
    return () => {
      alive = false;
    };
  }, []);
  return useMemo(() => buildDict(vocab, glossary), [vocab, glossary]);
}

export interface TapPick {
  /** Word or phrase the learner tapped/selected. */
  text: string;
  /** The whole line it comes from (missing words already hidden), for "translate the line". */
  line?: string;
}

/** Splits a text into tappable words (spaces and punctuation stay as they are). */
export function TapWords({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\s+)/).map((p, k) =>
        /^\s*$/.test(p) || !cleanWord(p) ? (
          <Fragment key={k}>{p}</Fragment>
        ) : (
          <span key={k} className="tw-w" data-tw="">
            {p}
          </span>
        ),
      )}
    </>
  );
}

/** Text of the current selection if it is inside `box` and has more than one word. */
export function selectedPhrase(box: HTMLElement | null): string | null {
  const sel = typeof window !== 'undefined' ? window.getSelection() : null;
  if (!box || !sel || sel.isCollapsed) return null;
  const text = sel.toString().replace(/\s+/g, ' ').trim();
  if (!text.includes(' ')) return null;
  const a = sel.anchorNode;
  const b = sel.focusNode;
  if (!a || !b || !box.contains(a) || !box.contains(b)) return null;
  return text.slice(0, 300);
}

/** The tapped word (or the selected phrase) for a click inside `box`, or null when the click was not on a word. */
export function tappedText(e: { target: EventTarget | null }, box: HTMLElement | null): string | null {
  const phrase = selectedPhrase(box);
  if (phrase) return phrase;
  const el = (e.target as HTMLElement | null)?.closest?.<HTMLElement>('[data-tw]');
  if (!el || (box && !box.contains(el))) return null;
  const t = el.textContent ?? '';
  return cleanWord(t) ? t : null;
}

/** Selected phrase inside `box`, live (for the floating "Translate selection" button). */
export function useSelectionIn(box: RefObject<HTMLElement | null>): string | null {
  const [text, setText] = useState<string | null>(null);
  useEffect(() => {
    const on = () => setText(selectedPhrase(box.current));
    document.addEventListener('selectionchange', on);
    return () => document.removeEventListener('selectionchange', on);
  }, [box]);
  return text;
}

const strip = (s: string) => s.replace(/^[^\p{L}\p{N}']+|[^\p{L}\p{N}']+$/gu, '');

/** Floating card with the translation. */
export function TranslatePop({ pick, dict, onClose }: { pick: TapPick; dict: Dict; onClose: () => void }) {
  const hit = lookup(dict, pick.text);
  const words = !hit && pick.text.includes(' ') ? glossWords(dict, pick.text).slice(0, 12) : [];
  const [mt, setMt] = useState<{ en: string; es: string } | null>(null);
  const [busy, setBusy] = useState('');

  useEffect(() => {
    setMt(null);
    setBusy('');
  }, [pick.text, pick.line]);

  const machine = useCallback(async (en: string) => {
    setBusy('Translating… (the first time it can take a moment)');
    try {
      const { translateToSpanish } = await import('../../modules/audiobooks/ai/client');
      const [es] = await translateToSpanish([en]);
      setMt({ en, es: es || '—' });
      setBusy('');
    } catch {
      setBusy('Could not translate here. Try Google Translate.');
    }
  }, []);

  const lineToTranslate = pick.line && cleanPhrase(pick.line) !== cleanPhrase(pick.text) ? pick.line : null;

  return (
    <aside className="tw-pop card" role="dialog" aria-label="Translation">
      <div className="tw-pop__head">
        <strong className="tw-pop__text" lang="en">
          “{strip(pick.text)}”
        </strong>
        <button type="button" className="icon-btn" aria-label="Listen" onClick={() => void speak(pick.text)}>
          🔊
        </button>
        <button type="button" className="icon-btn" aria-label="Close" onClick={onClose}>
          ✕
        </button>
      </div>
      {hit ? (
        <p className="tw-pop__es" lang="es">
          🇪🇸 {hit.es}
          {hit.key !== cleanPhrase(pick.text) && <small className="muted"> ({hit.key})</small>}
        </p>
      ) : words.length ? (
        <ul className="tw-pop__words">
          {words.map((g, k) => (
            <li key={k}>
              <b lang="en">{g.word}</b> <span lang="es">{g.es ?? '—'}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted">No dictionary entry for this word. Translate the line or use Google Translate.</p>
      )}
      {mt && (
        <div className="tw-pop__line">
          <span className="eyebrow">{mt.en === pick.text ? 'Machine translation' : 'The whole line'}</span>
          <p lang="es">{mt.es}</p>
        </div>
      )}
      {busy && (
        <p className="muted small" aria-live="polite">
          {busy}
        </p>
      )}
      <div className="row row--tight">
        {!hit && pick.text.includes(' ') && !mt && (
          <button type="button" className="btn btn--small" disabled={!!busy} onClick={() => void machine(pick.text)}>
            🌐 Translate this phrase
          </button>
        )}
        {lineToTranslate && mt?.en !== lineToTranslate && (
          <button type="button" className="btn btn--small" disabled={!!busy && !mt} onClick={() => void machine(lineToTranslate)}>
            🌐 Translate the whole line
          </button>
        )}
        <a className="btn btn--ghost btn--small" href={googleTranslateUrl(lineToTranslate ?? pick.text)} target="_blank" rel="noopener noreferrer">
          Google Translate ↗
        </a>
      </div>
    </aside>
  );
}

/** "🌐 Translate selection" button shown while several words are selected. */
export function SelectionButton({ text, onPick }: { text: string | null; onPick: (text: string) => void }) {
  if (!text) return null;
  return (
    <button type="button" className="tw-selbtn btn btn--primary" onMouseDown={(e) => e.preventDefault()} onClick={() => onPick(text)}>
      🌐 Translate selection
    </button>
  );
}
