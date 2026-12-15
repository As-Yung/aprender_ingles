import type { SupabaseClient } from '@supabase/supabase-js';
import type { LevelId } from '../../content/types';

/** A book a learner uploaded as PDF (visible to every learner). */
export interface UserBook {
  id: string;
  owner_id: string;
  owner_name: string;
  title: string;
  author: string;
  level: LevelId | null;
  description: string;
  en_path: string;
  es_path: string | null;
  bytes: number;
  created_at: string;
}

export const BUCKET = 'user-books';
export const MAX_PDF_BYTES = 15 * 1024 * 1024;

const ERRORS: Record<string, string> = {
  rights_not_confirmed: 'Please confirm that you have the right to share this book.',
  too_many_books: 'You can share up to 10 books. Delete one to upload another.',
  file_missing: 'The upload did not finish. Try again.',
  not_allowed: 'Only the person who uploaded this book or the admin can delete it.',
  not_authenticated: 'Your session expired. Sign in again.',
  'row-level security': 'Upload limit reached (or your session expired). Delete an old book or try again later.',
  'Payload too large': 'The PDF is too big (max 15 MB).',
  'exceeded the maximum allowed size': 'The PDF is too big (max 15 MB).',
  mime: 'Only PDF files can be uploaded.',
};

export class BookError extends Error {}

function fail(message: string | undefined): never {
  const k = Object.keys(ERRORS).find((key) => message?.includes(key));
  throw new BookError(k ? ERRORS[k] : 'Could not reach the server. Try again.');
}

export function isPdf(file: File): boolean {
  return file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
}

/** Checks the first bytes too: "%PDF-". */
export async function looksLikePdf(file: Blob): Promise<boolean> {
  const head = new Uint8Array(await file.slice(0, 5).arrayBuffer());
  return String.fromCharCode(...head) === '%PDF-';
}

export async function listUserBooks(c: SupabaseClient): Promise<UserBook[]> {
  const { data, error } = await c.from('user_books').select('*').order('created_at', { ascending: false }).limit(200);
  if (error) fail(error.message);
  return (data ?? []) as UserBook[];
}

export async function getUserBook(c: SupabaseClient, id: string): Promise<UserBook | null> {
  const { data, error } = await c.from('user_books').select('*').eq('id', id).maybeSingle();
  if (error) fail(error.message);
  return (data as UserBook | null) ?? null;
}

export interface NewBook {
  title: string;
  author: string;
  level: LevelId | '';
  description: string;
  file: File;
  esFile: File | null;
  rights: boolean;
}

export async function uploadUserBook(c: SupabaseClient, userId: string, b: NewBook): Promise<UserBook> {
  if (!b.rights) fail('rights_not_confirmed');
  const id = crypto.randomUUID();
  const enPath = `${userId}/${id}.pdf`;
  const esPath = b.esFile ? `${userId}/${id}-es.pdf` : null;
  const opts = { contentType: 'application/pdf', upsert: false, cacheControl: '86400' };
  const uploaded: string[] = [];
  try {
    const up = await c.storage.from(BUCKET).upload(enPath, b.file, opts);
    if (up.error) fail(up.error.message);
    uploaded.push(enPath);
    if (b.esFile && esPath) {
      const up2 = await c.storage.from(BUCKET).upload(esPath, b.esFile, opts);
      if (up2.error) fail(up2.error.message);
      uploaded.push(esPath);
    }
    const { data, error } = await c.rpc('user_book_create', {
      p_id: id,
      p_title: b.title.trim().slice(0, 120),
      p_author: b.author.trim().slice(0, 80),
      p_level: b.level,
      p_description: b.description.trim().slice(0, 300),
      p_has_es: Boolean(esPath),
      p_rights: b.rights,
    });
    if (error) fail(error.message);
    return data as UserBook;
  } catch (e) {
    if (uploaded.length) await c.storage.from(BUCKET).remove(uploaded);
    throw e;
  }
}

/** Removes the files first (owner or admin), then the catalogue row. */
export async function deleteUserBook(c: SupabaseClient, book: UserBook): Promise<void> {
  const paths = [book.en_path, book.es_path].filter((x): x is string => Boolean(x));
  const rm = await c.storage.from(BUCKET).remove(paths);
  if (rm.error) fail(rm.error.message);
  const { error } = await c.rpc('user_book_delete', { p_id: book.id });
  if (error) fail(error.message);
}

export async function downloadBookFile(c: SupabaseClient, path: string): Promise<Blob> {
  const { data, error } = await c.storage.from(BUCKET).download(path);
  if (error || !data) fail(error?.message);
  return data;
}

export const canDelete = (book: Pick<UserBook, 'owner_id'>, user: { id: string; role: string } | null | undefined) =>
  Boolean(user && (user.id === book.owner_id || user.role === 'admin'));

/* ------------------------------------------------------------------ */
/* Shared machine translations of uploaded books (one row per PDF page) */
/* ------------------------------------------------------------------ */

export interface PageTranslation {
  hash: string;
  sentences: string[];
}

/** Short hash of the English sentences of a page (to know if a saved translation still matches). */
export async function sentencesHash(sentences: string[]): Promise<string> {
  const data = new TextEncoder().encode(sentences.join('\n'));
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', data));
  return [...h.slice(0, 12)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function loadTranslations(c: SupabaseClient, bookId: string): Promise<Map<number, PageTranslation>> {
  const { data, error } = await c.from('user_book_translations').select('page, en_hash, sentences').eq('book_id', bookId).limit(1000);
  const out = new Map<number, PageTranslation>();
  if (error) return out; // translations are optional: the reader just translates again
  for (const r of (data ?? []) as { page: number; en_hash: string; sentences: string[] }[]) out.set(r.page, { hash: r.en_hash, sentences: r.sentences });
  return out;
}

export async function saveTranslation(c: SupabaseClient, bookId: string, page: number, hash: string, sentences: string[]): Promise<void> {
  await c.rpc('user_book_save_translation', { p_book: bookId, p_page: page, p_hash: hash, p_sentences: sentences.map((s) => s.slice(0, 2000)) });
}
