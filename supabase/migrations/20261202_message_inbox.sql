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
