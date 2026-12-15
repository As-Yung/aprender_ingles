-- =============================================================================
-- Audiobooks: books uploaded by learners as PDF.
--
--   * Any signed-in learner (AAL2 / trusted session) can READ every uploaded book.
--   * Anyone can upload PDFs into their own folder "<user id>/" of the private bucket
--     "user-books" (max 15 MB per file, PDF only, max 12 files per learner, ~800 MB in
--     total so the Supabase free plan (1 GB) never fills up).
--   * Only the uploader or the admin can DELETE a book (files + catalogue row).
--   * The catalogue row is written only through user_book_create (security definer):
--     it checks that the files really exist in the uploader's folder, sets the public
--     username and requires the "I have the right to share this book" confirmation.
-- =============================================================================

create table if not exists public.user_books (
  id               uuid primary key,
  owner_id         uuid not null references auth.users (id) on delete cascade,
  owner_name       text not null,
  title            text not null check (char_length(btrim(title)) between 1 and 120),
  author           text not null default '' check (char_length(author) <= 80),
  level            text check (level is null or level in ('a1', 'a2', 'b1', 'b2', 'c1', 'c2')),
  description      text not null default '' check (char_length(description) <= 300),
  en_path          text not null,
  es_path          text,
  bytes            bigint not null default 0,
  rights_confirmed boolean not null check (rights_confirmed),
  created_at       timestamptz not null default now()
);

create index if not exists user_books_owner_idx on public.user_books (owner_id);
create index if not exists user_books_created_idx on public.user_books (created_at desc);

alter table public.user_books enable row level security;
alter table public.user_books force row level security;
revoke all on public.user_books from anon, authenticated;
grant select on public.user_books to authenticated;
grant select, insert, update, delete on public.user_books to service_role;

drop policy if exists "user_books_read" on public.user_books;
create policy "user_books_read" on public.user_books for select to authenticated
  using ((select public.is_fully_authenticated()));

-- ---------------------------------------------------------------------------
-- Storage bucket (private: files are read with the learner's session, never public URLs)
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('user-books', 'user-books', false, 15728640, array['application/pdf'])
on conflict (id) do update
  set public = false, file_size_limit = 15728640, allowed_mime_types = array['application/pdf'];

create or replace function public.user_books_is_admin()
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce((select auth.jwt()) -> 'app_metadata' ->> 'role', '') = 'admin';
$$;

-- Upload quota: per learner and for the whole bucket.
create or replace function public.user_books_can_upload()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    (select count(*) from storage.objects o
      where o.bucket_id = 'user-books' and o.name like (select auth.uid())::text || '/%') < 12
    and (select coalesce(sum((o.metadata ->> 'size')::bigint), 0) from storage.objects o
      where o.bucket_id = 'user-books') < 800 * 1024 * 1024;
$$;

revoke all on function public.user_books_can_upload() from public, anon;
grant execute on function public.user_books_can_upload() to authenticated;

drop policy if exists "user_books_files_read" on storage.objects;
create policy "user_books_files_read" on storage.objects for select to authenticated
  using (bucket_id = 'user-books' and (select public.is_fully_authenticated()));

drop policy if exists "user_books_files_upload" on storage.objects;
create policy "user_books_files_upload" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'user-books'
    and (select public.is_fully_authenticated())
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and lower(name) like '%.pdf'
    and (select public.user_books_can_upload())
  );

drop policy if exists "user_books_files_delete" on storage.objects;
create policy "user_books_files_delete" on storage.objects for delete to authenticated
  using (
    bucket_id = 'user-books'
    and (select public.is_fully_authenticated())
    and ((storage.foldername(name))[1] = (select auth.uid())::text or (select public.user_books_is_admin()))
  );

-- ---------------------------------------------------------------------------
-- RPCs
-- ---------------------------------------------------------------------------
create or replace function public.user_book_create(
  p_id uuid,
  p_title text,
  p_author text,
  p_level text,
  p_description text,
  p_has_es boolean,
  p_rights boolean
)
returns public.user_books
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.duel_require_auth();
  v_en text := v_uid::text || '/' || p_id::text || '.pdf';
  v_es text := case when p_has_es then v_uid::text || '/' || p_id::text || '-es.pdf' end;
  v_bytes bigint;
  v_name text;
  v_row public.user_books;
begin
  if coalesce(p_rights, false) is not true then
    raise exception 'rights_not_confirmed' using errcode = '22023';
  end if;
  if (select count(*) from public.user_books b where b.owner_id = v_uid) >= 10 then
    raise exception 'too_many_books' using errcode = '22023';
  end if;
  select coalesce(sum((o.metadata ->> 'size')::bigint), 0) into v_bytes
  from storage.objects o
  where o.bucket_id = 'user-books' and o.name in (v_en, v_es);
  if not exists (select 1 from storage.objects o where o.bucket_id = 'user-books' and o.name = v_en)
     or (v_es is not null and not exists (select 1 from storage.objects o where o.bucket_id = 'user-books' and o.name = v_es)) then
    raise exception 'file_missing' using errcode = '22023';
  end if;
  select coalesce(nullif(u.raw_app_meta_data ->> 'username', ''), split_part(u.email, '@', 1)) into v_name
  from auth.users u where u.id = v_uid;

  insert into public.user_books (id, owner_id, owner_name, title, author, level, description, en_path, es_path, bytes, rights_confirmed)
  values (
    p_id, v_uid, coalesce(v_name, 'learner'), btrim(p_title), btrim(coalesce(p_author, '')),
    nullif(p_level, ''), btrim(coalesce(p_description, '')), v_en, v_es, v_bytes, true
  )
  returning * into v_row;
  return v_row;
end;
$$;

create or replace function public.user_book_delete(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.duel_require_auth();
  v_owner uuid;
begin
  select b.owner_id into v_owner from public.user_books b where b.id = p_id;
  if v_owner is null then
    return;
  end if;
  if v_owner <> v_uid and not public.user_books_is_admin() then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  delete from public.user_books b where b.id = p_id;
end;
$$;

revoke all on function public.user_book_create(uuid, text, text, text, text, boolean, boolean) from public, anon;
revoke all on function public.user_book_delete(uuid) from public, anon;
grant execute on function public.user_book_create(uuid, text, text, text, text, boolean, boolean) to authenticated;
grant execute on function public.user_book_delete(uuid) to authenticated;
