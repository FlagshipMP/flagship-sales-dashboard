-- Connects the dashboard's stages and tasks to the real HubSpot setup (Dec 17, 2026).
-- Safe to run while the sample data is still loaded: it only adds settings.

-- HubSpot's IDs for the New Business pipeline stages (read from HubSpot)
update public.stages set hubspot_stage_id = 'appointmentscheduled' where key = 'target';
update public.stages set hubspot_stage_id = 'qualifiedtobuy'       where key = 'new_lead';
update public.stages set hubspot_stage_id = 'decisionmakerboughtin' where key = 'scoping';
update public.stages set hubspot_stage_id = 'contractsent'         where key = 'proposal';
update public.stages set hubspot_stage_id = '4112670446'           where key = 'negotiation';
update public.stages set hubspot_stage_id = 'closedwon'            where key = 'closed_won';
update public.stages set hubspot_stage_id = 'closedlost'           where key = 'closed_lost';

-- Tasks a workflow creates only after a delay. Until HubSpot creates them, the
-- checklist shows them greyed out as "Scheduled" for (stage entered + this many days).
alter table public.task_templates add column created_after_days int check (created_after_days > 0);
comment on column public.task_templates.created_after_days is
  'Workflow delay before HubSpot creates this task, in days after the deal enters the stage. Null = created right away.';
update public.task_templates set created_after_days = 3
  where (stage, title) in (('new_lead', 'Follow up if no reply'),
                           ('proposal', 'Follow up if no reply'),
                           ('negotiation', 'Follow up on signature'));

comment on table public.task_templates is
  'The SOP stage tasks. HubSpot task titles are "Task name | Deal name"; the text before " | " is matched exactly to title.';

-- The sync keeps a note of how far it has got, so each run only asks HubSpot what changed since.
create table public.sync_state (
  id                 boolean primary key default true check (id),
  last_quick_until   timestamptz,     -- changes up to here are already copied
  last_full_at       timestamptz      -- last complete resync
);
insert into public.sync_state (id) values (true);
alter table public.sync_state enable row level security;
create policy "team members can read" on public.sync_state for select to authenticated using (public.is_team_member());
grant select on public.sync_state to authenticated;
grant all on public.sync_state to service_role;
