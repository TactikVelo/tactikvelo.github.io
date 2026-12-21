-- Synthetic rollback-only verification; never replace fixture IDs with real accounts.
begin;
set local statement_timeout='10s';
insert into auth.users(id,email) values ('d8213fb7-7c2d-4c0f-beb7-20159b7e0079','tv-v79-guard-a@example.test'), ('d8213fb7-7c2d-4c0f-beb7-20159b7e0080','tv-v79-guard-b@example.test');
set local role authenticated;
select set_config('request.jwt.claim.sub','d8213fb7-7c2d-4c0f-beb7-20159b7e0079',true);
do $$
declare v record; nextv record; bgen uuid; n integer;
  payload jsonb := '{"format":"tactikvelo-backup","version":1,"routes":[],"strategies":[],"plans":[],"reports":[],"calibration":[]}';
begin
  select * into v from public.tactikvelo_sync_write_v2(null,null,payload);
  if v.revision is distinct from 1 or v.generation is null then raise exception 'insert failed'; end if;
  if (select count(*) from public.tactikvelo_sync_v1)<>1 then raise exception 'owner isolation failed'; end if;
  if exists(select 1 from public.tactikvelo_sync_write_v2(null,null,payload)) then raise exception 'duplicate insert'; end if;
  begin update public.tactikvelo_sync_v1 set snapshot=payload; raise exception 'same revision accepted'; exception when sqlstate '22023' then null; end;
  begin update public.tactikvelo_sync_v1 set revision=3; raise exception 'revision jump accepted'; exception when sqlstate '22023' then null; end;
  begin update public.tactikvelo_sync_v1 set revision=2,generation=gen_random_uuid(); raise exception 'generation change allowed'; exception when insufficient_privilege then null; end;
  select * into nextv from public.tactikvelo_sync_write_v2(v.revision,v.generation,payload);
  if nextv.revision is distinct from 2 or nextv.generation is distinct from v.generation then raise exception 'RPC update failed'; end if;
  if exists(select 1 from public.tactikvelo_sync_write_v2(v.revision,v.generation,payload)) then raise exception 'stale revision accepted'; end if;
  update public.tactikvelo_sync_v1 set revision=3 where revision=2 returning revision into n;
  if n is distinct from 3 then raise exception 'legacy direct increment failed'; end if;
  perform set_config('request.jwt.claim.sub','d8213fb7-7c2d-4c0f-beb7-20159b7e0080',true);
  if (select count(*) from public.tactikvelo_sync_v1)<>0 then raise exception 'cross-account read'; end if;
  if exists(select 1 from public.tactikvelo_sync_write_v2(3,nextv.generation,payload)) then raise exception 'cross-account update'; end if;
  begin insert into public.tactikvelo_sync_v1(owner,revision,snapshot) values ('d8213fb7-7c2d-4c0f-beb7-20159b7e0079',1,payload); raise exception 'cross-account insert'; exception when insufficient_privilege then null; end;
  insert into public.tactikvelo_sync_v1(owner,generation,revision,snapshot) values('d8213fb7-7c2d-4c0f-beb7-20159b7e0080',v.generation,1,payload) returning generation into bgen;
  if bgen=v.generation or bgen is null then raise exception 'generation reuse accepted'; end if;
end $$;
reset role;
set local role anon;
do $$ begin
  begin perform count(*) from public.tactikvelo_sync_v1; raise exception 'Anonymous read'; exception when insufficient_privilege then null; end;
  begin perform public.tactikvelo_sync_write_v2(null,null,'{}'); raise exception 'Anonymous write'; exception when insufficient_privilege then null; end;
end $$;
reset role;
rollback;
