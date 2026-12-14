/**
 * Bio rules (same as public.profile_clean_bio in
 * supabase/migrations/20261221000000_public_profiles.sql). The server is the one that
 * enforces them; this copy only gives instant feedback while typing.
 */
export const BIO_MAX = 160;

// PROFILE_BLOCKED_WORDS (keep in sync with the migration; a test checks it)
export const BLOCKED_WORDS = [
  'fuck', 'fucking', 'fucker', 'motherfucker', 'shit', 'bitch', 'cunt', 'dick', 'pussy', 'asshole',
  'bastard', 'slut', 'whore', 'nigger', 'nigga', 'faggot', 'retard', 'porn', 'nazi',
  'puta', 'puto', 'mierda', 'pendejo', 'pendeja', 'marica', 'maricon', 'cabron', 'verga',
  'chinga', 'chingada', 'gonorrea', 'malparido', 'malparida', 'hijueputa', 'culo', 'zorra', 'perra',
];

export type BioProblem = 'bio_long' | 'bio_link' | 'bio_contact' | 'bio_words';

export const BIO_PROBLEM_TEXT: Record<BioProblem, { en: string; es: string }> = {
  bio_long: { en: `Keep it under ${BIO_MAX} characters.`, es: `Máximo ${BIO_MAX} caracteres.` },
  bio_link: { en: 'No links, please.', es: 'Sin enlaces, por favor.' },
  bio_contact: { en: 'Don’t share emails or phone numbers here. Stay safe!', es: 'No compartas correos ni teléfonos aquí.' },
  bio_words: { en: 'Please keep it friendly: that word isn’t allowed.', es: 'Mantén un tono amable: esa palabra no está permitida.' },
};

// Control, zero-width and bidi characters (they can hide or flip text).
// eslint-disable-next-line no-control-regex
const INVISIBLE = /[\u0000-\u001f\u007f-\u009f​-‏‪-‮⁠-⁩﻿]/g;

export function cleanBio(raw: string): string {
  return raw.replace(INVISIBLE, ' ').replace(/\s+/g, ' ').trim();
}

const LEET: Record<string, string> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '@': 'a', $: 's', '!': 'i', á: 'a', é: 'e', í: 'i', ó: 'o', ú: 'u', ü: 'u' };

/** First problem found in a bio (null = OK). */
export function bioProblem(raw: string): BioProblem | null {
  const v = cleanBio(raw);
  if ([...v].length > BIO_MAX) return 'bio_long';
  if (/(https?:\/\/|www\.|[a-z0-9-]+\.(com|net|org|io|co|me|ly|gg|xyz|app|link|info|tv)\b)/i.test(v)) return 'bio_link';
  if (/[a-z0-9._%+-]+@[a-z0-9.-]+/i.test(v) || /(\d[\s().-]*){9,}/.test(v)) return 'bio_contact';
  const plain = [...v.toLowerCase()].map((c) => LEET[c] ?? c).join('');
  if (BLOCKED_WORDS.some((w) => new RegExp(`(^|[^a-z])${w}($|[^a-z])`).test(plain))) return 'bio_words';
  return null;
}
