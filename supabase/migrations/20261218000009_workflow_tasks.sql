-- Which SOP tasks the HubSpot stage workflows actually create. A card shows every
-- one of these for its stage, marking any HubSpot hasn't created. The others
-- (done by hand when needed) only show once someone creates them in HubSpot.
alter table public.task_templates add column if not exists in_workflow boolean not null default true;

-- Never created by any workflow as of Dec 18, 2026
update public.task_templates set in_workflow = false
where (stage, title) in (
  ('new_lead', 'Send NDA through PandaDoc, if needed'),
  ('scoping', 'Send thank-you email with both sides'' action steps'),
  ('scoping', 'Add Amount and deck link, move to Proposal')
);
