# Build plan: Flagship Sales Dashboard (Rollout steps 2–3)

Dec 16, 2026 · Proposal for Meredith's review. No code written yet.

## Decisions (Dec 16, 2026)

1. **Vercel Pro** ($20/month) approved.
2. **Task due dates:** HubSpot's due date is the truth. Tasks whose SOP due date depends on an earlier event, with no sensible HubSpot date, show "waiting on [previous step]" and are not counted overdue.
3. **Task matching (updated with the Dec 16 PRD):** HubSpot task titles follow "Task name | Deal name". The dashboard matches on the text before " | " exactly against the SOP task names, and shows only that part. Meredith aligns the workflow task titles to the PRD table during the Rollout step 1 cleanup.
4. **Delayed tasks (Dec 16 PRD):** follow-up tasks that a workflow creates only after a delay show in the checklist greyed out as "Scheduled", with the date HubSpot will create them, so the whole stage is visible. Built in 2.6, since the dates come from HubSpot.

Working calls made while building 2.2 (Meredith can change any):

- **Goal to date** (Pacing tile) = the closed months' targets plus this month's target in proportion to the days gone by.
- **Year to date** uses each closed month's locked total plus this month's live total. Won deals with a close date after today don't count until that date.
- **New vs returning toggle** splits the revenue numbers (year to date and the monthly bars). Reactivated counts as Returning. Pacing always uses the full total, since both count toward the goal.
- **Limits and staleness** count the exact time passed: 3 days 18 hours is past a 3-day limit, and the card says "over 3 days". Calendar days, not business days.
- **"Not booked"** shows for the intro call in New Lead and for the proposal presentation in Scoping.
- **Tasks with no due date** show "waiting on" the task before them in the SOP order, and never count as overdue.
- **Win rate** counts a deal as "reached Proposal" if it was ever in Proposal or Negotiation.

Working calls made while building 2.4 (Meredith can change any):

- **Where the action bar sits:** beside the board on wide screens, above it on smaller ones. Stale deals are always at its top.
- **Next up** = tasks due from now through the end of the 3rd business day after today. Business days are Monday to Friday; holidays aren't skipped yet (open question). A task due earlier today is already in Overdue.
- **Filtering by person:** tasks by their owner; stale deals by who the flag goes to (Scoping also nudges Fady); gaps by the deal owner. Each person opens on their own list; "Everyone" shows all.
- **Gaps "no presentation booked by the end of Scoping"** fires once a Scoping deal is past the 5-day limit with no presentation booked (and for any Proposal or Negotiation deal without one).
- **Tasks with no active owner** (former staff, or someone not on the team) show under Gaps on their deal, and in Overdue / Next up as "No active owner", never in a person's list.
- **The action bar counts every open task on open deals,** including ones left open in an earlier stage; the card checklist shows only the current stage.

Working calls made while building 2.5 (Meredith can change any):

- **Opening a deal:** click its name on a card, in the action bar, or in the Closed Won / Lost columns. The page lives at `/deals/[HubSpot deal ID]`.
- **"Open in HubSpot"** needs the HubSpot account number (`HUBSPOT_PORTAL_ID` in Vercel, not secret). Until then, and for sample deals, the button shows "once connected".
- **Days waiting for signature** count from the PandaDoc sent date while the contract is Sent or Viewed.
- **A contract found in PandaDoc but not saved on the deal** shows as a warning with its link; the "save it" button comes with the edit buttons in 3.1.
- **Stage history** shows days spent in each stage; a closed stage the deal is still in shows a dash.
- **Next scheduled activity** = the earliest meeting, call or email logged in HubSpot with a date after today.

Working calls made while building 3.1 (Meredith can change any):

- **Every save goes HubSpot first.** The server checks the person is a signed-in team member, records the request in `pending_writes`, sends it to HubSpot, and only updates the dashboard's copy once HubSpot says yes. A refusal is recorded as failed and shown in red next to the button; nothing changes.
- **The dashboard's copy is written with the server's Supabase secret key** (`SUPABASE_SECRET_KEY` in Vercel only). Signed-in browsers can still only read. Without the key, buttons say saving isn't switched on yet.
- **Until 3.2, HubSpot is a stand-in** (`lib/hubspot/writer.ts`): it takes half a second and says yes. To see a failure, put `fail-test` in a link or a Log contact note.
- **Checkboxes** work both ways (tick to complete, untick to reopen), on the deal page and in the card checklist. "Completed by" is the person who ticked it.
- **Links** must be full `https://` addresses; an empty box removes the link. A contract found in PandaDoc can be saved with one click.
- **Log contact** takes a date (today or earlier) and a one-line note (up to 200 characters). Today's date records the current time; an earlier date records noon Central. It counts as hearing from the client, so it can clear a stale flag, but it never moves "last heard from the client" backwards.

Working calls made while building 2.7 (Meredith can change any):

- **Which documents count as contracts:** names with Master Service Agreement, MSA, SOW, Statement of Work or Agreement. NDAs and blank templates are left out.
- **Matching to a deal:** a Contract link on the deal that points at the document always wins. Otherwise the name is split on "|", "_" and dashes, the generic parts ("Flagship", "Master Service Agreement", month and year) are dropped, and what's left is compared with deal names, ignoring capitals, accents and punctuation. "Statement of Work_GG Soto" matches "GG Soto Performance Apparel". A document that fits no deal is kept but not shown. The PRD's naming ("Flagship | Master Service Agreement and SOW | [Client]") matches best.
- **Status** is PandaDoc's: draft, sent, viewed, completed; anything else (expired, declined, waiting for approval) shows as "other". A document deleted in PandaDoc is removed from the dashboard on the next check.
- **The schedule** is Vercel's (every 15 minutes, logged in `sync_runs` as "pandadoc"), not Supabase's, since Vercel Pro allows it.

Working calls made while building 2.6 and 3.2 (Meredith can change any):

- **HubSpot access is a service key**, not a private app: HubSpot no longer offers private apps on this account. Scopes: deals read/write, contacts read/write (also covers tasks, notes, calls and meetings), companies, owners, deal properties, sales email. Stored as `HUBSPOT_TOKEN` in Vercel only.
- **No webhooks.** Service keys can't receive them. Instead the dashboard asks HubSpot every minute what changed (deals, tasks, emails, calls, meetings, notes) and copies those deals, so cards move within about a minute. Every night at 2am Central it copies everything again and removes deals deleted in HubSpot. Both runs are logged in `sync_runs`. Vercel's scheduler calls them with `CRON_SECRET`.
- **Going live is one step:** the sync does nothing while the sample data is loaded. Running `remove_sample_data.sql` switches the dashboard to real data; the next minute's run copies all of HubSpot.
- **Team members are linked to HubSpot users by email**, on every sync.
- **Stage history** comes from HubSpot's history of the Deal Stage field, so Negotiation (which has no "date entered" field in HubSpot) is covered too.
- **"Follow up if no reply" is in two stages,** so a task belongs to the stage the deal was in when HubSpot created it.
- **Old-style task titles** (before the " | " format, e.g. "Draft contract/SOW:Trivergys") are matched to their SOP task by how the title starts (list in `lib/hubspot/map.ts`), and shown under the SOP name (Dec 18).
- **Every workflow step shows on the card (Dec 18).** A stage's workflow tasks that HubSpot never created for the deal (usually because the deal entered the stage before the workflow existed) show greyed out as "Not created in HubSpot", 2 hours after the stage change, and the deal gets a Gaps line. Tasks no workflow creates ("Send NDA through PandaDoc, if needed", the thank-you email, "Add Amount and deck link") are marked `in_workflow = false` (migration 0009) and show only once someone creates them.
- **Days to close (Dec 18 PRD):** from the deal's first entry into Scoping to Closed Won, for deals won in the last 6 months. Deals that never went through Scoping (add-ons, deals entered after they were won) are left out.
- **Deal page speed (Dec 18 PRD):** opens at once with a placeholder, reads everything from Supabase in one round trip, then reads that deal from HubSpot in the background (skipped if copied in the last 30 seconds) and redraws if anything changed.
- **Board width (Dec 18 PRD):** the five open stages share the screen width (each at least 11rem). Below 1536px wide the action bar becomes a slide-out panel opened by an "Actions" button (with the overdue count); on wider screens it stays beside the board.
- **No new/returning toggle (Dec 18 PRD):** replaced by two tiles: open pipeline split by Client type (Reactivated counts as returning; deals with no Client type listed apart) and returning-client revenue this year with a count of SOWs (each Closed Won deal is one SOW).
- **Stage probabilities (Dec 18 PRD):** stored on `stages.probability`, seeded with the PRD's values (Target 1%, New Lead 10%, Scoping 40%, Proposal 60%, Negotiation 80%) and copied from HubSpot's pipeline settings in the nightly sync. If HubSpot can't be read the last values stay. Weighted pipeline = Amount × probability, open New Business deals.
- **Forecast close month (Dec 18 PRD):** the date a deal entered its current stage plus the average days from that stage to Closed Won (New Business deals won in the last 6 months, counted from each deal's last entry into the stage before it was won). HubSpot's close date wins if set. An estimate already past counts in the current month; one after December counts toward next year and is listed as "not counted". A stage with no recent wins borrows the next later stage's average.
- **Forecast pacing:** contracted revenue so far plus the weighted forecast landing by Dec 31, vs. the year's goal. Shown beside contracted pacing; the monthly chart stacks the weighted forecast (orange) on contracted revenue (blue).
- **Average days in stage:** Scoping, Proposal and Negotiation listed as sales speed; Target and New Lead listed underneath, apart, under "Before the first call".
- **Admin role and settings page (Dec 18 PRD):** `team_members.role` can be admin, member or viewer. Meredith is the only admin: member rights plus `/settings` (others get "not found"). Saves are server actions that check the admin role through row-level security, then write with the secret key; settings stay in Supabase only, nothing goes to HubSpot. The page edits goals (per year, with optional hand-set monthly targets), stage limits, stale thresholds and who gets the stale flag, the stage task list (name, owner, due rule, creation delay, in workflow; new tasks go at the end of their stage; no deleting, untick "In workflow" instead), and who can sign in. An admin can't remove their own sign-in, admin access or email.
- **Hand-set monthly targets:** `goals.manual_targets` plus `monthly_targets` (year, month). When on, every month uses its own target and nothing rolls; the definition under pacing says so. Hand-set values are kept while switched off. If they don't add up to the goal the page says by how much, but still saves.
- **Year switch:** the dashboard shows one button per year that has a goal (`?year=2027`). Pacing, the monthly chart, forecast pacing and returning-client revenue follow the year shown; it opens on the current year. The action bar keeps the year when you change person or view.
- **Task names on the settings page must match HubSpot:** renaming a task here doesn't change the HubSpot workflow, so the page says to change both.
- **Audit trail (Dec 18 PRD):** `audit_log` gets one row per change saved from the dashboard: who (email and name), deal, field, old value, new value, time. Deal changes are logged only once HubSpot confirms them (failed saves stay in `pending_writes`); settings changes are logged field by field, only what changed. The settings page checks everything typed before saving any of it. The deal page shows "Changes made in the dashboard"; the settings page shows the last 50 settings changes.
- **"Last updated in dashboard by" in HubSpot:** a deal text field (`last_updated_in_dashboard_by`) set after every dashboard save, e.g. "Morgan, Fri, Dec 18, 11:20am: Task: Approve deck → Done". Chosen over a note per change so the deal's notes stay readable; HubSpot's property history keeps every past value. It's a second request after the save itself, so if it fails (as it will until the field exists), the save still counts.
- **Month close:** the nightly sync (2am Central) locks every month that has closed and isn't locked yet: its actual revenue and the target it had. The first run locks Jan–Nov 2026 at today's numbers, which Meredith checked against HubSpot on Dec 17.
- **Scheduled dates** = the day the deal entered the stage + the workflow delay (3 days for every follow-up: both "Follow up if no reply" tasks and "Follow up on signature"; confirmed by Meredith Dec 17, and the PRD's "3 or 5 days" is now "3 days". Stored in `task_templates.created_after_days`). Service keys can't read workflows, so if a delay changes in HubSpot, change it there too. If HubSpot hasn't created the task a day after its date, the workflow skipped it and it's no longer shown.
- **Cancelled meetings** are left out. Notes count as client contact only when logged with "Log contact".
- **Saves on real deals go to HubSpot** (3.2). Sample deals still use the stand-in.
- **Before the goal year starts** (no goal set for the current year), the revenue tiles show next year's goal, with "Starts January 1" in place of ahead/behind. A goal for the current year, if added to `goals`, takes over.

Still open (not blocking the build on sample data): questions 4–13 from the proposal (client-contact definition, Reactivated bucket, edits after a month locks, which close date, overshooting the goal, month-close timing, owner-less tasks in Gaps, task-completion webhooks, holidays, the auto-complete for "Add to HubSpot with lead source"). Defaults proposed in the chat are used until decided.

### Redesign, group A: layout and day/night mode (Dec 18, 2026)
- **Navigation bar on the left** on every signed-in page: Dashboard (`/`), Pipeline (`/pipeline`), Actions (`/actions`), and Settings for admins only. It is brand black in both modes. Signed-in pages live in `app/(app)/` and share one layout, so the bar stays put while the page changes.
- **Dashboard** shows the numbers only. **Pipeline** is the board at full width. A deal page counts as part of Pipeline in the menu.
- **Actions replaces the action bar and its slide-out drawer.** It opens on your own to-do list, grouped Overdue / Today / Next 7 days / Later / No due date yet, with tickable tasks. "Everyone" shows one list per person (PRD order). Stale deals and SOP gaps sit alongside. The old Overdue / Next up / By person / Gaps tabs are gone; the rules behind them stay in `lib/rules/actions.ts`.
- **Day and night mode.** The switch is at the bottom of the navigation bar. Before someone picks, it follows the computer's setting; the choice is then kept in a cookie for a year. Night mode is the brand's near-black: rather than rewriting every page, the grey scale is swapped for its opposites in `globals.css`, so all pages switch at once.
- **Brand colours (Dec 18, 2026, from the Flagship deck, slides 1–8):** near-black `#212021`, neutral greys, off-white `#f5f5f5`, white, and lime `#dffe40` as the accent (logo, current menu item, selected year and person). Lime is never text on white. Chart colours, in fixed order: lime, violet (lime's complement), teal, coral. Each has a day step and a night step (`--chart-1`…`--chart-4` in `globals.css`), all passing the dataviz colour check (contrast and colour blindness). The chart lime is darker than the brand lime so it isn't brighter than the other series and reads on white. Revenue charts: contracted = lime, forecast = violet.

### Redesign, group B: numbers and charts (Dec 18, 2026)
- **Short numbers:** `moneyShort` gives $3.50M (millions to two decimals), $821K, $950, used across the dashboard, board and Actions. Exact amounts (`money`) stay on the deal page, the settings page and the monthly chart's table. Headline numbers draw the "$" and "M" smaller, like the brand deck.
- **Definitions behind ⓘ:** each tile's definition moved from under the number to a pop-up on the ⓘ beside its title (hover, or tap/keyboard focus). Pure CSS, no script. The PRD was updated to match.
- **Pacing card:** three numbers only: Goal, Gap (goal minus contracted so far), and this month's target. "Ahead/behind goal to date" was dropped.
- **Forecast = Negotiation only:** `FORECAST_STAGES` in `lib/rules/forecast.ts`. Forecast pacing and the monthly chart's forecast both count only Negotiation deals, at weighted value (Amount × 80%). Open pipeline's weighted total still covers every open stage.
- **Dials:** win rate (target window 40–55%, scale 0–100%) and days to close (median, window 20–30 days, scale 0–60; the needle stops at 60 if it's slower). The window is drawn in chart colour 1, and the position is also written in words ("Above the 40%–55% target").
- **Monthly target:** one smooth line through each month's target, edge to edge (monotone curve, so it never overshoots a target), with a ring in the card colour where it crosses bars.

## Status

- **2.0 done (Dec 16, 2026):** live at https://flagship-sales-dashboard.vercel.app, Google sign-in working for Meredith. Supabase project `rwpkanfbyxtccncyqjit`, GitHub `FlagshipMP/flagship-sales-dashboard`, Vercel Pro auto-deploys from `main`.
- **2.1 built (Dec 16, 2026):** `supabase/sample/load_sample_data.sql` loads 35 made-up deals ("today" = Apr 15, 2027, stored in `app_settings.as_of`); `remove_sample_data.sql` takes them all out before HubSpot goes live. Every edge case is listed at the top of the load file.
- **2.1 loaded in Supabase (Dec 16, 2026).** The SQL Editor runs a file's steps separately, so the load file is one single block.
- **2.2 built (Dec 16, 2026):** revenue and pacing panel at the top of the dashboard, with a "Sample data" banner while sample data is loaded. Math in `lib/rules/` with automatic tests (`npm test`, 16 passing, incl. the PRD's Jan $300k → $400k example). On the sample: YTD $1,210,000, $171,025 behind goal to date, April target $404,444, open pipeline $1,040,000, win rate 77% (10 won, 3 lost).
- **2.3 built (Dec 16, 2026):** pipeline board under the revenue panel: five stage columns, longest-in-stage first, plus collapsed Closed Won / Closed Lost for this month. Cards show Amount, service type, intro call and presentation ("Not booked" when the stage needs it), days in stage (amber past the limit), days since the client (red when stale) and who it's waiting on, document badges, task progress with the next task, and a read-only checklist. A "Live" dot shows the page is listening; any change to deals, tasks, activity, contracts or stage history re-draws the page within about a second. Accepted Dec 16: Meredith moved Harbor & Hide to Proposal in Supabase and the card moved by itself.
- **2.4 built (Dec 16, 2026):** action bar beside the board: stale deals on top, then Overdue (with a count per person), Next up (3 business days, Fady first), By person, and Gaps. Filter by Everyone / Meredith / Fady / Morgan; each person opens on their own list. On the sample: 23 overdue tasks, 8 due next, 5 stale deals, 8 deals with gaps, matching every edge case listed in the sample file. 42 automatic tests.
- **2.5 built (Dec 16, 2026):** deal page at `/deals/[id]` with the header (stage, Amount, service, lead source, client type, owner, dates, limit and stale flags), Next step, the current stage's checklist plus earlier stages' completed tasks (who and when), Timeline (stage history and activity, newest first), Documents with the PandaDoc status and days waiting for signature, and Contacts with last contact dates. Deal names on cards, the action bar and the closed columns open it.
- **3.1 built (Dec 16, 2026):** task checkboxes (deal page and card checklist), editable deck / prep doc / contract / pre-read links, one-click save of a contract found in PandaDoc, and "Log contact", each with "Saving to HubSpot…" and a clear error. Saves go through a stand-in for HubSpot and are recorded in `pending_writes` (migration 0006). 52 automatic tests. Needs migration 0006 run and `SUPABASE_SECRET_KEY` added in Vercel.
- **3.1 accepted (Dec 16, 2026):** ticking a task on the live site saved.
- **2.6 and 3.2 built (Dec 17, 2026):** HubSpot sync (`lib/hubspot/`, `/api/sync/quick` every minute, `/api/sync/nightly`), real saves to HubSpot, "Scheduled" delayed tasks, and task matching on the text before " | ". Migration 0007 adds HubSpot's stage IDs, the workflow delays and the sync's progress note. 67 automatic tests, plus an end-to-end test of the sync against a pretend HubSpot. Needs: migration 0007 run, `CRON_SECRET` in Vercel, then `remove_sample_data.sql` to go live.
- **Live on real data (Dec 17, 2026):** sample data removed, sync running. 2026 goal of $4.2M added to `goals`; Meredith checked the 2026 numbers against HubSpot and they match.
- **HubSpot task cleanup (Dec 17, 2026):** 28 open old-style tasks on open deals renamed to "Task name | Deal name"; 27 from stages already passed, and all of De'Laija's leftovers, marked complete; her remaining 4 open-deal tasks moved to Morgan.
- **2.7 built (Dec 17, 2026):** PandaDoc connector (`lib/pandadoc/`, `/api/pandadoc/sync` every 15 minutes). 85 automatic tests, plus an end-to-end test against a pretend PandaDoc.
- **2.7 accepted (Dec 17, 2026):** Trivergys's contract shows as Viewed on the live site.
- **View-only sign-ins (Dec 17, 2026):** a `viewer` role (migration 0008) sees the whole dashboard with a "View only" badge, no checkboxes, link editing or Log contact, and the server refuses any save from it. Leo (Meredith's mentor, leo@servant.io) added as the first viewer. Google sign-in no longer limits the picker to flagship.agency; the access list still decides who gets in. Morgan is switched on by setting `can_sign_in` to true.
- **Access confirmed (Dec 17, 2026):** Meredith and Morgan sign in as members, Leo as a viewer.
- **Claude has direct Supabase access (Dec 18, 2026):** through Supabase's connector, approved by Meredith in the browser (no keys in chat). Claude runs SQL and migrations itself, still adding each migration as a numbered file, and tells Meredith before changing the live database.
- **Group 2 bugs fixed (Dec 18, 2026):** days to close, missing tasks on cards, deal page speed, board width. 89 automatic tests.
- **Group 3 metrics (Dec 18, 2026):** weighted pipeline, forecast by month and forecast pacing, new vs. returning tiles (toggle removed), annual goal on the pacing card, days in stage split. 94 automatic tests.
- **Group 4 settings (Dec 18, 2026):** admin role (Meredith), `/settings` page, goals per year with optional hand-set monthly targets, year switch on the dashboard. 98 automatic tests.
- **Group 5 audit trail (Dec 18, 2026):** `audit_log`, history on the deal and settings pages, "Last updated in dashboard by" written to HubSpot once Meredith creates the field, nightly month close. 100 automatic tests.
- **Redesign group A (Dec 18, 2026):** left navigation, separate Dashboard / Pipeline / Actions pages, Actions as a to-do list per person, day and night mode. 101 automatic tests.
- **Brand colours and redesign group B (Dec 18, 2026):** Flagship colours, short numbers, ⓘ definitions, Negotiation-only forecast, win rate and days-to-close dials, curved target line. 103 automatic tests.
- **Next:** Meredith's week of checking (Rollout step 4).

## The approach in one paragraph

We build the whole dashboard first against **realistic sample data** stored in Supabase, so you can click through the real board, tiles, action views and deal pages before HubSpot is connected. Everything that talks to HubSpot sits in one small "connector" part of the code that we add last, once the HubSpot private app and token exist. When it is plugged in, the sample data is swapped for real data and nothing else in the dashboard changes.

## Tools (the "stack")

| Piece | What it does | Why |
| --- | --- | --- |
| **Next.js** (with TypeScript) | The framework the web app is written in: pages, plus small server functions ("API routes") that receive webhooks and talk to HubSpot. | Made by Vercel, so it deploys there with no setup. The most common choice for this stack. |
| **Tailwind CSS** | Styling. | Fast to build a clean layout. |
| **Supabase Postgres** | The database: the copy of HubSpot data, plus the goal, task map and stage limits. | Already in place. |
| **Supabase Realtime** | Pushes database changes to every open browser. | This is what makes cards move within seconds. |
| **Supabase Auth** (Google sign-in) | Sign-in with an allowlist of three flagship.agency emails. | Built into Supabase; no extra service. |
| **Supabase scheduled jobs** (pg_cron) | Runs the 5-minute check, nightly resync and 15-minute PandaDoc check. | Vercel's own scheduler only runs once a day on the free plan. |
| **Vercel** | Hosts the app at a web address. Every push to GitHub redeploys it. | Same as the project status tracker. |
| **GitHub** | Stores the code and its history. | Same as the project status tracker. |

## Project structure

What the folders are for. You won't need to open most of these.

```
flagship-sales-dashboard/
├── app/                          ← the pages people see
│   ├── page.tsx                  ← main dashboard: tiles, board, action bar
│   ├── deals/[id]/page.tsx       ← one deal's detail page
│   ├── login/page.tsx            ← Google sign-in
│   └── api/                      ← server functions (no screen)
│       ├── hubspot/webhook/      ← HubSpot calls this when a deal changes   [needs token]
│       ├── sync/                 ← 5-minute check and nightly resync        [needs token]
│       ├── pandadoc/sync/        ← contract status check                    [needs PandaDoc key]
│       └── writes/               ← check off task, save link, log contact   [needs token]
├── components/                   ← reusable building blocks
│   ├── metrics/                  ← revenue tiles, monthly bars, pacing
│   ├── board/                    ← columns, deal cards, checklist pop-up
│   ├── actions/                  ← overdue, next up, by person, gaps, stale
│   └── deal/                     ← header, documents, contacts, tasks, timeline
├── lib/                          ← the logic, kept apart from the screens
│   ├── rules/                    ← pacing math, staleness, gaps, business days
│   ├── data/                     ← reads from Supabase
│   ├── hubspot/                  ← the HubSpot connector                    [needs token]
│   └── pandadoc/                 ← the PandaDoc connector                   [needs key]
├── supabase/
│   ├── migrations/               ← the table definitions, versioned
│   └── seed.sql                  ← sample deals, tasks and activity
├── tests/                        ← automatic checks on the math and rules
├── docs/                         ← PRD.md and this plan
└── .env.example                  ← list of secret names (never the secrets)
```

The `lib/rules` folder matters most for trust: the pacing formula, the "stale after" rules and the Gaps checks live there as plain functions with automatic tests, including the PRD's own example (January closes at $300,000 → Feb–Dec become $400,000 each).

## Supabase tables

Three kinds: **copies of HubSpot** (refreshed by sync, never edited by hand), **settings the dashboard owns** (the goal, task map, stage limits), and **housekeeping**.

### Copies of HubSpot

| Table | One row per | Key columns |
| --- | --- | --- |
| `deals` | deal (New Business and Nurture) | HubSpot ID, name, pipeline, stage, amount, service type, lead source, client type, owner, created date, close date, expected close date, proposal deck link, proposal content doc, contract link, pre-read link, date entered current stage, last heard from client, last Flagship outreach |
| `deal_stage_history` | deal × stage it passed through | stage, date entered, date left, days spent. Feeds "average days in each stage" and the timeline. |
| `tasks` | HubSpot task on a deal | HubSpot ID, deal, title, which SOP task it matches, assigned person, due date, open/done, completed at, completed by |
| `activities` | logged email, call, meeting or note | deal, type, direction (from client / from Flagship), date, meeting type (intro discovery call / proposal presentation), scheduled time, one-line summary |
| `contacts` | contact | name, title, email, last contact date |
| `deal_contacts` | deal × contact link | — |
| `companies` | company | name, domain |
| `owners` | HubSpot user | HubSpot owner ID, name, email, active or not |
| `contracts` | PandaDoc document | name, status (draft/sent/viewed/completed), sent date, completed date, link, matched deal |

### Settings the dashboard owns

| Table | Holds |
| --- | --- |
| `team_members` | Meredith, Fady, Morgan (and later Patrick, Celeste, Tierra, Bek): name, email, role, HubSpot owner ID, allowed to sign in yes/no. This is also the sign-in allowlist. |
| `goals` | each year's goal (2026 → $4,200,000, 2027 → $4,700,000) and whether it uses hand-set monthly targets. |
| `monthly_targets` | hand-set target per year and month, used when the year's goal has them switched on. |
| `stages` | each New Business stage in order, its stage limit (New Lead 7, Scoping 5, Proposal 5, Negotiation 10, Target none), stale-after days, who gets the stale flag, and its win probability (copied from HubSpot nightly). |
| `task_templates` | the 23 SOP tasks from the PRD: stage, order, title, role (Morgan → deal owner, Fady, Meredith), due rule. |
| `month_closes` | one row per closed month: actual revenue locked in, and the target that month had. Written by the nightly sync (2am Central) after the month ends. |
| `audit_log` | every change saved from the dashboard: who, deal, field, old and new value, when. |

### Housekeeping

| Table | Holds |
| --- | --- |
| `sync_runs` | each sync: when, what kind, how many records, any error. So "is the data fresh?" always has an answer. |
| `pending_writes` | (step 3) each check-off, link save or contact log: sent → confirmed by HubSpot, or failed with the reason. |

The metrics (year to date, pacing, win rate, days to close and so on) are **calculated by the database from these tables**, not stored, so they can't drift from the deals underneath.

## Build plan

Each milestone ends with something you can open in a browser and check. ✅ = can be built now. 🔒 = waits for the HubSpot token (or PandaDoc key).

### Step 2: the read-only dashboard

| # | Milestone | You can check | Needs |
| --- | --- | --- | --- |
| 2.0 ✔ Done Dec 16 | **Foundation.** Create the app, connect GitHub → Vercel → Supabase, create the tables, Google sign-in with the allowlist. | Visit the web address, sign in with your flagship.agency Google account; a non-allowlisted account is turned away. | ✅ You: 20 min to set up a Google sign-in key (I'll walk you through it), and paste Supabase keys into Vercel. |
| 2.1 ✔ | **Sample data.** 35 made-up deals spread across stages, with tasks, activity, contacts and a few closed-won deals in early 2027 months, built to hit every edge case (stale deals, missing links, overdue tasks, non-Figma deck link, no contact). | Browse the tables in Supabase. | ✅ |
| 2.2 ✔ | **Revenue and pacing tiles.** All nine metrics with their definitions printed word for word, the monthly bars, the rolling target and the new/returning toggle. | Numbers match a hand calculation from the sample data; the automatic tests pass. | ✅ |
| 2.3 ✔ | **Pipeline board.** Five columns plus collapsed Closed Won / Closed Lost; cards with everything in the PRD; checklist pop-up (read-only for now); live updates. | Change a sample deal's stage in Supabase and watch the card move within seconds. | ✅ |
| 2.4 ✔ | **Action bar.** Overdue, Next up, By person, Gaps, Stale; filter by person; each user opens on their own list. | Each sample edge case shows up in the right view. | ✅ |
| 2.5 ✔ | **Deal detail page.** Header, documents (with contract status), contacts, tasks, timeline, next step. | Click any card. | ✅ |
| 2.6 ✔ | **HubSpot connector, read side.** Pull deals, tasks, activity, contacts, stage history; 1-minute check for changes; nightly resync. Sample data removed. | Board matches HubSpot. | ✅ |
| 2.7 ✔ | **PandaDoc connector.** Contract status every 15 minutes, automatic name match. | Contract blocks show real status. | ✅ PandaDoc API key (added Dec 17) |

### Step 3: write-back

| # | Milestone | You can check | Needs |
| --- | --- | --- | --- |
| 3.1 ✔ | **The buttons and forms.** Task checkboxes, editable link fields, "Log contact" (date + one-line note), with a "saving…" state and a clear error if a save fails. Wired to a stand-in that pretends to be HubSpot. | Click through every write action on sample data. | ✅ |
| 3.2 ✔ | **Real HubSpot writes.** Complete task, update deal link fields, create deal note. The board updates when HubSpot confirms. | Do each action, then see it in HubSpot. | ✅ |

**Where we stop for now: after 2.5 and 3.1.** That is the whole dashboard, clickable, on sample data, with no HubSpot access. 2.6, 2.7 and 3.2 follow once the private app exists.

## What you'll need to do (non-code)

1. **Before 2.0:** confirm the Vercel plan (see question 1 in the chat), and give me the name you want for the GitHub repository.
2. **During 2.0:** create a Google sign-in key in Google Cloud Console. I'll give click-by-click steps.
3. **Before 2.6:** Rollout step 1 (HubSpot cleanup) and creating the private app together.
4. **For the audit trail:** create the HubSpot deal property "Last updated in dashboard by" (single-line text, internal name `last_updated_in_dashboard_by`).
