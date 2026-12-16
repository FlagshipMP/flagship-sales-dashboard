@AGENTS.md

# Project notes

- Product spec: docs/PRD.md. Build plan, milestones and decisions: docs/BUILD_PLAN.md. Keep BUILD_PLAN.md's Decisions section current.
- Meredith (owner) is not an engineer: explain in plain language, make the technical calls.
- Until the HubSpot private app exists, build against sample data only; keep all HubSpot code in lib/hubspot/.
- Next.js 16 with `cacheComponents` deliberately off (every page is private and live). Auth gate is `proxy.ts` (formerly middleware) plus `lib/auth.ts` and Supabase row-level security via `public.is_team_member()`.
- Browser clients only read. All writes go through server code (HubSpot first, then Supabase).
- Schema changes: add a new numbered file in supabase/migrations/, never edit one that has been run.
