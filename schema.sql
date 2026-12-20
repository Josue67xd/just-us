-- Execute in a NEW Supabase project. No personal memories or credentials belong here.
create table public.members (
  id uuid primary key references auth.users(id) on delete cascade,
  slot text not null unique check (slot in ('josue','ruth')),
  name text not null check (length(name) between 1 and 50),
  avatar_id uuid
);
create table public.records (
 id uuid primary key default gen_random_uuid(),
 kind text not null check (kind in ('date','event','plan','photo','review','settings')),
 data jsonb not null default '{}'::jsonb check (jsonb_typeof(data)='object'),
 created_by uuid not null references public.members(id),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 deleted_at timestamptz
);
create unique index one_settings on public.records (kind) where kind='settings' and deleted_at is null;
create unique index one_review_per_member on public.records (created_by, (data->>'dateId')) where kind='review' and deleted_at is null;
create or replace function public.is_member() returns boolean language sql stable security definer set search_path='' as $$ select exists(select 1 from public.members where id=auth.uid()); $$;
revoke all on function public.is_member() from public;
grant execute on function public.is_member() to authenticated;
create or replace function public.protect_record() returns trigger language plpgsql set search_path='' as $$ begin if tg_op='UPDATE' then if new.id<>old.id or new.created_by<>old.created_by or new.kind<>old.kind then raise exception 'Cannot change identity'; end if; new.created_at=old.created_at; end if; new.updated_at=now(); return new; end $$;
create trigger record_update before insert or update on public.records for each row execute function public.protect_record();
alter table public.members enable row level security;
alter table public.records enable row level security;
revoke all on public.members,public.records from anon,authenticated;
grant select on public.members to authenticated;
grant update(name,avatar_id) on public.members to authenticated;
grant select,insert,update on public.records to authenticated;
create policy "Only approved members read members" on public.members for select to authenticated using (public.is_member());
create policy "Members edit own profile" on public.members for update to authenticated using (id=auth.uid() and public.is_member()) with check (id=auth.uid() and public.is_member());
create policy "Only approved members read records" on public.records for select to authenticated using (public.is_member());
create policy "Only approved members insert as themselves" on public.records for insert to authenticated with check (public.is_member() and created_by=auth.uid());
-- All shared records editable by either user; each person's review remains their own.
create policy "Members edit shared records and own reviews" on public.records for update to authenticated using (public.is_member() and (kind<>'review' or created_by=auth.uid())) with check (public.is_member() and (kind<>'review' or created_by=auth.uid()));
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types) values ('memories','memories',false,10485760,array['image/jpeg']) on conflict (id) do nothing;
create policy "Members read private memory images" on storage.objects for select to authenticated using (bucket_id='memories' and public.is_member());
create policy "Members upload memory images" on storage.objects for insert to authenticated with check (bucket_id='memories' and public.is_member());
create policy "Members delete memory images" on storage.objects for delete to authenticated using (bucket_id='memories' and public.is_member());
-- Create exactly two Auth users in Dashboard first, then use their UUIDs with this command:
-- insert into public.members(id,slot,name) values ('UUID-DE-RUTH','ruth','Ruth'),('UUID-DE-JOSUE','josue','Josue');
