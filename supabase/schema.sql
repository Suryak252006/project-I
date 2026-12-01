-- Run in a new dedicated project. No assessment data here.
-- Each workspace is isolated by its server-authenticated membership. The
-- snapshot is a compact pilot model; events are separately queryable.
create table public.lab_workspace (
 id text primary key check (id ~ '^[a-z0-9][a-z0-9_-]{0,62}$'),
 revision bigint not null default 0 check (revision >= 0),
 data jsonb not null check (jsonb_typeof(data)='object'),
 updated_at timestamptz not null default now()
);
create table public.lab_members (
 user_id uuid primary key references auth.users(id) on delete cascade,
 workspace_id text not null default 'main' references public.lab_workspace(id),
 role text not null check (role in ('scientist','stores','purchasing','manager','reviewer')),
 display_name text not null
);
create index lab_members_workspace_idx on public.lab_members(workspace_id);
create table public.lab_ai_cache (
 workspace_id text not null default 'main' references public.lab_workspace(id),
 key text not null check (key ~ '^[0-9a-f]{64}$'),
 output jsonb not null check (jsonb_typeof(output)='object'),
 provenance text not null,
 created_at timestamptz not null default now(),
 primary key(workspace_id,key)
);
create table public.lab_events (
 workspace_id text not null references public.lab_workspace(id),
 event_id uuid not null,
 revision bigint not null,
 occurred_at timestamptz not null,
 actor_id text not null,
 action text not null,
 details jsonb,
 primary key(workspace_id,event_id)
);
create index lab_events_time_idx on public.lab_events(workspace_id,occurred_at desc);
create index lab_events_action_idx on public.lab_events(workspace_id,action,occurred_at desc);
-- Audit events are inserted in the same transaction as the accepted revision.
-- No client can append, edit, or delete events directly.
create function public.lab_archive_events() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare event jsonb;
begin
 if new.revision <> old.revision + 1 then raise exception 'Invalid workspace revision'; end if;
 if jsonb_array_length(coalesce(new.data->'log','[]'::jsonb)) < jsonb_array_length(coalesce(old.data->'log','[]'::jsonb)) then raise exception 'Audit history cannot be truncated'; end if;
 if exists (select 1 from jsonb_array_elements(coalesce(old.data->'log','[]'::jsonb)) with ordinality a(value,n) where (new.data->'log'->((a.n-1)::int)) is distinct from a.value) then raise exception 'Audit history cannot be modified'; end if;
 for event in select value from jsonb_array_elements(coalesce(new.data->'log','[]'::jsonb)) with ordinality a(value,n) where a.n > jsonb_array_length(coalesce(old.data->'log','[]'::jsonb)) loop
  insert into public.lab_events(workspace_id,event_id,revision,occurred_at,actor_id,action,details)
   values(new.id,(event->>'id')::uuid,new.revision,(event->>'at')::timestamptz,event->>'actor_id',event->>'action',event->'details');
 end loop;
 return new;
end $$;
create trigger lab_workspace_audit before update on public.lab_workspace for each row execute function public.lab_archive_events();
alter table public.lab_workspace enable row level security;
alter table public.lab_members enable row level security;
alter table public.lab_ai_cache enable row level security;
alter table public.lab_events enable row level security;
revoke all on public.lab_workspace, public.lab_members, public.lab_ai_cache, public.lab_events from anon, authenticated, public;
revoke all on function public.lab_archive_events() from public, anon, authenticated;
grant select,insert,update on public.lab_workspace, public.lab_members, public.lab_ai_cache to service_role;
grant select,insert on public.lab_events to service_role;
grant execute on function public.lab_archive_events() to service_role;
-- Server-side provisioning only: create workspace then assign invited user UUID.
-- insert into public.lab_members(user_id,workspace_id,role,display_name) values ('UUID','main','stores','Stores');
create table if not exists public.lab_message_inbox (
  workspace_id text not null references public.lab_workspace(id),
  fingerprint text not null,
  kind text not null check (kind in ('requests','quotes')),
  source jsonb not null,
  run_key text not null,
  claimed_until timestamptz,
  completed boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (workspace_id,fingerprint)
);
alter table public.lab_message_inbox enable row level security;
revoke all on public.lab_message_inbox from public,anon,authenticated;
grant select,insert,update on public.lab_message_inbox to service_role;
