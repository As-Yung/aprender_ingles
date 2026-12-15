import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Es } from '../../components/Es';
import { LEVELS } from '../../content';
import type { LevelId } from '../../content/types';
import { useAuth } from '../../core/auth/AuthContext';
import { useOnlineClient } from '../arcade/api';
import { BookError, MAX_PDF_BYTES, canDelete, deleteUserBook, isPdf, listUserBooks, looksLikePdf, uploadUserBook, type UserBook } from './api';
import { BOOKS, bookStats } from './catalog';
import { getBookProgress } from './progress';
import './audiobooks.css';

type Tab = 'library' | 'shared';

/** 🎧 Audiobooks: bilingual stories narrated sentence by sentence, plus PDF books shared by learners. */
export default function AudiobooksPage() {
  const [params, setParams] = useSearchParams();
  const tab: Tab = params.get('tab') === 'shared' ? 'shared' : 'library';
  const setTab = (t: Tab) => setParams(t === 'library' ? {} : { tab: t }, { replace: true });

  return (
    <div className="ab">
      <section className="hero ab-hero">
        <p className="eyebrow">Listening &amp; reading</p>
        <h1>🎧 Audiobooks</h1>
        <p className="hero__lead">
          Listen to short stories in English while you read them next to the Spanish version. Tap any word to translate it, or select a whole phrase. You can
          also share your own books as PDF with everyone.
        </p>
        <Es
          block
          text="Escucha historias cortas en inglés mientras las lees junto a la versión en español. Toca cualquier palabra para traducirla o selecciona una frase completa. También puedes compartir tus propios libros en PDF con todos."
        />
      </section>
      <div className="tabs" role="tablist">
        <button type="button" role="tab" aria-selected={tab === 'library'} className={`tab${tab === 'library' ? ' is-active' : ''}`} onClick={() => setTab('library')}>
          📚 Library
        </button>
        <button type="button" role="tab" aria-selected={tab === 'shared'} className={`tab${tab === 'shared' ? ' is-active' : ''}`} onClick={() => setTab('shared')}>
          📤 Shared by learners
        </button>
      </div>
      {tab === 'library' ? <Library /> : <Shared />}
    </div>
  );
}

function Library() {
  return (
    <div className="ab-grid">
      {BOOKS.map((b) => {
        const s = bookStats(b);
        const p = getBookProgress(b.id);
        const level = LEVELS.find((l) => l.id === b.level)!;
        const pct = Math.round((p.done.length / s.chapters) * 100);
        return (
          <Link key={b.id} to={`/audiolibros/${b.id}`} className="ab-book card">
            <span className="ab-book__cover" aria-hidden="true" style={{ ['--lvl' as string]: level.color }}>
              {b.emoji}
            </span>
            <span className="ab-book__body">
              <span className="ab-book__meta">
                <span className="ab-level" style={{ ['--lvl' as string]: level.color }}>
                  {level.name}
                </span>
                <span className="muted">
                  {s.chapters} chapters · ~{s.minutes} min
                </span>
              </span>
              <strong className="ab-book__title">{b.title}</strong>
              <span className="muted ab-book__es" lang="es">
                {b.titleEs}
              </span>
              <span className="ab-book__blurb">{b.blurb}</span>
              <span className="ab-progress" aria-label={`${pct}% finished`}>
                <span style={{ width: `${pct}%` }} />
              </span>
            </span>
          </Link>
        );
      })}
    </div>
  );
}

function Shared() {
  const client = useOnlineClient();
  const { session } = useAuth();
  const user = session?.user ?? null;
  const [books, setBooks] = useState<UserBook[] | null>(null);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);

  const reload = useCallback(async () => {
    if (!client) return;
    try {
      setBooks(await listUserBooks(client));
      setError('');
    } catch (e) {
      setError(e instanceof BookError ? e.message : 'Could not load the shared books.');
      setBooks([]);
    }
  }, [client]);

  useEffect(() => {
    void reload();
  }, [reload]);

  if (!client) {
    return (
      <div className="card">
        <p>Shared books need the online server. They are not available in local development mode.</p>
      </div>
    );
  }

  const remove = async (b: UserBook) => {
    if (!window.confirm(`Delete “${b.title}” for everyone?`)) return;
    try {
      await deleteUserBook(client, b);
      await reload();
    } catch (e) {
      setError(e instanceof BookError ? e.message : 'Could not delete the book.');
    }
  };

  return (
    <>
      <div className="row ab-shared-head">
        <p className="muted">Books that learners uploaded as PDF. Everyone can read and listen to them; only the uploader or the admin can delete them.</p>
        <button type="button" className="btn btn--primary" onClick={() => setShowForm((v) => !v)} aria-expanded={showForm}>
          {showForm ? 'Close' : '⬆️ Upload a PDF book'}
        </button>
      </div>
      {showForm && user && (
        <UploadForm
          userId={user.id}
          onDone={() => {
            setShowForm(false);
            void reload();
          }}
        />
      )}
      {error && (
        <p className="feedback feedback--bad" role="alert">
          {error}
        </p>
      )}
      {books === null ? (
        <p className="muted">Loading…</p>
      ) : books.length === 0 ? (
        <div className="card">
          <p>No shared books yet. Be the first to upload one!</p>
        </div>
      ) : (
        <div className="ab-grid">
          {books.map((b) => {
            const level = LEVELS.find((l) => l.id === b.level);
            return (
              <div key={b.id} className="ab-book card ab-book--pdf">
                <Link to={`/audiolibros/pdf/${b.id}`} className="ab-book__link">
                  <span className="ab-book__cover" aria-hidden="true" style={{ ['--lvl' as string]: level?.color ?? '#64748b' }}>
                    📄
                  </span>
                  <span className="ab-book__body">
                    <span className="ab-book__meta">
                      {level && (
                        <span className="ab-level" style={{ ['--lvl' as string]: level.color }}>
                          {level.name}
                        </span>
                      )}
                      {b.es_path && <span className="ab-tag">🇪🇸 Spanish version</span>}
                      <span className="muted">{(b.bytes / 1024 / 1024).toFixed(1)} MB</span>
                    </span>
                    <strong className="ab-book__title">{b.title}</strong>
                    {b.author && <span className="muted">by {b.author}</span>}
                    {b.description && <span className="ab-book__blurb">{b.description}</span>}
                    <span className="muted ab-book__by">Shared by {b.owner_name}</span>
                  </span>
                </Link>
                {canDelete(b, user) && (
                  <button type="button" className="btn btn--ghost btn--small ab-book__del" onClick={() => void remove(b)}>
                    🗑️ Delete
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}

function UploadForm({ userId, onDone }: { userId: string; onDone: () => void }) {
  const client = useOnlineClient();
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [level, setLevel] = useState<LevelId | ''>('');
  const [description, setDescription] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [esFile, setEsFile] = useState<File | null>(null);
  const [rights, setRights] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const checkFile = async (f: File | null, label: string): Promise<string> => {
    if (!f) return '';
    if (!isPdf(f) || !(await looksLikePdf(f))) return `${label}: only PDF files are allowed.`;
    if (f.size > MAX_PDF_BYTES) return `${label}: the file is too big (max 15 MB).`;
    return '';
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!client || busy) return;
    if (!title.trim()) return setError('Write a title.');
    if (!file) return setError('Choose the English PDF.');
    if (!rights) return setError('Please confirm that you have the right to share this book.');
    const bad = (await checkFile(file, 'English PDF')) || (await checkFile(esFile, 'Spanish PDF'));
    if (bad) return setError(bad);
    setBusy(true);
    setError('');
    try {
      await uploadUserBook(client, userId, { title, author, level, description, file, esFile, rights });
      onDone();
    } catch (err) {
      setError(err instanceof BookError ? err.message : 'Could not upload the book. Try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="card ab-form" onSubmit={(e) => void submit(e)}>
      <h3>⬆️ Share a book</h3>
      <label className="field">
        <span>Title *</span>
        <input className="input" value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} required />
      </label>
      <div className="ab-form__row">
        <label className="field">
          <span>Author</span>
          <input className="input" value={author} maxLength={80} onChange={(e) => setAuthor(e.target.value)} />
        </label>
        <label className="field">
          <span>Level</span>
          <select className="input" value={level} onChange={(e) => setLevel(e.target.value as LevelId | '')}>
            <option value="">Not sure</option>
            {LEVELS.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name} · {l.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="field">
        <span>Short description</span>
        <textarea className="input" value={description} maxLength={300} rows={2} onChange={(e) => setDescription(e.target.value)} />
      </label>
      <label className="field">
        <span>English PDF * (max 15 MB)</span>
        <input className="input" type="file" accept="application/pdf,.pdf" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
      </label>
      <label className="field">
        <span>Spanish version PDF (optional)</span>
        <input className="input" type="file" accept="application/pdf,.pdf" onChange={(e) => setEsFile(e.target.files?.[0] ?? null)} />
      </label>
      <label className="ab-form__check">
        <input type="checkbox" checked={rights} onChange={(e) => setRights(e.target.checked)} />
        <span>
          I have the right to share this book with every learner of the app (for example, it is in the public domain, has a free licence or I wrote
          it).
          <Es
            block
            text="Tengo derecho a compartir este libro con todos los usuarios de la app (por ejemplo, es de dominio público, tiene una licencia libre o lo escribí yo)."
          />
        </span>
      </label>
      <p className="muted">
        Tip: books in the public domain are a great choice, for example from Project Gutenberg. The text must be selectable (scanned images can’t be read
        aloud).
      </p>
      {error && (
        <p className="feedback feedback--bad" role="alert">
          {error}
        </p>
      )}
      <button type="submit" className="btn btn--primary" disabled={busy}>
        {busy ? 'Uploading…' : 'Upload and share'}
      </button>
    </form>
  );
}
