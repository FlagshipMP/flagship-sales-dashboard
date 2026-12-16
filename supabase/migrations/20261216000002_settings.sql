-- Flagship Sales Dashboard: settings from the PRD (Dec 16, 2026)

insert into public.goals (year, amount) values (2027, 4700000);

insert into public.team_members (slug, name, title, email, can_sign_in) values
  ('meredith', 'Meredith', 'VP of Ops',                       'meredith@flagship.agency', true),
  ('fady',     'Fady',     'Founder',                         null,                        false),  -- email to come
  ('morgan',   'Morgan',   'Executive Assistant',             null,                        false),  -- email to come
  ('patrick',  'Patrick',  'Executive Creative Director',     null,                        false),  -- phase 2
  ('celeste',  'Celeste',  'Project Manager',                 null,                        false),  -- phase 2
  ('tierra',   'Tierra',   'Project Manager',                 null,                        false),  -- phase 2
  ('bek',      'Bek',      'Project Manager',                 null,                        false);  -- phase 2

-- Stage limits (amber) and staleness (red), from "Stage limits" and "Staleness tracker"
insert into public.stages (key, label, sort_order, is_open, stage_limit_days, stale_after_days, stale_flag_assignee) values
  ('target',      'Target',      1, true,  null, null, 'deal_owner'),
  ('new_lead',    'New Lead',    2, true,  7,    5,    'deal_owner'),
  ('scoping',     'Scoping',     3, true,  5,    5,    'deal_owner'),  -- plus a nudge to Fady
  ('proposal',    'Proposal',    4, true,  5,    3,    'deal_owner'),
  ('negotiation', 'Negotiation', 5, true,  10,   3,    'meredith'),
  ('closed_won',  'Closed Won',  6, false, null, null, null),
  ('closed_lost', 'Closed Lost', 7, false, null, null, null);

-- Stage tasks. "deal_owner" = the PRD's "Morgan" (goes to the deal owner).
insert into public.task_templates (stage, sort_order, title, assignee, due_rule) values
  ('target',      1, 'Add to HubSpot with lead source',                          'deal_owner', 'Same day'),
  ('target',      2, 'Light research: fit, budget, red flags',                   'deal_owner', '1 day'),
  ('target',      3, 'Decide whether to pursue',                                 'fady',       '2 days'),
  ('new_lead',    1, 'Reply and book the 60-minute intro discovery call',        'deal_owner', '1 day'),
  ('new_lead',    2, 'Pre-read for Fady (Claude skill)',                         'deal_owner', 'Before the call'),
  ('new_lead',    3, 'Send NDA through PandaDoc, if needed',                     'deal_owner', 'Before the call'),
  ('new_lead',    4, 'Follow up if no reply',                                    'deal_owner', '3 days'),
  ('new_lead',    5, 'Confirm decision-maker, deal value and engagement type',   'deal_owner', 'Before the call'),
  ('scoping',     1, 'Collect Granola notes and action steps',                   'deal_owner', '1 day after call'),
  ('scoping',     2, 'Send thank-you email with both sides'' action steps',      'deal_owner', '1 day after call'),
  ('scoping',     3, 'Write proposal content (Google Doc)',                      'fady',       '48 hours'),
  ('scoping',     4, 'Schedule proposal walkthrough',                            'deal_owner', 'Within 5 business days of intro discovery call'),
  ('scoping',     5, 'Build proposal deck in Figma',                             'deal_owner', '1 day after content arrives'),
  ('scoping',     6, 'Approve deck',                                             'fady',       'Before walkthrough'),
  ('scoping',     7, 'Add Amount and deck link, move to Proposal',               'deal_owner', 'On approval'),
  ('proposal',    1, 'Hold proposal walkthrough',                                'fady',       'Scheduled date'),
  ('proposal',    2, 'Send follow-up email with proposal link',                  'deal_owner', '1 day after walkthrough'),
  ('proposal',    3, 'Log outcome and next steps from Fady',                     'deal_owner', '1 day after walkthrough'),
  ('proposal',    4, 'Follow up if no reply',                                    'deal_owner', '3 days'),
  ('negotiation', 1, 'Confirm final terms',                                      'meredith',   '2 days'),
  ('negotiation', 2, 'Draft contract and SOW in PandaDoc',                       'deal_owner', '2 days'),
  ('negotiation', 3, 'Send contract through PandaDoc and email, cc Fady',        'deal_owner', 'On draft approval'),
  ('negotiation', 4, 'Follow up on signature',                                   'deal_owner', '3 days after sending');
