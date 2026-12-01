-- Draft: apply ONLY in a new, dedicated CRUDO project after local RLS tests.
begin;
create table public.crudo_saves (
  owner_id uuid not null references auth.users(id) on delete cascade,
  id text not null check (length(id) between 1 and 128),
  schema_version integer not null check (schema_version = 1),
  snapshot jsonb not null check (jsonb_typeof(snapshot) = 'object' and octet_length(snapshot::text) <= 5242880),
  updated_at timestamptz not null default now(),
  primary key (owner_id, id)
);
alter table public.crudo_saves enable row level security;
revoke all on public.crudo_saves from anon, authenticated;
grant select,insert,update,delete on public.crudo_saves to authenticated;
create policy crudo_save_read on public.crudo_saves for select to authenticated using ((select auth.uid()) = owner_id);
create policy crudo_save_insert on public.crudo_saves for insert to authenticated with check ((select auth.uid()) = owner_id);
create policy crudo_save_update on public.crudo_saves for update to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
create policy crudo_save_delete on public.crudo_saves for delete to authenticated using ((select auth.uid()) = owner_id);
commit;
