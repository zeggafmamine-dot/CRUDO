\set ON_ERROR_STOP on
set role authenticated;
set request.jwt.claim.sub='11111111-1111-1111-1111-111111111111';
insert into public.crudo_saves(owner_id,id,schema_version,snapshot) values ('11111111-1111-1111-1111-111111111111','manual',1,'{}');
insert into public.crudo_profiles values ('11111111-1111-1111-1111-111111111111','A');
do $$ begin
  if (select count(*) from public.crudo_saves)<>1 then raise exception 'owner read failed';end if;
  begin
    insert into public.crudo_saves(owner_id,id,schema_version,snapshot) values ('22222222-2222-2222-2222-222222222222','spoof',1,'{}');
    raise exception 'cross-owner insert allowed';
  exception when insufficient_privilege then null;end;
  begin
    update public.crudo_saves set owner_id='22222222-2222-2222-2222-222222222222' where id='manual';
    raise exception 'ownership reassignment allowed';
  exception when insufficient_privilege then null;end;
end $$;
reset role;
set role authenticated;
set request.jwt.claim.sub='22222222-2222-2222-2222-222222222222';
do $$ begin
  if (select count(*) from public.crudo_saves)<>0 then raise exception 'cross-owner read allowed';end if;
  if (select count(*) from public.crudo_profiles)<>0 then raise exception 'profile leak';end if;
  delete from public.crudo_saves where id='manual';
  if found then raise exception 'cross-owner delete allowed';end if;
  begin
    insert into public.crudo_catalog_versions(id,source,license) values ('spoof','x','x');
    raise exception 'catalog writes allowed';
  exception when insufficient_privilege then null;end;
end $$;
reset role;
set role anon;
do $$ begin
  begin
    perform * from public.crudo_saves;
    raise exception 'anonymous read allowed';
  exception when insufficient_privilege then null;end;
end $$;
reset role;
select 'RLS isolation passed' as result;
