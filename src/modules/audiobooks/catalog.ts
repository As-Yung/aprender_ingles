import type { LevelId } from '../../content/types';
import a1 from './books/a1';
import a2 from './books/a2';
import b1 from './books/b1';
import b2 from './books/b2';
import c1 from './books/c1';
import c2 from './books/c2';
import type { Audiobook, BookSentence } from './types';

/** Built-in audiobooks, from easiest to hardest. */
export const BOOKS: Audiobook[] = [a1, a2, b1, b2, c1, c2];

export const bookById = (id: string | undefined): Audiobook | undefined => BOOKS.find((b) => b.id === id);

export const chapterSentences = (book: Audiobook, chapter: number): BookSentence[] => book.chapters[chapter]?.paragraphs.flat() ?? [];

export const allSentences = (book: Audiobook): BookSentence[] => book.chapters.flatMap((c) => c.paragraphs.flat());

const words = (t: string) => t.split(/\s+/).filter(Boolean).length;

/** Word count and listening time (~130 words per minute for a calm narration). */
export function bookStats(book: Audiobook): { words: number; minutes: number; chapters: number } {
  const n = allSentences(book).reduce((s, x) => s + words(x.en), 0);
  return { words: n, minutes: Math.max(1, Math.round(n / 130)), chapters: book.chapters.length };
}

export const booksForLevel = (level: LevelId) => BOOKS.filter((b) => b.level === level);

/** Every English sentence of the built-in books (for the natural-voice audio generator). */
export const audiobookSpeech = (): string[] => BOOKS.flatMap((b) => allSentences(b).map((s) => s.en));
