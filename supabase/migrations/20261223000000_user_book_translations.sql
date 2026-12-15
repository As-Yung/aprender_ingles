-- =============================================================================
-- Audiobooks: shared Spanish translations of uploaded PDF books.
--
-- The first learner who opens a page of an uploaded book translates it in their browser
-- (on-device model); the result is saved here so everyone else gets it instantly.
--   * One row per (book, PDF page). `en_hash` identifies the English sentences the
--     translation was made for; a different hash (e.g. the sentence splitter changed)
--     replaces the old row.
--   * Readable by every signed-in learner; written only through user_book_save_translation.
--   * Rows disappear with their book (on delete cascade).
-- =============================================================================

create table if not exists public.user_book_translations (
  book_id    uuid not null references public.user_books (id) on delete cascade,
  page       integer not null check (page between 0 and 999),
  en_hash    text not null check (en_hash ~ '^[0-9a-f]{16,64}$'),
  sentences  text[] not null check (cardinality(sentences) between 1 and 400),
  created_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (book_id, page),
  constraint user_book_translations_size check (pg_column_size(sentences) < 200000)
);

alter table public.user_book_translations enable row level security;
alter table public.user_book_translations force row level security;
revoke all on public.user_book_translations from anon, authenticated;
grant select on public.user_book_translations to authenticated;
grant select, insert, update, delete on public.user_book_translations to service_role;

drop policy if exists "user_book_translations_read" on public.user_book_translations;
create policy "user_book_translations_read" on public.user_book_translations for select to authenticated
  using ((select public.is_fully_authenticated()));

create or replace function public.user_book_save_translation(
  p_book uuid,
  p_page integer,
  p_hash text,
  p_sentences text[]
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.duel_require_auth();
begin
  if not exists (select 1 from public.user_books b where b.id = p_book) then
    raise exception 'book_missing' using errcode = '22023';
  end if;
  if exists (select 1 from unnest(p_sentences) s where char_length(s) > 2000) then
    raise exception 'sentence_too_long' using errcode = '22023';
  end if;
  insert into public.user_book_translations as t (book_id, page, en_hash, sentences, created_by)
  values (p_book, p_page, lower(p_hash), p_sentences, v_uid)
  on conflict (book_id, page) do update
    set en_hash = excluded.en_hash, sentences = excluded.sentences, created_by = excluded.created_by, updated_at = now()
    where t.en_hash <> excluded.en_hash;
end;
$$;

revoke all on function public.user_book_save_translation(uuid, integer, text, text[]) from public, anon;
grant execute on function public.user_book_save_translation(uuid, integer, text, text[]) to authenticated;
