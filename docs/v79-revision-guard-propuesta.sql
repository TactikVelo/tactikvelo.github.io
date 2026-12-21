-- CANDIDATA: NO aplicada. No ejecutar automáticamente desde despliegue web.
-- Crear una migración real solo tras pruebas SQL y revisión.
begin;
set local lock_timeout = '2s';
create function public.tactikvelo_revision_guard()
returns trigger language plpgsql security invoker set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.revision is distinct from 1 then
      raise exception 'Initial revision must be 1' using errcode = '22023';
    end if;
    new.generation := pg_catalog.gen_random_uuid();
  else
    if new.owner is distinct from old.owner or new.generation is distinct from old.generation then
      raise exception 'Owner and generation are immutable' using errcode = '42501';
    end if;
    if new.revision::bigint is distinct from old.revision::bigint + 1 then
      raise exception 'Revision must advance exactly once' using errcode = '22023';
    end if;
  end if;
  new.updated_at := pg_catalog.clock_timestamp();
  return new;
end;
$$;
revoke all on function public.tactikvelo_revision_guard() from public, anon, authenticated;
create trigger tv_revision_guard before insert or update on public.tactikvelo_sync_v1
for each row execute function public.tactikvelo_revision_guard();
commit;
