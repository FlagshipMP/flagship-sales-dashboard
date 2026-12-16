-- ─────────────────────────────────────────────────────────────
-- SAMPLE DATA: made-up deals for building and checking the dashboard
-- before HubSpot is connected. Every row's ID starts with "sample-".
--
-- "Today" in the sample is Thursday, April 15, 2027, 10:00 Central
-- (stored in app_settings.as_of). Jan–Mar 2027 are closed months.
--
-- Run once in the Supabase SQL Editor. Remove with remove_sample_data.sql.
--
-- Edge cases built in, so every dashboard view has something to show:
--   Revenue  Jan $300k (the PRD's example) → Feb–Dec targets $400k;
--            Feb $450k, Mar $310k, Apr so far $150k; new/returning/reactivated mix
--   Amber    Quarry Climbing (New Lead 13d), Kestrel Coffee (Scoping 10d),
--            Lumen Lighting (Proposal 7d), Ironwood Builders (Negotiation 16d)
--   Stale    Saffron Street (New Lead, 7d), Kestrel Coffee (Scoping, 9d → nudge Fady),
--            Lumen Lighting (Proposal, 6d), Pinecrest Realty (Proposal, 4d, waiting on Flagship),
--            Ironwood Builders (Negotiation, 7d → Meredith)
--   Gaps     Graywolf Cycles (no lead source), Saffron Street (no intro call booked),
--            Kestrel Coffee (no proposal presentation, past Scoping limit),
--            Lumen Lighting (no Amount), Sweetgrass Body (deck link not Figma),
--            Pinecrest Realty (no contact), Ironwood & Cobalt (no contract link),
--            Cobalt Fitness (task owned by former staff)
--   Overdue  Fady's proposal content (Kestrel), contract follow-up (Wildflower),
--            contract draft (Ironwood), intro booking (Saffron), and more
--   PandaDoc Wildflower contract viewed, waiting on signature;
--            Ironwood draft auto-matched but the Contract link field is empty
-- ─────────────────────────────────────────────────────────────

-- The whole load is one statement, so it either all goes in or nothing does,
-- however the SQL Editor sends it.
do $load$
begin
perform set_config('timezone', 'America/Chicago', true);

-- Stop if sample data is already loaded
if exists (select 1 from public.deals where hubspot_id like 'sample-%') then
  raise exception 'Sample data is already loaded. Run remove_sample_data.sql first if you want to reload it.';
end if;

-- Clear anything left over from an earlier attempt that stopped partway
delete from public.contracts where pandadoc_id like 'sample-%';
delete from public.contacts where hubspot_id like 'sample-%';
delete from public.companies where hubspot_id like 'sample-%';
update public.team_members set hubspot_owner_id = null where hubspot_owner_id like 'sample-%';
delete from public.owners where hubspot_owner_id like 'sample-%';

update public.app_settings set as_of = '2027-04-15 10:00', sample_data = true;

-- People (HubSpot users)
insert into public.owners (hubspot_owner_id, first_name, last_name, email, active) values
  ('sample-owner-meredith', 'Meredith', '(sample)', 'meredith@flagship.agency', true),
  ('sample-owner-fady',     'Fady',     '(sample)', 'fady@flagship.agency',     true),
  ('sample-owner-morgan',   'Morgan',   '(sample)', 'morgan@flagship.agency',   true),
  ('sample-owner-delaija',  'De''Laija','(sample)', null,                       false);  -- former staff

update public.team_members set hubspot_owner_id = 'sample-owner-' || slug
  where slug in ('meredith', 'fady', 'morgan');

-- The deals. Short codes: deck 'figma' / 'site' (a non-Figma link); doc, contract, pre-read 'y' = has a link.
create temp table s (
  id text, name text, pipeline text, stage text, reached text, amount numeric,
  service text, lead text, ctype text,
  created timestamptz, stage_entered timestamptz, close_date timestamptz,
  client_at timestamptz, outreach_at timestamptz, intro_at timestamptz, pres_at timestamptz,
  deck text, doc text, contract text, preread text, contract_sent timestamptz,
  done_n int, ncontacts int
) on commit drop;

insert into s values
-- Closed Won (reached = last open stage before closing)
('w01','Brightwater Skincare','new_business','closed_won','negotiation',180000,'Brand identity','Referral','new','2026-11-20 09:00',null,'2027-01-12 15:00',null,null,'2026-11-24 10:00','2026-12-10 13:00','figma','y','y','y',null,0,2),
('w02','Oakline Furniture','new_business','closed_won','negotiation',120000,'Packaging','Existing client','returning','2026-12-15 09:00',null,'2027-01-26 11:00',null,null,'2026-12-18 10:00','2027-01-08 13:00','figma','y','y',null,null,0,1),
('w03','Halcyon Tea Co.','new_business','closed_won','negotiation',200000,'Brand identity','Inbound website','new','2026-12-01 09:00',null,'2027-02-05 14:00',null,null,'2026-12-07 11:00','2027-01-14 13:00','figma','y','y','y',null,0,1),
('w04','Marigold Pet','new_business','closed_won','negotiation',150000,'Campaign','Existing client','returning','2027-01-05 09:00',null,'2027-02-18 16:00',null,null,'2027-01-08 10:00','2027-01-28 14:00','figma','y','y',null,null,0,1),
('w05','Northpeak Outdoor','new_business','closed_won','negotiation',100000,'Website','Event','new','2027-01-04 09:00',null,'2027-02-24 12:00',null,null,'2027-01-11 10:00','2027-02-03 13:00','figma','y','y','y',null,0,1),
('w06','Copperleaf Wellness','new_business','closed_won','negotiation',190000,'Brand identity','Referral','new','2027-01-18 09:00',null,'2027-03-10 15:00',null,null,'2027-01-22 10:00','2027-02-17 13:00','figma','y','y','y',null,0,1),
('w07','Juniper & Vale','new_business','closed_won','negotiation',120000,'Packaging','Outbound','reactivated','2027-02-08 09:00',null,'2027-03-29 11:00',null,null,'2027-02-12 10:00','2027-03-05 14:00','figma','y','y',null,null,0,1),
('w08','Tidewater Spirits','new_business','closed_won','negotiation',150000,'Packaging','Referral','new','2027-02-22 09:00',null,'2027-04-06 15:00',null,null,'2027-02-26 11:00','2027-03-18 13:00','figma','y','y','y',null,0,1),
('w09','Fernhill Bakery','new_business','closed_won','negotiation',90000,'Website','Inbound website','new','2026-09-28 09:00',null,'2026-11-18 14:00',null,null,'2026-10-02 10:00','2026-10-23 13:00','figma','y','y',null,null,0,1),
('w10','Solstice Swim','new_business','closed_won','negotiation',140000,'Campaign','Existing client','returning','2026-10-20 09:00',null,'2026-12-09 11:00',null,null,'2026-10-23 10:00','2026-11-12 13:00','figma','y','y',null,null,0,1),
-- Closed Lost
('l01','Ridgeway Coffee','new_business','closed_lost','proposal',160000,'Brand identity','Event','new','2026-12-02 09:00',null,'2027-02-12 10:00',null,null,'2026-12-08 10:00','2027-01-20 13:00','figma','y',null,null,null,0,1),
('l02','Petal & Post','new_business','closed_lost','negotiation',210000,'Packaging','Referral','new','2027-01-12 09:00',null,'2027-03-18 16:00',null,null,'2027-01-15 10:00','2027-02-10 13:00','figma','y','y',null,null,0,1),
('l03','Bluebird Baby','new_business','closed_lost','proposal',80000,'Website','Inbound website','new','2026-10-05 09:00',null,'2026-12-15 12:00',null,null,'2026-10-09 10:00','2026-11-05 13:00','figma','y',null,null,null,0,1),
('l04','Cinder Candle Co.','new_business','closed_lost','scoping',null,'Packaging','Outbound','new','2026-12-10 09:00',null,'2027-01-20 09:30',null,null,'2026-12-14 10:00',null,null,null,null,null,null,0,1),
-- Target
('t01','Aster Ceramics','new_business','target',null,null,'Brand identity','Event','new','2027-03-30 09:00','2027-03-30 09:00',null,'2027-03-30 11:00','2027-04-01 10:00',null,null,null,null,null,null,null,2,1),
('t02','Graywolf Cycles','new_business','target',null,null,'Website',null,'new','2027-04-12 09:00','2027-04-12 09:00',null,'2027-04-12 10:30',null,null,null,null,null,null,null,null,0,1),
('t03','Lark Stationery','new_business','target',null,null,'Packaging','Referral','returning','2027-01-10 09:00','2027-01-10 09:00',null,'2027-01-10 14:00','2027-03-15 10:00',null,null,null,null,null,null,null,3,1),
-- New Lead
('n01','Meadowlark Dental','new_business','new_lead',null,null,'Website','Inbound website','new','2027-04-09 09:00','2027-04-13 09:00',null,'2027-04-14 09:12','2027-04-13 15:00','2027-04-20 10:00',null,null,null,null,null,null,2,1),
('n02','Quarry Climbing','new_business','new_lead',null,null,'Brand identity','Event','new','2027-03-29 09:00','2027-04-02 09:00',null,'2027-04-12 16:20','2027-04-14 11:00','2027-04-16 14:00',null,null,null,null,'y',null,3,1),
('n03','Saffron Street Foods','new_business','new_lead',null,null,'Packaging','Outbound','new','2027-04-06 09:00','2027-04-08 09:00',null,'2027-04-08 13:45','2027-04-13 10:00',null,null,null,null,null,null,null,0,1),
('n04','Verdant Home','new_business','new_lead',null,null,'Brand identity','Referral','new','2027-04-07 09:00','2027-04-10 09:00',null,'2027-04-14 12:30','2027-04-14 15:00','2027-04-19 11:00',null,null,null,null,'y',null,3,1),
-- Scoping
('s01','Harbor & Hide','new_business','scoping',null,null,'Brand identity','Referral','new','2027-03-25 09:00','2027-04-12 09:00',null,'2027-04-14 10:05','2027-04-13 16:00','2027-04-09 10:00','2027-04-21 13:00',null,'y',null,'y',null,3,2),
('s02','Kestrel Coffee Roasters','new_business','scoping',null,null,'Packaging','Inbound website','new','2027-03-20 09:00','2027-04-05 09:00',null,'2027-04-06 11:30','2027-04-09 10:00','2027-04-02 10:00',null,null,null,null,'y',null,2,1),
('s03','Opal Jewelry','new_business','scoping',null,null,'Campaign','Existing client','returning','2027-03-31 09:00','2027-04-13 09:00',null,'2027-04-14 15:40','2027-04-14 16:00','2027-04-12 11:00',null,null,null,null,'y',null,1,1),
('s04','Riverbend Wines','new_business','scoping',null,null,'Packaging','Event','new','2027-03-26 09:00','2027-04-09 09:00',null,'2027-04-13 09:50','2027-04-14 10:00','2027-04-06 10:00','2027-04-19 15:00',null,'y',null,'y',null,4,1),
-- Proposal
('p01','Glasshouse Studio','new_business','proposal',null,175000,'Website','Referral','new','2027-03-10 09:00','2027-04-12 09:00',null,'2027-04-14 13:00','2027-04-14 16:30','2027-03-16 10:00','2027-04-13 13:00','figma','y',null,'y',null,1,1),
('p02','Lumen Lighting','new_business','proposal',null,null,'Brand identity','Inbound website','new','2027-03-05 09:00','2027-04-08 09:00',null,'2027-04-09 10:10','2027-04-14 09:00','2027-03-11 10:00','2027-04-07 13:00','figma','y',null,'y',null,3,1),
('p03','Sweetgrass Body','new_business','proposal',null,95000,'Packaging','Outbound','new','2027-03-15 09:00','2027-04-11 09:00',null,'2027-04-13 14:15','2027-04-13 10:00','2027-03-19 10:00','2027-04-12 13:00','site','y',null,'y',null,2,1),
('p04','Pinecrest Realty','new_business','proposal',null,130000,'Website','Event','new','2027-03-12 09:00','2027-04-10 09:00',null,'2027-04-11 15:30','2027-04-10 11:00','2027-03-17 10:00','2027-04-09 13:00','figma','y',null,null,null,1,0),
-- Negotiation
('g01','Wildflower Kombucha','new_business','negotiation',null,220000,'Brand identity','Referral','new','2027-02-20 09:00','2027-04-05 09:00',null,'2027-04-13 11:20','2027-04-12 10:00','2027-02-25 10:00','2027-03-25 13:00','figma','y','y','y','2027-04-09 16:00',3,2),
('g02','Ironwood Builders','new_business','negotiation',null,260000,'Website','Outbound','new','2027-02-15 09:00','2027-03-30 09:00',null,'2027-04-08 14:00','2027-04-07 10:00','2027-02-19 10:00','2027-03-17 13:00','figma','y',null,'y',null,1,1),
('g03','Cobalt Fitness','new_business','negotiation',null,160000,'Campaign','Existing client','returning','2027-03-01 09:00','2027-04-12 09:00',null,'2027-04-14 10:45','2027-04-13 15:00','2027-03-05 10:00','2027-04-01 13:00','figma','y',null,null,null,1,1),
-- Nurture pipeline (counted only)
('u01','Evergreen Goods','nurture',null,null,null,'Brand identity','Referral','new','2026-08-14 09:00',null,null,'2026-12-02 10:00',null,null,null,null,null,null,null,null,0,1),
('u02','Hollow Oak Co.','nurture',null,null,null,'Website','Event','new','2026-11-02 09:00',null,null,'2027-01-15 10:00',null,null,null,null,null,null,null,null,0,1),
('u03','Sundial Studio','nurture',null,null,null,'Packaging','Existing client','returning','2027-01-27 09:00',null,null,'2027-02-20 10:00',null,null,null,null,null,null,null,null,0,1);

-- Closed deals: last heard from the client the day before closing; Flagship's last outreach on closing day
update s set client_at = close_date - interval '1 day', outreach_at = close_date
  where stage in ('closed_won', 'closed_lost');

alter table s add column path_top text;   -- last open stage the deal reached
update s set path_top = case when stage = 'closed_won' then 'negotiation'
                             when stage = 'closed_lost' then reached
                             else stage end
  where pipeline = 'new_business';

-- Companies
insert into public.companies (hubspot_id, name, domain)
select 'sample-co-' || id, name,
       lower(regexp_replace(name, '[^A-Za-z]+', '', 'g')) || '.example'
from s;

-- Deals (stage_entered_at filled in after stage history)
insert into public.deals (
  hubspot_id, name, pipeline, stage, amount, service_type, lead_source, client_type,
  owner_hubspot_id, company_hubspot_id, created_at_hs, close_date,
  proposal_deck_url, proposal_content_doc_url, contract_url, pre_read_url,
  last_client_contact_at, last_outreach_at, hubspot_updated_at)
select 'sample-' || id, name, pipeline, stage, amount, service, lead, ctype,
       'sample-owner-morgan', 'sample-co-' || id, created,
       coalesce(close_date, case when stage <> 'target' then stage_entered + interval '30 days' end),
       case deck when 'figma' then 'https://www.figma.com/deck/sample-' || id
                 when 'site'  then 'https://flagship.agency/proposals/sample-' || id end,
       case when doc      = 'y' then 'https://docs.google.com/document/d/sample-content-' || id end,
       case when contract = 'y' then 'https://app.pandadoc.com/a/#/documents/sample-' || id end,
       case when preread  = 'y' then 'https://docs.google.com/document/d/sample-preread-' || id end,
       client_at, outreach_at, '2027-04-15 09:00'
from s;

-- Stage history: from Target through the stage reached, spread evenly from created date
-- to the current stage (open deals) or the close date (closed deals)
insert into public.deal_stage_history (deal_id, stage, entered_at, exited_at)
with path as (
  select s.id, st.key, st.sort_order, s.created,
         coalesce(s.stage_entered, s.close_date) as final,
         row_number() over (partition by s.id order by st.sort_order) as k,
         count(*)     over (partition by s.id) as n
  from s
  join public.stages top on top.key = s.path_top
  join public.stages st  on (st.is_open and st.sort_order <= top.sort_order) or st.key = s.stage
  where s.pipeline = 'new_business'
), dated as (
  select id, key, sort_order,
         case when n = 1 then created
              else created + (final - created) * ((k - 1)::float8 / (n - 1)) end as entered_at
  from path
)
select 'sample-' || id, key, entered_at,
       lead(entered_at) over (partition by id order by sort_order)
from dated;

update public.deals d set stage_entered_at = h.entered_at
from public.deal_stage_history h
where h.deal_id = d.hubspot_id and h.stage = d.stage and h.exited_at is null
  and d.hubspot_id like 'sample-%';

-- Contacts (one or two per deal; Pinecrest Realty has none)
create temp table c on commit drop as
select s.id as deal, k,
       (array['Ava','Ben','Chloe','Dev','Elena','Felix','Grace','Hugo','Iris','Jonah','Kira','Leo','Maya','Nico','Olive','Priya','Quinn','Rosa','Sam','Tess'])
         [1 + ((row_number() over (order by s.id, k)) * 7 + k) % 20] as first_name,
       (array['Adler','Brooks','Castillo','Dunn','Ellis','Fischer','Gupta','Hale','Ibarra','Jensen','Kowalski','Lindqvist','Moreau','Nakamura','Okafor','Price','Reyes','Sato','Thorne','Vance'])
         [1 + ((row_number() over (order by s.id, k)) * 11 + k * 3) % 20] as last_name,
       (array['Founder & CEO','Head of Marketing','Brand Director','COO','VP Marketing'])
         [1 + ((row_number() over (order by s.id, k)) + k) % 5] as title,
       s.client_at, s.name
from s cross join lateral generate_series(1, s.ncontacts) k;

insert into public.contacts (hubspot_id, first_name, last_name, title, email, last_contacted_at)
select 'sample-ct-' || deal || '-' || k, first_name, last_name, title,
       lower(first_name) || '@' || lower(regexp_replace(name, '[^A-Za-z]+', '', 'g')) || '.example',
       case when k = 1 then client_at else client_at - interval '9 days' end
from c;

insert into public.deal_contacts (deal_id, contact_id)
select 'sample-' || deal, 'sample-ct-' || deal || '-' || k from c;

-- Activity: last client email, last Flagship email, intro call, proposal presentation
insert into public.activities (hubspot_id, deal_id, type, direction, occurred_at, meeting_type, summary)
select 'sample-act-' || id || '-in', 'sample-' || id, 'email', 'from_client', client_at, null,
       'Reply from client'
from s where client_at is not null
union all
select 'sample-act-' || id || '-out', 'sample-' || id, 'email', 'from_flagship', outreach_at, null,
       'Follow-up from Flagship'
from s where outreach_at is not null
union all
select 'sample-act-' || id || '-intro', 'sample-' || id, 'meeting', 'unknown', intro_at, 'intro_discovery_call',
       'Intro discovery call (60 min)'
from s where intro_at is not null
union all
select 'sample-act-' || id || '-pres', 'sample-' || id, 'meeting', 'unknown', pres_at, 'proposal_presentation',
       'Proposal presentation'
from s where pres_at is not null;

-- Stage tasks: every SOP task for each stage the deal has been in. Earlier stages are done;
-- in the current stage the first done_n tasks are done. Due dates follow the SOP where a date
-- can be worked out, otherwise left blank ("waiting on the step before").
insert into public.tasks (hubspot_id, deal_id, template_id, title, owner_hubspot_id, due_at,
                          status, completed_at, completed_by_hubspot_id, created_at_hs)
with t as (
  select s.id, s.stage, s.done_n, s.intro_at, s.pres_at, s.contract_sent, s.close_date,
         tt.id as template_id, tt.title, tt.assignee, tt.due_rule, tt.sort_order as task_order,
         ts.sort_order as task_stage_order, top.sort_order as top_order, h.entered_at
  from s
  join public.stages top on top.key = s.path_top
  join public.task_templates tt on true
  join public.stages ts on ts.key = tt.stage and ts.sort_order <= top.sort_order
  join public.deal_stage_history h on h.deal_id = 'sample-' || s.id and h.stage = tt.stage
  where s.pipeline = 'new_business'
), due as (
  select t.*,
    case due_rule
      when 'Same day' then date_trunc('day', entered_at) + interval '17 hours'
      when '1 day'    then date_trunc('day', entered_at) + interval '1 day 17 hours'
      when '2 days'   then date_trunc('day', entered_at) + interval '2 days 17 hours'
      when '48 hours' then entered_at + interval '48 hours'
      when '3 days'   then date_trunc('day', entered_at) + interval '3 days 17 hours'
      when 'Before the call' then intro_at
      when '1 day after call' then date_trunc('day', intro_at) + interval '1 day 17 hours'
      when 'Within 5 business days of intro discovery call' then date_trunc('day', intro_at) + interval '7 days 17 hours'
      when 'Scheduled date' then pres_at
      when '1 day after walkthrough' then date_trunc('day', pres_at) + interval '1 day 17 hours'
      when '3 days after sending' then date_trunc('day', contract_sent) + interval '3 days 17 hours'
    end as due_at,
    (stage in ('closed_won', 'closed_lost') or task_stage_order < top_order or task_order <= done_n) as is_done
  from t
)
select 'sample-task-' || id || '-' || template_id, 'sample-' || id, template_id, title,
       case when id = 'g03' and title like 'Draft contract%' then 'sample-owner-delaija'
            when assignee = 'fady'     then 'sample-owner-fady'
            when assignee = 'meredith' then 'sample-owner-meredith'
            else 'sample-owner-morgan' end as owner,
       due_at,
       case when is_done then 'done' else 'open' end,
       case when is_done then least(coalesce(due_at, entered_at + interval '1 day'),
                                    coalesce(close_date, '2027-04-15 09:00')) end,
       case when is_done then case when assignee = 'fady' then 'sample-owner-fady'
                                   when assignee = 'meredith' then 'sample-owner-meredith'
                                   else 'sample-owner-morgan' end end,
       entered_at
from due;

-- PandaDoc contracts
insert into public.contracts (pandadoc_id, deal_id, name, status, sent_at, completed_at, url)
select 'sample-pd-' || id, 'sample-' || id,
       'Flagship | Master Service Agreement and SOW | ' || name,
       case when stage = 'closed_won' then 'completed' when id = 'g01' then 'viewed' else 'draft' end,
       case when stage = 'closed_won' then close_date - interval '4 days' when id = 'g01' then contract_sent end,
       case when stage = 'closed_won' then close_date end,
       'https://app.pandadoc.com/a/#/documents/sample-' || id
from s
where stage = 'closed_won' or id in ('g01', 'g02');   -- g02: matched by name, Contract link field still empty

-- Closed months, locked with the rolling-target rule:
-- target = (goal − revenue in earlier closed months) ÷ months left, that month included
insert into public.month_closes (month, actual, target, closed_at)
with m as (
  select gs::date as month,
         coalesce((select sum(amount) from public.deals
                   where hubspot_id like 'sample-%' and stage = 'closed_won' and pipeline = 'new_business'
                     and date_trunc('month', close_date) = gs), 0) as actual
  from generate_series('2027-01-01'::timestamptz, '2027-03-01', interval '1 month') gs
), r as (
  select month, actual,
         coalesce(sum(actual) over (order by month rows between unbounded preceding and 1 preceding), 0) as before,
         13 - extract(month from month)::int as months_left
  from m
)
select month, actual,
       round((4700000 - before) / months_left, 2),
       (month + interval '1 month')::timestamptz
from r;

end
$load$;

-- Quick check (optional): deals per stage
-- select pipeline, stage, count(*), sum(amount) from deals group by 1, 2 order by 1, 2;
