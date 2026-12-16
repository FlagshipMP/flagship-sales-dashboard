-- Every change made from the dashboard (task check-off, link save, contact log).
-- Each one goes to HubSpot first; this records whether HubSpot confirmed it,
-- so a failed save is never silently lost.

create table public.pending_writes (
  id            bigserial primary key,
  kind          text not null check (kind in ('complete_task', 'reopen_task', 'set_link', 'log_contact')),
  deal_id       text not null,
  task_id       text,
  payload       jsonb not null default '{}'::jsonb,
  requested_by  text not null,                        -- team member's email
  status        text not null default 'sent' check (status in ('sent', 'confirmed', 'failed')),
  error         text,
  hubspot_id    text,                                 -- e.g. the new note's ID
  created_at    timestamptz not null default now(),
  finished_at   timestamptz
);
create index pending_writes_deal_idx on public.pending_writes (deal_id, created_at desc);

alter table public.pending_writes enable row level security;
create policy "team members can read" on public.pending_writes
  for select to authenticated using (public.is_team_member());

-- Signed-in users read only; the server's secret key writes.
grant select on public.pending_writes to authenticated;
grant all on public.pending_writes to service_role;
grant usage, select on sequence public.pending_writes_id_seq to service_role;
