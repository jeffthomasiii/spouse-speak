-- OPTIONAL INTEGRATION CHECK. Run only in a test project after schema.sql.
-- Create THREE disposable confirmed Auth users that are not in a couple.
-- Substitute their UUIDs below (Authentication > Users). No passwords here.
-- All test changes roll back. Do not replace with real spouses' existing accounts.
begin;
set local role authenticated;
do $$
declare
 a uuid:='00000000-0000-0000-0000-000000000001';
 b uuid:='00000000-0000-0000-0000-000000000002';
 outsider uuid:='00000000-0000-0000-0000-000000000003';
 prefs jsonb:='{"brevity":1,"detail":2,"affection":2,"romance":1,"humor":2,"enthusiasm":1,"drama":1}';
 pair jsonb; code text; cid uuid; mid uuid:=gen_random_uuid(); saved jsonb; again jsonb; blocked boolean;
begin
 perform set_config('request.jwt.claim.sub',a::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'role','authenticated')::text,true);
 if public.spouse_pair_v6() is not null then raise exception 'Use unpaired disposable accounts'; end if;
 pair:=public.spouse_create_v6('Test A','direct',prefs,0);
 code:=pair->>'invite'; cid:=(pair->>'id')::uuid;
 if code is null or length(code)<>16 then raise exception 'Invitation not returned'; end if;
 blocked:=false;
 begin perform public.spouse_send_v6(mid,cid,'Before pairing','Before pairing',1); exception when others then blocked:=true; end;
 if not blocked then raise exception 'A message was accepted before pairing'; end if;

 perform set_config('request.jwt.claim.sub',b::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',b,'role','authenticated')::text,true);
 if public.spouse_pair_v6() is not null then raise exception 'Use unpaired disposable accounts'; end if;
 pair:=public.spouse_join_v6(code,'Test B','romantic',prefs,3);
 if jsonb_array_length(pair->'members')<>2 then raise exception 'Expected exactly two members'; end if;
 if pair->>'invite' is not null then raise exception 'Invite should be consumed'; end if;

 perform set_config('request.jwt.claim.sub',outsider::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',outsider,'role','authenticated')::text,true);
 if public.spouse_pair_v6() is not null then raise exception 'Use unpaired disposable accounts'; end if;
 blocked:=false;
 begin perform public.spouse_join_v6(code,'Outsider','direct',prefs,0); exception when others then blocked:=true; end;
 if not blocked then raise exception 'Consumed code could be reused'; end if;
 if exists(select 1 from public.couple_members where couple_id=cid) then raise exception 'Outsider can read members'; end if;
 blocked:=false;
 begin perform public.spouse_send_v6(mid,cid,'Intrusion','Intrusion',1); exception when others then blocked:=true; end;
 if not blocked then raise exception 'Outsider can send'; end if;
 if has_table_privilege('public.messages','INSERT') then raise exception 'Direct messages insert should be revoked'; end if;

 perform set_config('request.jwt.claim.sub',a::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'role','authenticated')::text,true);
 saved:=public.spouse_send_v6(mid,cid,'Test original','Test translation',1);
 again:=public.spouse_send_v6(mid,cid,'Test original','Test translation',1);
 if saved is distinct from again then raise exception 'Retry is not idempotent'; end if;
 if (select count(*) from public.messages where id=mid)<>1 then raise exception 'Expected one persisted message'; end if;

 perform set_config('request.jwt.claim.sub',b::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',b,'role','authenticated')::text,true);
 if not exists(select 1 from public.messages where id=mid and original_text='Test original') then raise exception 'Recipient cannot read original'; end if;
 perform public.spouse_profile_v6('Test B','mission',prefs,2);

 perform set_config('request.jwt.claim.sub',a::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'role','authenticated')::text,true);
 blocked:=false;
 begin perform public.spouse_send_v6(gen_random_uuid(),cid,'Stale','Stale',1); exception when others then blocked:=true; end;
 if not blocked then raise exception 'Stale recipient preference was accepted'; end if;
 perform public.spouse_send_v6(gen_random_uuid(),cid,'Fresh','Fresh',2);

 perform set_config('request.jwt.claim.sub',outsider::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',outsider,'role','authenticated')::text,true);
 if exists(select 1 from public.messages where couple_id=cid) then raise exception 'Outsider can read messages'; end if;
 raise notice 'Phase 6 integration check passed. Rolling back disposable test data.';
end $$;
rollback;
