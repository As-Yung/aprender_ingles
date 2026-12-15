import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { loadAllLevels } from '../../content';
import { useProgress } from '../../core/progress/ProgressContext';
import { readJson, writeJson } from '../../core/security/storage';
import { canPlayAudio, speak, stopSpeaking } from '../../core/speech/speech';
import { buildDict, cleanPhrase, cleanWord, glossWords, googleTranslateUrl, lookup, phraseSpans, type Dict } from './dictionary';
import { getBookProgress, saveBookProgress } from './progress';
import type { BookChapter, BookSentence } from './types';

export type ViewMode = 'en' | 'both' | 'lines' | 'pdf';
const VIEW_KEY = 'ai.books.view';
const RATE_KEY = 'ai.books.rate';
const RATES = [0.75, 0.9, 1, 1.1, 1.25];

/** Course vocabulary (all levels) as an extra dictionary, loaded once. */
let vocabPromise: Promise<Record<string, string>> | null = null;
function loadVocabDict(): Promise<Record<string, string>> {
  vocabPromise ??= loadAllLevels()
    .then((levels) => {
      const out: Record<string, string> = {};
      for (const l of levels) for (const t of l.topics) t.vocabulary.forEach((v) => (out[v.term] = v.es));
      return out;
    })
    .catch(() => ({}));
  return vocabPromise;
}

interface Pick {
  text: string;
  /** Sentence indexes (in the current chapter) the selection touches. */
  sentences: number[];
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export interface ReaderProps {
  /** Key used to remember where the learner stopped. */
  bookKey: string;
  chapters: BookChapter[];
  glossary?: Record<string, string>;
  /** Uploaded books: text of each page of the Spanish PDF (not aligned sentence by sentence). */
  esPages?: string[];
  onChapterDone?: (chapter: number) => void;
  onChapterChange?: (chapter: number) => void;
  /** The Spanish column is filled in automatically (machine translation), even if still empty. */
  autoSpanish?: boolean;
  /** Short status shown above the text (e.g. "Translating… 12 / 30"). */
  spanishStatus?: string;
  /** Custom voice (uploaded books use the AI voice). Default: the app's speech engine. */
  voice?: ReaderVoice;
  /** Extra controls for the toolbar. */
  toolbarExtra?: ReactNode;
}

export interface ReaderVoice {
  speak(text: string, rate: number): Promise<void>;
  stop(): void;
  prefetch?(texts: string[], rate: number): void;
}

export function Reader({
  bookKey,
  chapters,
  glossary = {},
  esPages,
  onChapterDone,
  onChapterChange,
  autoSpanish,
  spanishStatus,
  voice,
  toolbarExtra,
}: ReaderProps) {
  const { recordActivity } = useProgress();
  const aligned = Boolean(autoSpanish) || chapters.some((c) => c.paragraphs.some((p) => p.some((s) => s.es)));
  const hasSpanish = aligned || Boolean(esPages?.length);
  const start = useMemo(() => getBookProgress(bookKey), [bookKey]);
  const [chapter, setChapter] = useState(() => Math.min(start.chapter, Math.max(0, chapters.length - 1)));
  const [cur, setCur] = useState(() => start.sentence);
  const [playing, setPlaying] = useState(false);
  const [done, setDone] = useState<number[]>(start.done);
  const [view, setViewState] = useState<ViewMode>(() => {
    const v = readJson<ViewMode>('local', VIEW_KEY, 'both');
    if (!hasSpanish) return 'en';
    if (v === 'pdf') return esPages?.length ? 'pdf' : 'both';
    if (v === 'lines') return aligned ? 'lines' : 'both';
    return v === 'en' ? 'en' : 'both';
  });
  const [rate, setRateState] = useState<number>(() => {
    const r = readJson<number>('local', RATE_KEY, 1);
    return RATES.includes(r) ? r : 1;
  });
  const [esOffset, setEsOffset] = useState(0);
  const [pick, setPick] = useState<Pick | null>(null);
  const [pendingSel, setPendingSel] = useState<Pick | null>(null);
  const [vocab, setVocab] = useState<Record<string, string>>({});
  const runRef = useRef(0);
  const textRef = useRef<HTMLDivElement>(null);

  const dict: Dict = useMemo(() => buildDict(vocab, glossary), [vocab, glossary]);
  const glossKeys = useMemo(() => new Set(Object.keys(glossary).map(cleanPhrase)), [glossary]);
  const ch = chapters[chapter];
  const sentences: BookSentence[] = useMemo(() => ch?.paragraphs.flat() ?? [], [ch]);

  useEffect(() => {
    let alive = true;
    void loadVocabDict().then((v) => alive && setVocab(v));
    return () => {
      alive = false;
    };
  }, []);

  const stop = useCallback(() => {
    runRef.current++;
    voice?.stop();
    stopSpeaking();
    setPlaying(false);
  }, [voice]);

  useEffect(() => stop, [stop]);

  useEffect(() => {
    onChapterChange?.(chapter);
  }, [chapter, onChapterChange]);

  const setView = (v: ViewMode) => {
    writeJson('local', VIEW_KEY, v);
    setViewState(v);
  };
  const setRate = (r: number) => {
    writeJson('local', RATE_KEY, r);
    setRateState(r);
  };

  const finishChapter = useCallback(
    (i: number) => {
      const p = saveBookProgress(bookKey, { done: [...getBookProgress(bookKey).done, i] });
      setDone(p.done);
      recordActivity();
      onChapterDone?.(i);
    },
    [bookKey, recordActivity, onChapterDone],
  );

  const playFrom = useCallback(
    async (from: number) => {
      const run = ++runRef.current;
      voice?.stop();
      stopSpeaking();
      runRef.current = run;
      setPlaying(true);
      setPick(null);
      for (let k = Math.max(0, from); k < sentences.length; k++) {
        if (runRef.current !== run) return;
        setCur(k);
        saveBookProgress(bookKey, { chapter, sentence: k });
        const t0 = Date.now();
        const text = sentences[k]!.en;
        if (voice) {
          voice.prefetch?.(
            sentences.slice(k + 1, k + 3).map((x) => x.en),
            rate,
          );
          try {
            await voice.speak(text, rate);
          } catch {
            if (runRef.current === run) await speak(text, { rate }); // AI voice failed: device voice
          }
        } else await speak(text, { rate });
        if (runRef.current !== run) return;
        // If nothing could be played (no voice available) don't race through the text.
        await sleep(Date.now() - t0 < 150 ? 1200 : 250);
      }
      if (runRef.current !== run) return;
      setPlaying(false);
      finishChapter(chapter);
    },
    [sentences, rate, bookKey, chapter, finishChapter, voice],
  );

  const goChapter = (i: number) => {
    stop();
    setChapter(i);
    setCur(0);
    setPick(null);
    setEsOffset(0);
    saveBookProgress(bookKey, { chapter: i, sentence: 0 });
    textRef.current?.scrollIntoView?.({ block: 'start', behavior: 'smooth' });
  };

  // Keep the sentence being read in view.
  useEffect(() => {
    if (!playing) return;
    const el = textRef.current?.querySelector(`[data-s="${cur}"]`);
    el?.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
  }, [cur, playing]);

  /** Selection (drag on desktop, long-press on phones) inside the English text. */
  const readSelection = useCallback((): Pick | null => {
    const sel = typeof window !== 'undefined' ? window.getSelection() : null;
    if (!sel || sel.isCollapsed || !textRef.current) return null;
    const text = sel.toString().replace(/\s+/g, ' ').trim();
    if (!text) return null;
    const a = sel.anchorNode?.parentElement?.closest('[data-s]');
    const b = sel.focusNode?.parentElement?.closest('[data-s]');
    if (!a || !b || !textRef.current.contains(a) || !textRef.current.contains(b)) return null;
    const i = Number(a.getAttribute('data-s'));
    const j = Number(b.getAttribute('data-s'));
    const list: number[] = [];
    for (let k = Math.min(i, j); k <= Math.max(i, j); k++) list.push(k);
    return { text: text.slice(0, 600), sentences: list };
  }, []);

  useEffect(() => {
    const onSel = () => setPendingSel(readSelection());
    document.addEventListener('selectionchange', onSel);
    return () => document.removeEventListener('selectionchange', onSel);
  }, [readSelection]);

  const onTextClick = (e: React.MouseEvent) => {
    const sel = readSelection();
    if (sel && sel.text.includes(' ')) {
      setPick(sel);
      return;
    }
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-w]');
    if (!el) return;
    const sAttr = el.closest('[data-s]')?.getAttribute('data-s');
    const text = el.textContent ?? '';
    if (!cleanWord(text)) return;
    setPick({ text: el.getAttribute('data-phrase') ?? text, sentences: sAttr ? [Number(sAttr)] : [] });
  };

  const renderSentence = (s: BookSentence, i: number) => {
    const parts = s.en.split(/(\s+)/);
    const wordIdx: number[] = [];
    parts.forEach((p, k) => !/^\s*$/.test(p) && wordIdx.push(k));
    const spans = phraseSpans(
      wordIdx.map((k) => parts[k]!),
      dict,
      glossKeys,
    );
    const phraseOf = new Map<number, string>();
    spans.forEach((sp) => {
      for (let w = sp.start; w <= sp.end; w++) phraseOf.set(w, sp.key);
    });
    let w = -1;
    return (
      <span key={i} data-s={i} className={`ab-s${i === cur ? ' ab-s--cur' : ''}`}>
        {parts.map((p, k) => {
          if (/^\s*$/.test(p)) return <Fragment key={k}>{p}</Fragment>;
          w++;
          const phrase = phraseOf.get(w);
          const gloss = phrase !== undefined || glossKeys.has(cleanWord(p));
          return (
            <span key={k} data-w={w} data-phrase={phrase} className={`ab-w${gloss ? ' ab-w--gloss' : ''}`}>
              {p}
            </span>
          );
        })}{' '}
      </span>
    );
  };

  const renderEs = (s: BookSentence, i: number) =>
    s.es ? (
      <span key={i} className={`ab-es-s${i === cur ? ' ab-s--cur' : ''}`} onClick={() => setCur(i)}>
        {s.es}{' '}
      </span>
    ) : null;

  if (!ch) return <p className="muted">This book has no readable text.</p>;

  let offset = 0;
  const paragraphs = ch.paragraphs.map((p) => {
    const first = offset;
    offset += p.length;
    return { p, first };
  });
  const esPageIndex = (ch.page ?? chapter) + esOffset;
  const esPageText = esPages?.[esPageIndex];
  const chapterDone = done.includes(chapter);

  const pickLookup = pick ? lookup(dict, pick.text) : null;
  const pickWords = pick && !pickLookup && pick.text.includes(' ') ? glossWords(dict, pick.text).slice(0, 12) : [];
  const pickEs = pick ? pick.sentences.map((k) => sentences[k]?.es).filter(Boolean) : [];

  return (
    <div className="ab-reader">
      <div className="ab-bar card" role="toolbar" aria-label="Audiobook controls">
        <div className="ab-bar__play">
          <button type="button" className="icon-btn" aria-label="Previous sentence" onClick={() => (playing ? void playFrom(cur - 1) : setCur(Math.max(0, cur - 1)))}>
            ⏮
          </button>
          {playing ? (
            <button type="button" className="btn btn--primary ab-bar__main" onClick={stop}>
              ⏸ Pause
            </button>
          ) : (
            <button type="button" className="btn btn--primary ab-bar__main" onClick={() => void playFrom(cur)} disabled={!voice && !canPlayAudio()}>
              ▶ {cur > 0 ? 'Continue' : 'Listen'}
            </button>
          )}
          <button
            type="button"
            className="icon-btn"
            aria-label="Next sentence"
            onClick={() => (playing ? void playFrom(cur + 1) : setCur(Math.min(sentences.length - 1, cur + 1)))}
          >
            ⏭
          </button>
          <span className="muted ab-bar__pos" aria-live="polite">
            {Math.min(cur + 1, sentences.length)} / {sentences.length}
          </span>
        </div>
        <label className="ab-bar__field">
          <span>Speed</span>
          <select className="input input--small" value={rate} onChange={(e) => setRate(Number(e.target.value))}>
            {RATES.map((r) => (
              <option key={r} value={r}>
                {r}×
              </option>
            ))}
          </select>
        </label>
        {hasSpanish && (
          <div className="ab-views" role="radiogroup" aria-label="Spanish version">
            {(
              [
                ['en', 'English'],
                ['both', 'Side by side'],
                ...(aligned ? [['lines', 'Line by line']] : []),
                ...(esPages?.length ? [['pdf', 'Spanish PDF']] : []),
              ] as [ViewMode, string][]
            ).map(([v, label]) => (
              <button key={v} type="button" role="radio" aria-checked={view === v} className={`ab-view${view === v ? ' on' : ''}`} onClick={() => setView(v)}>
                {label}
              </button>
            ))}
          </div>
        )}
        {toolbarExtra}
      </div>
      {spanishStatus && (
        <p className="muted ab-status" aria-live="polite">
          {spanishStatus}
        </p>
      )}

      {chapters.length > 1 && (
        <nav className="ab-chapters" aria-label="Chapters">
          {chapters.map((c, i) => (
            <button key={i} type="button" className={`ab-chapter${i === chapter ? ' on' : ''}`} onClick={() => goChapter(i)} aria-current={i === chapter}>
              {done.includes(i) ? '✅ ' : ''}
              {c.title}
            </button>
          ))}
        </nav>
      )}

      <p className="muted ab-tip">
        Tap a word to translate it. Select several words (drag, or long-press on a phone) to translate a phrase. <mark className="gloss-mark">Highlighted</mark> words are
        key expressions of the story.
      </p>

      <div className={`ab-text ab-text--${view}`} ref={textRef} onClick={onTextClick}>
        <h2 className="ab-chtitle">
          {ch.title.split(/(\s+)/).map((t, k) =>
            /^\s*$/.test(t) ? (
              <Fragment key={k}>{t}</Fragment>
            ) : (
              <span key={k} data-w={k} className={`ab-w${glossKeys.has(cleanWord(t)) ? ' ab-w--gloss' : ''}`}>
                {t}
              </span>
            ),
          )}
          {view !== 'en' && ch.titleEs && aligned && <small lang="es"> · {ch.titleEs}</small>}
        </h2>
        {!(esPages?.length && (view === 'pdf' || (view === 'both' && !aligned))) ? (
          paragraphs.map(({ p, first }, pi) => (
            <div key={pi} className="ab-row">
              <p className="ab-en" lang="en">
                {view === 'lines'
                  ? p.map((s, k) => (
                      <span key={k} className="ab-line">
                        {renderSentence(s, first + k)}
                        <span className="ab-line__es" lang="es">
                          {s.es}
                        </span>
                      </span>
                    ))
                  : p.map((s, k) => renderSentence(s, first + k))}
              </p>
              {view === 'both' && aligned && (
                <p className="ab-es" lang="es" onClick={(e) => e.stopPropagation()}>
                  {p.map((s, k) => renderEs(s, first + k))}
                </p>
              )}
            </div>
          ))
        ) : (
          <div className="ab-row">
            <div className="ab-en" lang="en">
              {paragraphs.map(({ p, first }, pi) => (
                <p key={pi}>{p.map((s, k) => renderSentence(s, first + k))}</p>
              ))}
            </div>
            <div className="ab-es" lang="es" onClick={(e) => e.stopPropagation()}>
              <div className="ab-es__nav">
                <button type="button" className="btn btn--ghost btn--small" onClick={() => setEsOffset((o) => o - 1)} disabled={esPageIndex <= 0}>
                  ◀
                </button>
                <span className="muted">Spanish PDF · page {esPageIndex + 1}</span>
                <button
                  type="button"
                  className="btn btn--ghost btn--small"
                  onClick={() => setEsOffset((o) => o + 1)}
                  disabled={esPageIndex >= (esPages?.length ?? 0) - 1}
                >
                  ▶
                </button>
              </div>
              <p>{esPageText ? esPageText.replace(/\s+/g, ' ').trim() : 'No text on this page of the Spanish PDF.'}</p>
            </div>
          </div>
        )}
      </div>

      <div className="ab-end">
        {chapterDone ? <span className="ab-done">✅ Chapter finished</span> : (
          <button type="button" className="btn btn--ghost" onClick={() => finishChapter(chapter)}>
            Mark chapter as read
          </button>
        )}
        {chapter < chapters.length - 1 && (
          <button type="button" className="btn btn--primary" onClick={() => goChapter(chapter + 1)}>
            Next: {chapters[chapter + 1]!.title} →
          </button>
        )}
      </div>

      {!pick && pendingSel && pendingSel.text.includes(' ') && (
        <button type="button" className="ab-selbtn btn btn--primary" onMouseDown={(e) => e.preventDefault()} onClick={() => setPick(pendingSel)}>
          🌐 Translate selection
        </button>
      )}

      {pick && (
        <aside className="ab-pop card" role="dialog" aria-label="Translation">
          <div className="ab-pop__head">
            <strong className="ab-pop__text" lang="en">
              “{pick.text.length > 140 ? `${pick.text.slice(0, 140)}…` : pick.text.replace(/^[^\p{L}\p{N}']+|[^\p{L}\p{N}']+$/gu, '')}”
            </strong>
            <button type="button" className="icon-btn" aria-label="Listen" onClick={() => void (voice ? voice.speak(pick.text, rate).catch(() => speak(pick.text)) : speak(pick.text))}>
              🔊
            </button>
            <button type="button" className="icon-btn" aria-label="Close" onClick={() => setPick(null)}>
              ✕
            </button>
          </div>
          {pickLookup ? (
            <p className="ab-pop__es" lang="es">
              🇪🇸 {pickLookup.es}
              {pickLookup.key !== cleanPhrase(pick.text) && <small className="muted"> ({pickLookup.key})</small>}
            </p>
          ) : pickWords.length ? (
            <ul className="ab-pop__words">
              {pickWords.map((g, k) => (
                <li key={k}>
                  <b lang="en">{g.word}</b> <span lang="es">{g.es ?? '—'}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">No dictionary entry for this word. Check the sentence below or Google Translate.</p>
          )}
          {pickEs.length > 0 && (
            <div className="ab-pop__sentence">
              <span className="eyebrow">In this sentence</span>
              {pickEs.map((es, k) => (
                <p key={k} lang="es">
                  {es}
                </p>
              ))}
            </div>
          )}
          <div className="row row--tight">
            {pick.sentences.length === 1 && (
              <button type="button" className="btn btn--small" onClick={() => void playFrom(pick.sentences[0]!)}>
                ▶ Play from here
              </button>
            )}
            <a className="btn btn--ghost btn--small" href={googleTranslateUrl(pick.text)} target="_blank" rel="noopener noreferrer">
              Google Translate ↗
            </a>
          </div>
        </aside>
      )}
    </div>
  );
}
