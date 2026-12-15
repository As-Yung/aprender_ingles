import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { LEVELS } from '../../content';
import { useAuth } from '../../core/auth/AuthContext';
import { readJson, writeJson } from '../../core/security/storage';
import { useOnlineClient } from '../arcade/api';
import { aiPrefetch, aiSpeak, aiStop, aiSupported, onModelProgress, translateToSpanish } from './ai/client';
import {
  BookError,
  canDelete,
  deleteUserBook,
  downloadBookFile,
  getUserBook,
  loadTranslations,
  saveTranslation,
  sentencesHash,
  type PageTranslation,
  type UserBook,
} from './api';
import { extractPdfPages, pagesToChapters } from './pdf';
import { Reader, type ReaderVoice } from './Reader';
import type { BookChapter } from './types';
import './audiobooks.css';

type VoiceMode = 'ai' | 'device';
const VOICE_KEY = 'ai.books.voiceMode';

const aiVoice: ReaderVoice = { speak: aiSpeak, stop: () => aiStop(), prefetch: aiPrefetch };

/** Copy of `chapters` with the Spanish sentences of one chapter set. */
function withSpanish(chapters: BookChapter[], index: number, es: (string | undefined)[]): BookChapter[] {
  return chapters.map((c, i) => {
    if (i !== index) return c;
    let k = 0;
    return { ...c, paragraphs: c.paragraphs.map((p) => p.map((s) => ({ ...s, es: es[k++] ?? s.es }))) };
  });
}

const enOf = (c: BookChapter) => c.paragraphs.flat().map((s) => s.en);

/** A PDF book shared by a learner: text read from the PDF in the browser, translated and read aloud with AI. */
export default function UserBookPage() {
  const { id } = useParams();
  const client = useOnlineClient();
  const { session } = useAuth();
  const navigate = useNavigate();
  const [book, setBook] = useState<UserBook | null | undefined>(undefined);
  const [chapters, setChapters] = useState<BookChapter[] | null>(null);
  const [esPages, setEsPages] = useState<string[] | undefined>();
  const [url, setUrl] = useState('');
  const [status, setStatus] = useState('Loading the book…');
  const [error, setError] = useState('');
  const [trStatus, setTrStatus] = useState('');
  const [modelStatus, setModelStatus] = useState('');
  const [voiceMode, setVoiceModeState] = useState<VoiceMode>(() =>
    aiSupported() && readJson<VoiceMode>('local', VOICE_KEY, 'ai') !== 'device' ? 'ai' : 'device',
  );
  const chaptersRef = useRef<BookChapter[] | null>(null);
  const saved = useRef(new Map<number, PageTranslation>());
  const busy = useRef(new Set<number>());
  chaptersRef.current = chapters;

  const setVoiceMode = (m: VoiceMode) => {
    writeJson('local', VOICE_KEY, m);
    setVoiceModeState(m);
  };

  useEffect(
    () =>
      onModelProgress((model, p) => {
        const what = model === 'voice' ? 'natural voice (~90 MB)' : 'translator (~80 MB)';
        setModelStatus(p < 1 ? `Downloading the ${what}, only the first time: ${Math.round(p * 100)}%` : '');
      }),
    [],
  );

  // Load the book, its PDF text and the translations other learners already made.
  useEffect(() => {
    if (!client || !id) return;
    let alive = true;
    let objectUrl = '';
    (async () => {
      try {
        const b = await getUserBook(client, id);
        if (!alive) return;
        setBook(b);
        if (!b) return;
        setStatus('Downloading the PDF…');
        const blob = await downloadBookFile(client, b.en_path);
        objectUrl = URL.createObjectURL(blob);
        setStatus('Reading the text…');
        const [pages, translations] = await Promise.all([extractPdfPages(await blob.arrayBuffer()), loadTranslations(client, b.id)]);
        if (b.es_path) {
          try {
            const es = await extractPdfPages(await (await downloadBookFile(client, b.es_path)).arrayBuffer());
            if (alive) setEsPages(es);
          } catch {
            /* the Spanish PDF is optional */
          }
        }
        if (!alive) return;
        let chs = pagesToChapters(pages);
        if (!chs.length) setError('This PDF has no selectable text (it may be scanned images), so it can’t be read aloud.');
        // Apply saved translations that still match the English text.
        saved.current = translations;
        for (let i = 0; i < chs.length; i++) {
          const t = translations.get(chs[i]!.page ?? i);
          const en = enOf(chs[i]!);
          if (t && t.sentences.length === en.length && t.hash === (await sentencesHash(en))) chs = withSpanish(chs, i, t.sentences);
        }
        setUrl(objectUrl);
        setChapters(chs);
      } catch (e) {
        if (alive) setError(e instanceof BookError ? e.message : 'Could not open this PDF.');
      }
    })();
    return () => {
      alive = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [client, id]);

  /** Translates one chapter (PDF page) if it has no Spanish yet, then saves it for everyone. */
  const translateChapter = useCallback(
    async (index: number): Promise<void> => {
      const ch = chaptersRef.current?.[index];
      if (!ch || !client || !book || busy.current.has(index)) return;
      const en = enOf(ch);
      if (ch.paragraphs.flat().every((s) => s.es)) return;
      busy.current.add(index);
      const label = `page ${(ch.page ?? index) + 1}`;
      try {
        setTrStatus(`🇪🇸 Translating ${label}…`);
        const es = await translateToSpanish(en, (k, text) => {
          setChapters((prev) => (prev ? withSpanish(prev, index, Object.assign(new Array<string | undefined>(en.length), { [k]: text })) : prev));
          setTrStatus(`🇪🇸 Translating ${label}… ${k + 1} / ${en.length}`);
        });
        setTrStatus('');
        const hash = await sentencesHash(en);
        saved.current.set(ch.page ?? index, { hash, sentences: es });
        void saveTranslation(client, book.id, ch.page ?? index, hash, es).catch(() => undefined);
      } catch {
        setTrStatus('Automatic translation is not available in this browser. Tap a sentence and use Google Translate.');
      } finally {
        busy.current.delete(index);
      }
    },
    [client, book],
  );

  /** When a chapter opens: translate it, then the next one in the background. */
  const onChapterChange = useCallback(
    (index: number) => {
      void translateChapter(index).then(() => translateChapter(index + 1));
    },
    [translateChapter],
  );

  const voice = useMemo(() => (voiceMode === 'ai' ? aiVoice : undefined), [voiceMode]);

  if (!client) return <p className="card">Shared books need the online server.</p>;
  if (book === null) {
    return (
      <div className="card">
        <p>This book doesn’t exist anymore.</p>
        <Link to="/audiolibros?tab=shared">← Shared books</Link>
      </div>
    );
  }
  const level = LEVELS.find((l) => l.id === book?.level);
  const user = session?.user ?? null;

  const remove = async () => {
    if (!book || !window.confirm(`Delete “${book.title}” for everyone?`)) return;
    try {
      await deleteUserBook(client, book);
      navigate('/audiolibros?tab=shared');
    } catch (e) {
      setError(e instanceof BookError ? e.message : 'Could not delete the book.');
    }
  };

  const voicePicker = aiSupported() ? (
    <label className="ab-bar__field">
      <span>Voice</span>
      <select className="input input--small" value={voiceMode} onChange={(e) => setVoiceMode(e.target.value as VoiceMode)}>
        <option value="ai">Natural (AI)</option>
        <option value="device">This device</option>
      </select>
    </label>
  ) : null;

  return (
    <div className="ab">
      <Link to="/audiolibros?tab=shared" className="muted ab-back">
        ← Shared books
      </Link>
      {book && (
        <header className="ab-head">
          <span className="ab-book__cover ab-book__cover--big" aria-hidden="true" style={{ ['--lvl' as string]: level?.color ?? '#64748b' }}>
            📄
          </span>
          <div>
            <p className="ab-book__meta">
              {level && (
                <span className="ab-level" style={{ ['--lvl' as string]: level.color }}>
                  {level.name}
                </span>
              )}
              <span className="muted">Shared by {book.owner_name}</span>
            </p>
            <h1>{book.title}</h1>
            {book.author && <p className="muted">by {book.author}</p>}
            {book.description && <p>{book.description}</p>}
            <div className="row row--tight">
              {url && (
                <a className="btn btn--ghost btn--small" href={url} download={`${book.title.replace(/[^\w\- ]+/g, '').slice(0, 60) || 'book'}.pdf`}>
                  ⬇️ Download PDF
                </a>
              )}
              {canDelete(book, user) && (
                <button type="button" className="btn btn--ghost btn--small" onClick={() => void remove()}>
                  🗑️ Delete
                </button>
              )}
            </div>
          </div>
        </header>
      )}
      {error ? (
        <p className="feedback feedback--bad" role="alert">
          {error}
        </p>
      ) : !chapters ? (
        <p className="muted" aria-live="polite">
          {status}
        </p>
      ) : (
        <>
          <p className="muted">
            The Spanish version is translated automatically, page by page, and saved for everyone. The natural voice runs on your device: the first time it
            downloads once and then starts faster.
          </p>
          <Reader
            key={id}
            bookKey={`pdf:${id}`}
            chapters={chapters}
            esPages={esPages}
            autoSpanish
            spanishStatus={[modelStatus, trStatus].filter(Boolean).join(' · ')}
            voice={voice}
            toolbarExtra={voicePicker}
            onChapterChange={onChapterChange}
          />
        </>
      )}
    </div>
  );
}
