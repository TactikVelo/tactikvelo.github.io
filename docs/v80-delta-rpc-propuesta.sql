-- CANDIDATE. Validate with synthetic accounts and ROLLBACK before deploying.
begin;
set local lock_timeout='2s';
create function public.tactikvelo_sync_delta_v3(expected_revision integer, expected_generation uuid, delta jsonb)
returns table(revision integer,generation uuid)
language plpgsql security invoker
set search_path = ''
set statement_timeout = '60s'
as $$
declare
  account uuid := auth.uid();
  source jsonb; out_snapshot jsonb; groups jsonb; g jsonb; field text;
  removed jsonb; added jsonb; kept jsonb;
  fields text[] := array['routes','strategies','plans','reports','calibration'];
  total_keys integer := 0;
begin
  if account is null or coalesce(auth.jwt()->>'is_anonymous','false') <> 'false' then
    raise exception 'Not authorized for private sync' using errcode='42501';
  end if;
  if expected_revision is null or expected_revision < 1 or expected_revision >= 2147483647 or expected_generation is null then
    raise exception 'Invalid expected version' using errcode='22023';
  end if;
  -- RLS plus the version predicate: no caller-supplied owner or write to another row.
  select t.snapshot into source from public.tactikvelo_sync_v1 t
    where t.owner=account and t.revision=expected_revision and t.generation=expected_generation for update;
  if not found then return; end if;
  if jsonb_typeof(delta) is distinct from 'object' or octet_length(delta::text)>67108864
      or delta-array['created','groups']<>'{}'::jsonb or jsonb_typeof(delta->'created') is distinct from 'number'
      or jsonb_typeof(delta->'groups') is distinct from 'object' then
    raise exception 'TV_DELTA_REQUIRES_FULL' using errcode='22023';
  end if;
  groups:=delta->'groups';
  if groups-fields<>'{}'::jsonb or source->>'format' is distinct from 'tactikvelo-backup' or source->>'version' is distinct from '1' then
    raise exception 'TV_DELTA_REQUIRES_FULL' using errcode='22023';
  end if;
  out_snapshot:=jsonb_set(source,'{created}',delta->'created');
  foreach field in array fields loop
    g:=groups->field;
    if jsonb_typeof(g) is distinct from 'object' or g-array['remove','upsert']<>'{}'::jsonb
      or jsonb_typeof(g->'remove') is distinct from 'array' or jsonb_typeof(g->'upsert') is distinct from 'array'
      or jsonb_typeof(source->field) is distinct from 'array' then
      raise exception 'TV_DELTA_REQUIRES_FULL' using errcode='22023';
    end if;
    removed:=g->'remove'; added:=g->'upsert';
    if jsonb_array_length(removed)>10000 or jsonb_array_length(added)>10000 then
      raise exception 'TV_DELTA_REQUIRES_FULL' using errcode='22023';
    end if;
    total_keys:=total_keys+jsonb_array_length(removed);
    -- Require unique, typed key tuples; calibration uses [key,id], other arrays [id].
    if exists(select 1 from jsonb_array_elements(removed) k
      where case when jsonb_typeof(k)='array' then
        jsonb_array_length(k)<>case when field='calibration' then 2 else 1 end
        or jsonb_typeof(k->0) is distinct from 'string'
        or (field='calibration' and jsonb_typeof(k->1) is distinct from 'string')
      else true end)
      or (select count(distinct k) from jsonb_array_elements(removed) k)<>jsonb_array_length(removed) then
      raise exception 'TV_DELTA_REQUIRES_FULL' using errcode='22023';
    end if;
    if exists(select 1 from jsonb_array_elements(source->field || added) v
      where jsonb_typeof(v) is distinct from 'object' or jsonb_typeof(v->'id') is distinct from 'string'
      or (field='calibration' and jsonb_typeof(v->'key') is distinct from 'string')) then
      raise exception 'TV_DELTA_REQUIRES_FULL' using errcode='22023';
    end if;
    if (select count(distinct case when field='calibration' then jsonb_build_array(v->'key',v->'id') else jsonb_build_array(v->'id') end) from jsonb_array_elements(source->field) v)<>jsonb_array_length(source->field)
      or (select count(distinct case when field='calibration' then jsonb_build_array(v->'key',v->'id') else jsonb_build_array(v->'id') end) from jsonb_array_elements(added) v)<>jsonb_array_length(added)
      then
      raise exception 'TV_DELTA_REQUIRES_FULL' using errcode='22023';
    end if;
    -- The ? operator on JSON arrays would lose compound keys. Use exact equality.
    if exists(select 1 from jsonb_array_elements(added) v where not exists(
      select 1 from jsonb_array_elements(removed) k
      where k=case when field='calibration' then jsonb_build_array(v->'key',v->'id') else jsonb_build_array(v->'id') end)) then
      raise exception 'TV_DELTA_REQUIRES_FULL' using errcode='22023';
    end if;
    select coalesce(jsonb_agg(v order by ord),'[]'::jsonb) into kept
      from jsonb_array_elements(source->field) with ordinality as x(v,ord)
      where not exists(select 1 from jsonb_array_elements(removed) k
        where k=case when field='calibration' then jsonb_build_array(v->'key',v->'id') else jsonb_build_array(v->'id') end);
    out_snapshot:=jsonb_set(out_snapshot,array[field],kept||added);
  end loop;
  if total_keys=0 or groups->'routes'->'remove' is distinct from groups->'strategies'->'remove'
    or jsonb_array_length(out_snapshot->'routes')>500 or jsonb_array_length(out_snapshot->'strategies')>500
    or jsonb_array_length(out_snapshot->'plans')>1000 or jsonb_array_length(out_snapshot->'reports')>5000
    or jsonb_array_length(out_snapshot->'calibration')>1000
    or octet_length(out_snapshot::text)>67108864
    or exists(select 1 from jsonb_array_elements(out_snapshot->'strategies') s
      where not exists(select 1 from jsonb_array_elements(out_snapshot->'routes') r where r->'id'=s->'id'))
    or exists(select 1 from jsonb_array_elements(out_snapshot->'reports') a
      where not exists(select 1 from jsonb_array_elements(out_snapshot->'plans') p where p->'id'=a->'planId')) then
    raise exception 'TV_DELTA_REQUIRES_FULL' using errcode='22023';
  end if;
  return query update public.tactikvelo_sync_v1 t
    set snapshot=out_snapshot,revision=t.revision+1
    where t.owner=account and t.revision=expected_revision and t.generation=expected_generation
    returning t.revision,t.generation;
end;
$$;
revoke all on function public.tactikvelo_sync_delta_v3(integer,uuid,jsonb) from public, anon, authenticated;
grant execute on function public.tactikvelo_sync_delta_v3(integer,uuid,jsonb) to authenticated;
notify pgrst,'reload schema';
commit;
