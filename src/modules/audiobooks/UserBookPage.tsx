import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { LEVELS } from '../../content';
import { useAuth } from '../../core/auth/AuthContext';
import { useOnlineClient } from '../arcade/api';
import { BookError, canDelete, deleteUserBook, downloadBookFile, getUserBook, type UserBook } from './api';
import { pagesToChapters, extractPdfPages } from './pdf';
import { Reader } from './Reader';
import type { BookChapter } from './types';
import './audiobooks.css';

interface Loaded {
  chapters: BookChapter[];
  esPages?: string[];
  url: string;
}

/** A PDF book shared by a learner: text read from the PDF in the browser, then the same reader. */
export default function UserBookPage() {
  const { id } = useParams();
  const client = useOnlineClient();
  const { session } = useAuth();
  const navigate = useNavigate();
  const [book, setBook] = useState<UserBook | null | undefined>(undefined);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [status, setStatus] = useState('Loading the book…');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!client || !id) return;
    let alive = true;
    let url = '';
    (async () => {
      try {
        const b = await getUserBook(client, id);
        if (!alive) return;
        setBook(b);
        if (!b) return;
        setStatus('Downloading the PDF…');
        const blob = await downloadBookFile(client, b.en_path);
        url = URL.createObjectURL(blob);
        setStatus('Reading the text…');
        const pages = await extractPdfPages(await blob.arrayBuffer());
        let esPages: string[] | undefined;
        if (b.es_path) {
          try {
            esPages = await extractPdfPages(await (await downloadBookFile(client, b.es_path)).arrayBuffer());
          } catch {
            esPages = undefined;
          }
        }
        if (!alive) return;
        const chapters = pagesToChapters(pages);
        if (!chapters.length) setError('This PDF has no selectable text (it may be scanned images), so it can’t be read aloud.');
        setLoaded({ chapters, esPages, url });
      } catch (e) {
        if (alive) setError(e instanceof BookError ? e.message : 'Could not open this PDF.');
      }
    })();
    return () => {
      alive = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [client, id]);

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
              {loaded && (
                <a className="btn btn--ghost btn--small" href={loaded.url} download={`${book.title.replace(/[^\w\- ]+/g, '').slice(0, 60) || 'book'}.pdf`}>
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
      ) : !loaded ? (
        <p className="muted" aria-live="polite">
          {status}
        </p>
      ) : (
        <>
          <p className="muted">
            The browser voice reads this book. Tapped words are translated with the app dictionary; for whole phrases use Google Translate in the pop-up.
          </p>
          <Reader key={id} bookKey={`pdf:${id}`} chapters={loaded.chapters} esPages={loaded.esPages} />
        </>
      )}
    </div>
  );
}
