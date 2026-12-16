-- One-row table of app-wide settings.
-- as_of: when set, the dashboard treats this moment as "now". Used with the
-- sample data (pretend today = Apr 15, 2027) so 2027 pacing has something to show.
-- Null = use the real date. Cleared when sample data is removed.

create table public.app_settings (
  id           boolean primary key default true check (id),   -- only one row allowed
  as_of        timestamptz,
  sample_data  boolean not null default false
);
insert into public.app_settings (id) values (true);

alter table public.app_settings enable row level security;
create policy "team members can read" on public.app_settings
  for select to authenticated using (public.is_team_member());
grant select on public.app_settings to authenticated;
grant all on public.app_settings to service_role;
