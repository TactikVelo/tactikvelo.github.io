-- Run ONLY against a disposable test database after public registration migration.
begin;
insert into auth.users(id,email) values ('d8213fb7-7c2d-4c0f-beb7-20159b7e0011','tv-public-a@example.test'), ('d8213fb7-7c2d-4c0f-beb7-20159b7e0012','tv-public-b@example.test');
set local role authenticated;
select set_config('request.jwt.claim.sub','d8213fb7-7c2d-4c0f-beb7-20159b7e0011',true);
select * from public.tactikvelo_sync_write_v2(null,null,'{"format":"tactikvelo-backup","version":1,"routes":[],"strategies":[],"plans":[],"reports":[],"calibration":[]}');
do $$ begin if (select count(*) from public.tactikvelo_sync_v1)<>1 then raise exception 'A cannot read own copy'; end if; end $$;
select set_config('request.jwt.claim.sub','d8213fb7-7c2d-4c0f-beb7-20159b7e0012',true);
do $$ begin
 if (select count(*) from public.tactikvelo_sync_v1)<>0 then raise exception 'Cross-account read'; end if;
 update public.tactikvelo_sync_v1 set revision=2; if found then raise exception 'Cross-account update'; end if;
 delete from public.tactikvelo_sync_v1; if found then raise exception 'Cross-account delete'; end if;
 begin insert into public.tactikvelo_sync_v1(owner,revision,snapshot) values ('d8213fb7-7c2d-4c0f-beb7-20159b7e0011',1,'{"format":"tactikvelo-backup","version":1}'); raise exception 'Cross-account insert'; exception when insufficient_privilege then null; end;
end $$;
select * from public.tactikvelo_sync_write_v2(null,null,'{"format":"tactikvelo-backup","version":1,"routes":[],"strategies":[],"plans":[],"reports":[],"calibration":[]}');
do $$ begin if (select count(*) from public.tactikvelo_sync_v1)<>1 then raise exception 'B cannot read own copy'; end if; end $$;
reset role;
set local role anon;
do $$ begin
 begin perform count(*) from public.tactikvelo_sync_v1; raise exception 'Anonymous read'; exception when insufficient_privilege then null; end;
 begin perform public.tactikvelo_sync_write_v2(null,null,'{}'); raise exception 'Anonymous write'; exception when insufficient_privilege then null; end;
end $$;
reset role;
rollback;
