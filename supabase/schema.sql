-- HomeVision: saved designs
-- Run this in your Supabase project's SQL editor (Project -> SQL Editor -> New query).
-- Safe to re-run in full even if you ran an earlier version of this file — every
-- statement is idempotent (create-if-not-exists, or drop-then-create for policies/triggers).

create table if not exists public.designs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null default 'Untitled design',
  rooms jsonb not null,
  -- shareable-link support: a public design can be opened by anyone (including
  -- signed-out visitors) who has its id, but never written to by anyone but its owner
  is_public boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.designs add column if not exists is_public boolean not null default false;

-- link controls for a shared design: when its link stops working (null = it does not), and how many times it has been
-- opened and when last. Only counted; nobody's identity is recorded.
alter table public.designs add column if not exists share_expires_at timestamptz;
alter table public.designs add column if not exists share_open_count integer not null default 0;
alter table public.designs add column if not exists share_last_opened_at timestamptz;

create index if not exists designs_user_id_idx on public.designs (user_id);

alter table public.designs enable row level security;

-- each user can always see/change their own designs
drop policy if exists "Users can view their own designs" on public.designs;
create policy "Users can view their own designs"
  on public.designs for select
  using (auth.uid() = user_id);

-- A shared link has to work for signed-out visitors, but they must not be able to LIST everyone's
-- public designs (the old "is_public = true" select policy allowed exactly that). Instead, a
-- public design is handed out one at a time, by id, through get_public_design below. Public
-- designs can only be fetched by someone who already has the link's id.
drop policy if exists "Anyone can view public designs" on public.designs;

-- Hands out one public design by id, as long as its link has not expired, and counts the opening. (It counts, so it is
-- no longer `stable`; the count is written by this function alone, with the owner's own update rights untouched.)
create or replace function public.get_public_design(design_id uuid)
returns table (id uuid, name text, rooms jsonb)
language plpgsql
volatile
security definer
set search_path = public
as $$
begin
  update public.designs d
     set share_open_count = d.share_open_count + 1, share_last_opened_at = now()
   where d.id = design_id and d.is_public = true and (d.share_expires_at is null or d.share_expires_at > now());
  return query
    select d.id, d.name, d.rooms
    from public.designs d
    where d.id = design_id and d.is_public = true and (d.share_expires_at is null or d.share_expires_at > now());
end;
$$;

revoke all on function public.get_public_design(uuid) from public;
grant execute on function public.get_public_design(uuid) to anon, authenticated;

drop policy if exists "Users can insert their own designs" on public.designs;
create policy "Users can insert their own designs"
  on public.designs for insert
  with check (auth.uid() = user_id);

-- `using` says which rows may be changed; `with check` says what they may become. Without it a user could
-- change a row's user_id and hand their design to somebody else's account.
drop policy if exists "Users can update their own designs" on public.designs;
create policy "Users can update their own designs"
  on public.designs for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Size limits, so one account can't store enormous rows: a name of up to 200 characters (the app allows 80) and a
-- design of up to 10 MB of JSON (pictures are shrunk before they are stored, so real designs are far smaller).
-- `not valid` applies them to new and changed rows only, so re-running this never fails on designs saved before.
alter table public.designs drop constraint if exists designs_name_length;
alter table public.designs add constraint designs_name_length
  check (char_length(name) between 1 and 200) not valid;

alter table public.designs drop constraint if exists designs_rooms_size;
alter table public.designs add constraint designs_rooms_size
  check (octet_length(rooms::text) <= 10000000) not valid;

drop policy if exists "Users can delete their own designs" on public.designs;
create policy "Users can delete their own designs"
  on public.designs for delete
  using (auth.uid() = user_id);

-- keep updated_at current on every edit, so "My designs" can sort by it
create or replace function public.set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

-- (not for the open count going up: someone looking at a design is not an edit, so it must not move it to the top of
-- "My designs" or change its "last saved" time)
drop trigger if exists designs_set_updated_at on public.designs;
create trigger designs_set_updated_at
  before update on public.designs
  for each row
  when (old.share_open_count is not distinct from new.share_open_count)
  execute function public.set_updated_at();

-- account deletion: the anon/authenticated client role has no privileges on auth.users (nor
-- should it — that would let anyone delete anyone), so a signed-in user can't remove their own
-- account with a plain delete the way they can a design row. This function runs as `security
-- definer` (elevated privileges) specifically to allow that, but is hard-scoped to auth.uid() —
-- the caller's own id, taken from their JWT, with no parameter to target anyone else — so the
-- elevated privileges can never be used to delete a different account. Deleting the auth.users
-- row cascades to public.designs via its "on delete cascade" foreign key above, so this also
-- wipes everything that user saved.
create or replace function public.delete_own_account()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from auth.users where id = auth.uid();
end;
$$;

revoke all on function public.delete_own_account() from public;
grant execute on function public.delete_own_account() to authenticated;
