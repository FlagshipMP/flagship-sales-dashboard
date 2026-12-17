-- View-only sign-ins (Dec 17, 2026). A viewer sees the whole dashboard but has
-- no buttons, and the server refuses any save from them.

alter table public.team_members
  add column role text not null default 'member' check (role in ('member', 'viewer'));

comment on column public.team_members.role is
  'member = can tick tasks, edit links and log contact (saved to HubSpot). viewer = read only.';

-- Leo, Meredith's mentor: view only
insert into public.team_members (slug, name, title, email, can_sign_in, role)
values ('leo', 'Leo', 'Mentor (view only)', 'leo@servant.io', true, 'viewer')
on conflict (slug) do update set email = excluded.email, can_sign_in = true, role = 'viewer';
