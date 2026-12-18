-- Audit trail (Dec 18 PRD): one row for every change saved from the dashboard,
-- naming who made it. Deal changes are logged once HubSpot confirms them;
-- settings changes once they're saved. Only the server (secret key) writes;
-- the rows are never edited or deleted from the app.

create table public.audit_log (
  id            bigserial primary key,
  at            timestamptz not null default now(),
  actor_email   text not null,
  actor_name    text not null,
  area          text not null check (area in ('deal', 'settings')),
  deal_id       text,                        -- for deal changes; kept even if the deal is later deleted
  field         text not null,               -- e.g. 'Task: Approve deck', 'Deck link', '2027 goal'
  old_value     text,
  new_value     text,
  write_id      bigint references public.pending_writes(id)
);
create index audit_log_deal_idx on public.audit_log (deal_id, at desc);
create index audit_log_area_idx on public.audit_log (area, at desc);
comment on table public.audit_log is 'Every change saved from the dashboard: who, what, old and new value, when.';

alter table public.audit_log enable row level security;
create policy "team members can read" on public.audit_log
  for select to authenticated using (public.is_team_member());
grant select on public.audit_log to authenticated;
grant all on public.audit_log to service_role;
grant usage, select on sequence public.audit_log_id_seq to service_role;
