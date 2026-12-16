-- Newer Supabase projects don't give the API roles access to tables automatically.
-- Signed-in users (authenticated) may read; row-level security still limits that
-- to allowlisted team members. Signed-out visitors (anon) get nothing.
-- The server's secret key (service_role) may read and write, for the HubSpot sync.

grant usage on schema public to authenticated, service_role;

grant select on all tables in schema public to authenticated;
grant all    on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;

-- Same rules for tables added by later migrations
alter default privileges in schema public grant select on tables to authenticated;
alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant usage, select on sequences to service_role;
