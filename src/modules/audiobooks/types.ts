import type { LevelId } from '../../content/types';

/** One sentence of a book with its Spanish equivalent (aligned 1:1 so both columns light up together). */
export interface BookSentence {
  en: string;
  es: string;
}

export interface BookChapter {
  title: string;
  titleEs: string;
  /** Paragraphs, each a list of aligned sentences. */
  paragraphs: BookSentence[][];
  /** Uploaded PDFs: index of the PDF page this chapter comes from. */
  page?: number;
}

/** A built-in audiobook: original story written for the app, narrated with the natural voice. */
export interface Audiobook {
  id: string;
  level: LevelId;
  emoji: string;
  title: string;
  titleEs: string;
  blurb: string;
  blurbEs: string;
  chapters: BookChapter[];
  /** Words and expressions (lowercase) with a Spanish gloss for this story. */
  glossary: Record<string, string>;
}
