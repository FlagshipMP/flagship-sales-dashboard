-- Fady's and Morgan's emails. They stay switched off (can_sign_in = false)
-- until Rollout step 5, when Meredith turns them on.
update public.team_members set email = 'fady@flagship.agency'   where slug = 'fady';
update public.team_members set email = 'morgan@flagship.agency' where slug = 'morgan';
