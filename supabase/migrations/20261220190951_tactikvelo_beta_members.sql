begin;
create table public.tactikvelo_beta_members (
 owner uuid primary key references auth.users(id) on delete cascade
);
alter table public.tactikvelo_beta_members enable row level security;
revoke all on public.tactikvelo_beta_members from public, anon, authenticated;
grant select on public.tactikvelo_beta_members to authenticated;
create policy tv_beta_read_own on public.tactikvelo_beta_members for select to authenticated using ((select auth.uid())=owner);
create policy tv_sync_beta_only on public.tactikvelo_sync_v1 as restrictive for all to authenticated
 using (exists(select 1 from public.tactikvelo_beta_members m where m.owner=(select auth.uid())))
 with check (exists(select 1 from public.tactikvelo_beta_members m where m.owner=(select auth.uid())));
commit;
