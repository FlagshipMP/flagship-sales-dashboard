-- Admin settings page (Dec 18 PRD). Meredith is the only admin: she can do
-- everything a member can, plus change the settings below. Saves go through
-- server code with the secret key after it checks the person is an admin, so
-- the browser still only reads.

alter table public.team_members drop constraint team_members_role_check;
alter table public.team_members
  add constraint team_members_role_check check (role in ('admin', 'member', 'viewer'));
comment on column public.team_members.role is
  'admin = member plus the settings page. member = can tick tasks, edit links and log contact (saved to HubSpot). viewer = read only.';

update public.team_members set role = 'admin' where slug = 'meredith';

-- Each year's goal can use hand-set monthly targets instead of the rolling even split.
alter table public.goals
  add column manual_targets boolean not null default false;
comment on column public.goals.manual_targets is
  'false = rolling even split (PRD). true = each month uses its row in monthly_targets.';

create table public.monthly_targets (
  year    int not null references public.goals(year) on delete cascade,
  month   int not null check (month between 1 and 12),
  amount  numeric(12,2) not null check (amount >= 0),
  primary key (year, month)
);
comment on table public.monthly_targets is 'Hand-set monthly targets, used when goals.manual_targets is on.';

alter table public.monthly_targets enable row level security;
create policy "team members can read" on public.monthly_targets
  for select to authenticated using (public.is_team_member());
grant select on public.monthly_targets to authenticated;
