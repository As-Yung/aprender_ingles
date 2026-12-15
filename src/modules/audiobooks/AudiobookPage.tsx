import { Link, useParams } from 'react-router-dom';
import { Es } from '../../components/Es';
import { LEVELS } from '../../content';
import { bookById, bookStats } from './catalog';
import { Reader } from './Reader';
import './audiobooks.css';

/** One built-in audiobook. */
export default function AudiobookPage() {
  const { bookId } = useParams();
  const book = bookById(bookId);
  if (!book) {
    return (
      <div className="card">
        <p>Book not found.</p>
        <Link to="/audiolibros">← All audiobooks</Link>
      </div>
    );
  }
  const level = LEVELS.find((l) => l.id === book.level)!;
  const s = bookStats(book);
  return (
    <div className="ab">
      <Link to="/audiolibros" className="muted ab-back">
        ← All audiobooks
      </Link>
      <header className="ab-head">
        <span className="ab-book__cover ab-book__cover--big" aria-hidden="true" style={{ ['--lvl' as string]: level.color }}>
          {book.emoji}
        </span>
        <div>
          <p className="ab-book__meta">
            <span className="ab-level" style={{ ['--lvl' as string]: level.color }}>
              {level.name}
            </span>
            <span className="muted">
              {s.chapters} chapters · {s.words} words · ~{s.minutes} min
            </span>
          </p>
          <h1>{book.title}</h1>
          <p className="muted" lang="es">
            {book.titleEs}
          </p>
          <p>{book.blurb}</p>
          <Es block text={book.blurbEs} level={book.level} />
        </div>
      </header>
      <Reader key={book.id} bookKey={book.id} chapters={book.chapters} glossary={book.glossary} />
    </div>
  );
}
