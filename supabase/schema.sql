-- Phase 6: run this entire script in Supabase SQL Editor, as project owner.
-- Supports a new project or migration from Phase 3/4. No message history is deleted.
begin;
create table if not exists public.couples (
  id uuid primary key default gen_random_uuid(),
  invite_code text unique,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);
create table if not exists public.couple_members (
  couple_id uuid not null references public.couples(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  display_name text not null,
  communication_style text not null default 'direct',
  joined_at timestamptz not null default now(),
  primary key(couple_id,user_id)
);
create table if not exists public.messages (
  id uuid primary key,
  couple_id uuid not null references public.couples(id) on delete cascade,
  sender_id uuid not null references auth.users(id),
  original_text text not null,
  translated_text text not null,
  created_at timestamptz not null default now()
);
alter table public.couples alter column invite_code drop not null;
alter table public.couples drop constraint if exists couples_invite_code_check;
alter table public.couples add column if not exists invite_expires_at timestamptz;
alter table public.couple_members add column if not exists traits jsonb not null default '{"brevity":1,"detail":2,"affection":2,"romance":1,"humor":2,"enthusiasm":1,"drama":1}'::jsonb;
alter table public.couple_members add column if not exists intensity integer not null default 2;
alter table public.couple_members add column if not exists profile_version bigint not null default 1;
-- If old experimental accounts joined multiple couples, stop rather than guessing which history to retain.
do $$ begin
 if exists(select 1 from public.couple_members group by user_id having count(*)>1) then
   raise exception 'Migration stopped: a legacy account belongs to multiple couples. Review memberships before continuing.';
 end if;
 if exists(select 1 from public.couple_members group by couple_id having count(*)>2) then
   raise exception 'Migration stopped: a legacy couple has more than two members. Review memberships before continuing.';
 end if;
end $$;
create unique index if not exists spouse_speak_one_couple_per_user on public.couple_members(user_id);
create index if not exists spouse_speak_message_history on public.messages(couple_id,created_at desc,id desc);
-- Revoke legacy six-digit invitations; owners can generate a fresh secure code.
update public.couples set invite_code=null,invite_expires_at=null
 where invite_code is not null and (invite_code !~ '^[A-F0-9]{16}$' or invite_expires_at is null or
 (select count(*) from public.couple_members m where m.couple_id=couples.id)>=2);
alter table public.couples add constraint couples_invite_code_check check(invite_code is null or invite_code ~ '^[A-F0-9]{16}$');
alter table public.couples enable row level security;
alter table public.couple_members enable row level security;
alter table public.messages enable row level security;
-- Explicitly restrict table privileges; all changes must use audited RPCs.
revoke all on public.couples,public.couple_members,public.messages from public,anon,authenticated;
grant select on public.couples,public.couple_members,public.messages to authenticated;
create or replace function public.is_couple_member(cid uuid) returns boolean
 language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.couple_members where couple_id=cid and user_id=auth.uid())
$$;
revoke all on function public.is_couple_member(uuid) from public,anon;
grant execute on function public.is_couple_member(uuid) to authenticated;
drop policy if exists "members read couples" on public.couples;
drop policy if exists "members read members" on public.couple_members;
drop policy if exists "members read messages" on public.messages;
drop policy if exists "members send messages" on public.messages;
create policy "members read couples" on public.couples for select to authenticated using(public.is_couple_member(id));
create policy "members read members" on public.couple_members for select to authenticated using(public.is_couple_member(couple_id));
create policy "members read messages" on public.messages for select to authenticated using(public.is_couple_member(couple_id));
drop function if exists public.create_couple(text,text,text);
drop function if exists public.join_couple(text,text,text);

create or replace function public.spouse_validate_profile(p_name text,p_style text,p_traits jsonb,p_intensity integer)
returns void language plpgsql immutable set search_path='' as $$
declare k text;
begin
 if p_name is null or char_length(btrim(p_name)) not between 1 and 60
 or p_style is null or p_style not in ('direct','facts','details','romantic','funny','mission','corporate','news','shakespeare','custom')
 or p_intensity is null or p_intensity not between 0 and 3
 or p_traits is null or jsonb_typeof(p_traits) is distinct from 'object' then
   raise exception 'Invalid communication profile';
 end if;
 foreach k in array array['brevity','detail','affection','romance','humor','enthusiasm','drama'] loop
   if jsonb_typeof(p_traits->k) is distinct from 'number' or p_traits->>k not in ('0','1','2','3') then
     raise exception 'Invalid communication trait';
   end if;
 end loop;
 if (select count(*) from jsonb_object_keys(p_traits))<>7 then raise exception 'Invalid communication traits'; end if;
end $$;

create or replace function public.spouse_pair_v6() returns jsonb
 language sql volatile security definer set search_path='' as $$
 select jsonb_build_object('id',c.id,'invite',case when c.created_by=auth.uid() and c.invite_expires_at>now() then c.invite_code end,
 'expires_at',c.invite_expires_at,'owner',c.created_by=auth.uid(),
 'members',(select jsonb_agg(jsonb_build_object('user_id',m.user_id,'name',m.display_name,'style',m.communication_style,
 'traits',m.traits,'intensity',m.intensity,'version',m.profile_version) order by m.joined_at)
 from public.couple_members m where m.couple_id=c.id))
 from public.couples c join public.couple_members mine on mine.couple_id=c.id
 where mine.user_id=auth.uid()
$$;

create or replace function public.spouse_create_v6(p_name text,p_style text,p_traits jsonb,p_intensity integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare cid uuid;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 perform public.spouse_validate_profile(p_name,p_style,p_traits,p_intensity);
 perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text,0));
 if exists(select 1 from public.couple_members where user_id=auth.uid()) then raise exception 'You already belong to a couple'; end if;
 insert into public.couples(created_by,invite_code,invite_expires_at)
 values(auth.uid(),upper(substr(replace(gen_random_uuid()::text,'-',''),1,16)),now()+interval '24 hours') returning id into cid;
 insert into public.couple_members(couple_id,user_id,display_name,communication_style,traits,intensity)
 values(cid,auth.uid(),btrim(p_name),p_style,p_traits,p_intensity);
 return public.spouse_pair_v6();
end $$;

create or replace function public.spouse_invite_v6() returns jsonb language plpgsql security definer set search_path='' as $$
declare cid uuid;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text,0));
 select c.id into cid from public.couples c join public.couple_members m on c.id=m.couple_id
 where m.user_id=auth.uid() and c.created_by=auth.uid() for update of c;
 if cid is null or (select count(*) from public.couple_members where couple_id=cid)<>1 then raise exception 'Only an unpaired owner can renew an invite'; end if;
 update public.couples set invite_code=upper(substr(replace(gen_random_uuid()::text,'-',''),1,16)),invite_expires_at=now()+interval '24 hours' where id=cid;
 return public.spouse_pair_v6();
end $$;

-- A spouse who accidentally creates their own invitation can cancel it and join instead.
-- Never delete an existing conversation or an already-paired couple.
create or replace function public.spouse_cancel_v6() returns void language plpgsql security definer set search_path='' as $$
declare cid uuid;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text,0));
 select c.id into cid from public.couples c join public.couple_members m on c.id=m.couple_id
 where m.user_id=auth.uid() and c.created_by=auth.uid() for update of c;
 if cid is null or (select count(*) from public.couple_members where couple_id=cid)<>1
 or exists(select 1 from public.messages where couple_id=cid) then
   raise exception 'Only an unused invitation with no conversation can be cancelled';
 end if;
 delete from public.couples where id=cid;
end $$;

create or replace function public.spouse_join_v6(p_code text,p_name text,p_style text,p_traits jsonb,p_intensity integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare cid uuid;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 perform public.spouse_validate_profile(p_name,p_style,p_traits,p_intensity);
 perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text,0));
 if exists(select 1 from public.couple_members where user_id=auth.uid()) then raise exception 'You already belong to a couple'; end if;
 select id into cid from public.couples where invite_code=upper(p_code) and invite_expires_at>now() for update;
 if cid is null or (select count(*) from public.couple_members where couple_id=cid)<>1 then raise exception 'Invite invalid, expired or already used'; end if;
 insert into public.couple_members(couple_id,user_id,display_name,communication_style,traits,intensity)
 values(cid,auth.uid(),btrim(p_name),p_style,p_traits,p_intensity);
 update public.couples set invite_code=null,invite_expires_at=null where id=cid;
 return public.spouse_pair_v6();
end $$;

create or replace function public.spouse_profile_v6(p_name text,p_style text,p_traits jsonb,p_intensity integer)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 perform public.spouse_validate_profile(p_name,p_style,p_traits,p_intensity);
 update public.couple_members set display_name=btrim(p_name),communication_style=p_style,traits=p_traits,intensity=p_intensity,profile_version=profile_version+1
 where user_id=auth.uid();
 if not found then raise exception 'Join a couple first'; end if;
 return public.spouse_pair_v6();
end $$;

create or replace function public.spouse_send_v6(p_id uuid,p_couple uuid,p_original text,p_translated text,p_version bigint)
returns jsonb language plpgsql security definer set search_path='' as $$
declare recipient_version bigint; existing public.messages%rowtype; saved public.messages%rowtype;
begin
 if auth.uid() is null or not public.is_couple_member(p_couple) then raise exception 'Not a member of this couple'; end if;
 if p_id is null or p_original is null or char_length(btrim(p_original)) not between 1 and 4000
 or p_translated is null or char_length(btrim(p_translated)) not between 1 and 12000 then raise exception 'Invalid message'; end if;
 -- Serialize this sender's retries. The same message ID is safe after an uncertain network result.
 perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text,1));
 select * into existing from public.messages where id=p_id;
 if found then
   if existing.sender_id=auth.uid() and existing.couple_id=p_couple and existing.original_text=p_original and existing.translated_text=p_translated then
     return to_jsonb(existing);
   end if;
   raise exception 'Message ID already used';
 end if;
 select profile_version into recipient_version from public.couple_members where couple_id=p_couple and user_id<>auth.uid() for share;
 if recipient_version is null then raise exception 'Your spouse has not joined yet'; end if;
 if p_version is distinct from recipient_version then raise exception 'Recipient preferences changed; preview again'; end if;
 insert into public.messages(id,couple_id,sender_id,original_text,translated_text)
 values(p_id,p_couple,auth.uid(),p_original,p_translated) returning * into saved;
 return to_jsonb(saved);
end $$;

-- Functions default to PUBLIC execute; explicitly revoke before granting the authenticated API.
revoke all on function public.spouse_validate_profile(text,text,jsonb,integer) from public,anon,authenticated;
revoke all on function public.spouse_pair_v6(),public.spouse_create_v6(text,text,jsonb,integer),
 public.spouse_invite_v6(),public.spouse_cancel_v6(),public.spouse_join_v6(text,text,text,jsonb,integer),
 public.spouse_profile_v6(text,text,jsonb,integer),public.spouse_send_v6(uuid,uuid,text,text,bigint) from public,anon,authenticated;
grant execute on function public.spouse_pair_v6(),public.spouse_create_v6(text,text,jsonb,integer),
 public.spouse_invite_v6(),public.spouse_cancel_v6(),public.spouse_join_v6(text,text,text,jsonb,integer),
 public.spouse_profile_v6(text,text,jsonb,integer),public.spouse_send_v6(uuid,uuid,text,text,bigint) to authenticated;
-- Repeatable publication setup.
do $$ declare t text; begin
 foreach t in array array['messages','couple_members','couples'] loop
  if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename=t) then
   execute format('alter publication supabase_realtime add table public.%I',t);
  end if;
 end loop;
end $$;
commit;
