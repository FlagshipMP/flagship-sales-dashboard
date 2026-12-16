-- Flagship Sales Dashboard: tables
-- HubSpot stays the source of truth. Tables marked "copy of HubSpot" are written
-- only by the sync (server, using the secret key). Signed-in users can read
-- everything and write nothing directly; writes go through the server to HubSpot.

-- ─────────────────────────────────────────────────────────────
-- Settings the dashboard owns
-- ─────────────────────────────────────────────────────────────

create table public.team_members (
  id                uuid primary key default gen_random_uuid(),
  slug              text not null unique,              -- 'meredith', 'fady', 'morgan', ...
  name              text not null,
  title             text,
  email             text unique check (email = lower(email)),
  hubspot_owner_id  text unique,                       -- links to owners.hubspot_owner_id
  can_sign_in       boolean not null default false,    -- the sign-in allowlist
  active            boolean not null default true
);
comment on table public.team_members is 'Flagship team. Also the sign-in allowlist (can_sign_in).';

create table public.goals (
  year    int primary key,
  amount  numeric(12,2) not null check (amount > 0)
);

create table public.stages (
  key                  text primary key,              -- 'target', 'new_lead', ...
  label                text not null,
  sort_order           int not null unique,
  is_open              boolean not null,
  stage_limit_days     int,                           -- card turns amber after this; null = no limit
  stale_after_days     int,                           -- no client contact for this long = stale; null = never
  stale_flag_assignee  text check (stale_flag_assignee in ('deal_owner','fady','meredith')),
  hubspot_stage_id     text unique                    -- filled in once HubSpot is connected
);

create table public.task_templates (
  id          serial primary key,
  stage       text not null references public.stages(key),
  sort_order  int not null,
  title       text not null,                          -- must match the HubSpot workflow task title exactly
  assignee    text not null check (assignee in ('deal_owner','fady','meredith')),
  due_rule    text not null,                          -- as written in the PRD, shown on the checklist
  unique (stage, sort_order),
  unique (stage, title)
);
comment on table public.task_templates is 'The SOP stage tasks. HubSpot tasks are matched to these by exact title.';

create table public.month_closes (
  month      date primary key check (extract(day from month) = 1),  -- first day of the month
  actual     numeric(12,2) not null,                 -- contracted revenue, locked at close
  target     numeric(12,2) not null,                 -- the target the month had when it closed
  closed_at  timestamptz not null default now()
);

-- ─────────────────────────────────────────────────────────────
-- Copies of HubSpot
-- ─────────────────────────────────────────────────────────────

create table public.owners (
  hubspot_owner_id  text primary key,
  first_name        text,
  last_name         text,
  email             text,
  active            boolean not null default true,    -- false = former staff (e.g. De'Laija)
  synced_at         timestamptz not null default now()
);

create table public.companies (
  hubspot_id  text primary key,
  name        text,
  domain      text,
  synced_at   timestamptz not null default now()
);

create table public.contacts (
  hubspot_id        text primary key,
  first_name        text,
  last_name         text,
  title             text,
  email             text,
  last_contacted_at timestamptz,
  synced_at         timestamptz not null default now()
);

create table public.deals (
  hubspot_id                text primary key,
  name                      text not null,
  pipeline                  text not null check (pipeline in ('new_business','nurture')),
  stage                     text references public.stages(key),
  amount                    numeric(12,2),            -- null = blank in HubSpot, counts as $0
  service_type              text,
  lead_source               text,
  client_type               text check (client_type in ('new','returning','reactivated')),
  owner_hubspot_id          text references public.owners(hubspot_owner_id),
  company_hubspot_id        text references public.companies(hubspot_id),
  created_at_hs             timestamptz not null,     -- HubSpot "Create date"
  close_date                timestamptz,              -- HubSpot "Close date" (expected while open)
  stage_entered_at          timestamptz,              -- when it entered its current stage
  proposal_deck_url         text,
  proposal_content_doc_url  text,
  contract_url              text,
  pre_read_url              text,
  last_client_contact_at    timestamptz,              -- last email/meeting/call from the client
  last_outreach_at          timestamptz,              -- last time Flagship reached out
  hubspot_updated_at        timestamptz,
  synced_at                 timestamptz not null default now(),
  check (pipeline <> 'new_business' or stage is not null)
);
create index deals_stage_idx on public.deals (pipeline, stage);
create index deals_close_date_idx on public.deals (close_date);

create table public.deal_stage_history (
  deal_id     text not null references public.deals(hubspot_id) on delete cascade,
  stage       text not null references public.stages(key),
  entered_at  timestamptz not null,
  exited_at   timestamptz,                            -- null = still in this stage
  primary key (deal_id, stage, entered_at)
);

create table public.deal_contacts (
  deal_id     text not null references public.deals(hubspot_id) on delete cascade,
  contact_id  text not null references public.contacts(hubspot_id) on delete cascade,
  primary key (deal_id, contact_id)
);

create table public.tasks (
  hubspot_id               text primary key,
  deal_id                  text not null references public.deals(hubspot_id) on delete cascade,
  template_id              int references public.task_templates(id),  -- null = not an SOP task
  title                    text not null,
  owner_hubspot_id         text references public.owners(hubspot_owner_id),
  due_at                   timestamptz,
  status                   text not null check (status in ('open','done')),
  completed_at             timestamptz,
  completed_by_hubspot_id  text references public.owners(hubspot_owner_id),
  created_at_hs            timestamptz,
  synced_at                timestamptz not null default now()
);
create index tasks_deal_idx on public.tasks (deal_id);
create index tasks_open_due_idx on public.tasks (due_at) where status = 'open';

create table public.activities (
  hubspot_id    text primary key,
  deal_id       text not null references public.deals(hubspot_id) on delete cascade,
  type          text not null check (type in ('email','call','meeting','note')),
  direction     text not null default 'unknown' check (direction in ('from_client','from_flagship','unknown')),
  occurred_at   timestamptz not null,                 -- for meetings: the scheduled start
  meeting_type  text check (meeting_type in ('intro_discovery_call','proposal_presentation')),
  summary       text,
  synced_at     timestamptz not null default now()
);
create index activities_deal_idx on public.activities (deal_id, occurred_at desc);

create table public.contracts (
  pandadoc_id   text primary key,
  deal_id       text references public.deals(hubspot_id) on delete set null,  -- null = not matched yet
  name          text not null,
  status        text not null check (status in ('draft','sent','viewed','completed','other')),
  sent_at       timestamptz,
  completed_at  timestamptz,
  url           text,
  synced_at     timestamptz not null default now()
);

-- ─────────────────────────────────────────────────────────────
-- Housekeeping
-- ─────────────────────────────────────────────────────────────

create table public.sync_runs (
  id           bigserial primary key,
  kind         text not null check (kind in ('webhook','quick','nightly','pandadoc','month_close')),
  started_at   timestamptz not null default now(),
  finished_at  timestamptz,
  status       text not null default 'running' check (status in ('running','ok','error')),
  records      int,
  error        text
);

-- ─────────────────────────────────────────────────────────────
-- Access: only allowlisted team members can read; nobody writes from the browser
-- ─────────────────────────────────────────────────────────────

create function public.is_team_member()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.team_members
    where email = lower(auth.jwt() ->> 'email')
      and can_sign_in
      and active
  );
$$;
revoke execute on function public.is_team_member() from public, anon;
grant execute on function public.is_team_member() to authenticated;

do $$
declare t text;
begin
  foreach t in array array[
    'team_members','goals','stages','task_templates','month_closes',
    'owners','companies','contacts','deals','deal_stage_history','deal_contacts',
    'tasks','activities','contracts','sync_runs'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy "team members can read" on public.%I for select to authenticated using (public.is_team_member())', t);
  end loop;
end $$;

-- Live updates: push changes on these tables to open browsers (respects the rules above)
alter publication supabase_realtime add table
  public.deals, public.tasks, public.activities, public.contracts, public.deal_stage_history;
