begin;
create temp table tv_guard_fixture(owner uuid primary key,generation uuid not null default gen_random_uuid(),revision integer not null check(revision>=1),snapshot jsonb not null,updated_at timestamptz not null default now()) on commit drop;
create function pg_temp.tactikvelo_revision_guard()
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
create trigger tv_revision_guard before insert or update on tv_guard_fixture for each row execute function pg_temp.tactikvelo_revision_guard();
do $$
declare a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); supplied uuid := gen_random_uuid(); g uuid; g2 uuid; n int;
begin
  insert into tv_guard_fixture(owner,generation,revision,snapshot) values(a,supplied,1,'{}') returning generation into g;
  if g=supplied then raise exception 'Caller-supplied generation accepted'; end if;
  begin update tv_guard_fixture set snapshot='{"changed":true}' where owner=a; raise exception 'Same revision accepted'; exception when sqlstate '22023' then null; end;
  begin update tv_guard_fixture set revision=3 where owner=a; raise exception 'Revision jump accepted'; exception when sqlstate '22023' then null; end;
  begin update tv_guard_fixture set revision=2, owner=b where owner=a; raise exception 'Owner reassignment accepted'; exception when insufficient_privilege then null; end;
  begin update tv_guard_fixture set revision=2,generation=supplied where owner=a; raise exception 'Generation reassignment accepted'; exception when insufficient_privilege then null; end;
  update tv_guard_fixture set revision=2,snapshot='{"ok":true}' where owner=a and revision=1 and generation=g returning revision into n;
  if n is distinct from 2 then raise exception 'Valid optimistic write failed'; end if;
  update tv_guard_fixture set revision=2 where owner=a and revision=1 and generation=g;
  if found then raise exception 'Stale write accepted'; end if;
  delete from tv_guard_fixture where owner=a;
  insert into tv_guard_fixture(owner,generation,revision,snapshot) values(a,g,1,'{}') returning generation into g2;
  if g2=g then raise exception 'Recreation reused generation'; end if;
  begin insert into tv_guard_fixture(owner,revision,snapshot) values(b,2,'{}'); raise exception 'Initial revision accepted'; exception when sqlstate '22023' then null; end;
end;
$$;
rollback;