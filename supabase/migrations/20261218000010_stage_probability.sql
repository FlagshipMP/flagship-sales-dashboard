-- Each stage's win probability, for the weighted pipeline and forecast.
-- Starts at the PRD's values; the nightly sync copies HubSpot's pipeline
-- settings over these, so HubSpot stays the source of truth.
alter table public.stages
  add column probability numeric check (probability between 0 and 1);

update public.stages set probability = case key
  when 'target' then 0.01
  when 'new_lead' then 0.10
  when 'scoping' then 0.40
  when 'proposal' then 0.60
  when 'negotiation' then 0.80
  when 'closed_won' then 1
  when 'closed_lost' then 0
end;
