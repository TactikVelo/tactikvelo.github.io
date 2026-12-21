begin;
set local statement_timeout='10s';
insert into auth.users(id,email) values ('d8213fb7-7c2d-4c0f-beb7-20159b7e0081','tv-v80-delta-a@example.test'), ('d8213fb7-7c2d-4c0f-beb7-20159b7e0082','tv-v80-delta-b@example.test');
set local role authenticated;
select set_config('request.jwt.claim.sub','d8213fb7-7c2d-4c0f-beb7-20159b7e0081',true);
do $$
declare v record; nextv record; fullv record;
  payload jsonb := '{"format":"tactikvelo-backup","version":1,"created":1,"routes":[{"id":"a","name":"Before"},{"id":"b"},{"id":"c","name":"Keep"}],"strategies":[{"id":"a","name":"Before"},{"id":"b"},{"id":"c","name":"Keep"}],"plans":[{"id":"p"}],"reports":[{"id":"q","planId":"p"}],"calibration":[{"key":"one","id":"same","ratio":1},{"key":"two","id":"same","ratio":1}]}';
  patch jsonb := '{"created":2,"groups":{"routes":{"remove":[["a"],["b"]],"upsert":[{"id":"a","name":"After"}]},"strategies":{"remove":[["a"],["b"]],"upsert":[{"id":"a","name":"After"}]},"plans":{"remove":[],"upsert":[]},"reports":{"remove":[],"upsert":[]},"calibration":{"remove":[["one","same"]],"upsert":[{"key":"one","id":"same","ratio":1.1}]}}}';
  expected jsonb := '{"format":"tactikvelo-backup","version":1,"created":2,"routes":[{"id":"c","name":"Keep"},{"id":"a","name":"After"}],"strategies":[{"id":"c","name":"Keep"},{"id":"a","name":"After"}],"plans":[{"id":"p"}],"reports":[{"id":"q","planId":"p"}],"calibration":[{"key":"two","id":"same","ratio":1},{"key":"one","id":"same","ratio":1.1}]}';
  empty_group jsonb := '{"remove":[],"upsert":[]}';
  invalid jsonb;
begin
  select * into v from public.tactikvelo_sync_write_v2(null,null,payload);
  if v.revision is distinct from 1 then raise exception 'Initial write failed'; end if;
  select * into nextv from public.tactikvelo_sync_delta_v3(v.revision,v.generation,patch);
  if nextv.revision is distinct from 2 or nextv.generation is distinct from v.generation then raise exception 'Delta write failed'; end if;
  if (select snapshot from public.tactikvelo_sync_v1) is distinct from expected then raise exception 'Patch content mismatch'; end if;
  if exists(select 1 from public.tactikvelo_sync_delta_v3(v.revision,v.generation,patch)) then raise exception 'Stale delta accepted'; end if;
  invalid:=jsonb_set(patch,'{groups,plans}', '{"remove":[["p"]],"upsert":[]}');
  begin perform public.tactikvelo_sync_delta_v3(nextv.revision,nextv.generation,invalid); raise exception 'Orphan accepted'; exception when sqlstate '22023' then if sqlerrm<>'TV_DELTA_REQUIRES_FULL' then raise; end if; end;
  invalid:=jsonb_set(patch,'{groups,calibration,remove}','[["one","same"],["one","same"]]');
  begin perform public.tactikvelo_sync_delta_v3(nextv.revision,nextv.generation,invalid); raise exception 'Duplicate accepted'; exception when sqlstate '22023' then if sqlerrm<>'TV_DELTA_REQUIRES_FULL' then raise; end if; end;
  invalid:=jsonb_set(patch,'{groups,routes,upsert}','[{"id":"unexpected"}]');
  begin perform public.tactikvelo_sync_delta_v3(nextv.revision,nextv.generation,invalid); raise exception 'Unlisted replacement accepted'; exception when sqlstate '22023' then if sqlerrm<>'TV_DELTA_REQUIRES_FULL' then raise; end if; end;
  if (select snapshot from public.tactikvelo_sync_v1) is distinct from expected then raise exception 'Rejected delta modified snapshot'; end if;
  select * into fullv from public.tactikvelo_sync_write_v2(nextv.revision,nextv.generation,payload);
  if fullv.revision is distinct from 3 then raise exception 'Legacy protocol failed'; end if;
  perform set_config('request.jwt.claim.sub','d8213fb7-7c2d-4c0f-beb7-20159b7e0082',true);
  if exists(select 1 from public.tactikvelo_sync_delta_v3(fullv.revision,fullv.generation,patch)) then raise exception 'Cross-account delta'; end if;
  if (select count(*) from public.tactikvelo_sync_v1)<>0 then raise exception 'Cross-account read'; end if;
end $$;
reset role;
set local role anon;
do $$ begin
  begin perform public.tactikvelo_sync_delta_v3(1,gen_random_uuid(),'{}'); raise exception 'Anonymous delta'; exception when insufficient_privilege then null; end;
end $$;
reset role;
rollback;
