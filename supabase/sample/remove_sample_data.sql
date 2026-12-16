-- Removes everything load_sample_data.sql added. Real HubSpot data (IDs not
-- starting with "sample-") is not touched. Safe to run more than once.

begin;

delete from public.pending_writes where deal_id like 'sample-%';
delete from public.contracts where pandadoc_id like 'sample-%';
delete from public.deals     where hubspot_id  like 'sample-%';   -- also removes their tasks, activity, stage history, contact links
delete from public.contacts  where hubspot_id  like 'sample-%';
delete from public.companies where hubspot_id  like 'sample-%';
update public.team_members set hubspot_owner_id = null where hubspot_owner_id like 'sample-%';
delete from public.owners    where hubspot_owner_id like 'sample-%';

-- The sample's closed months (Jan–Mar 2027) were calculated from sample deals
delete from public.month_closes
  where (select sample_data from public.app_settings);

update public.app_settings set as_of = null, sample_data = false;

commit;
