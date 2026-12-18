# PRD: Flagship Sales Dashboard

Dec 16, 2026 · @Meredith

## Overview

Flagship needs one live view that shows how sales are pacing against the $4.7M 2027 goal, where every deal stands, and who owes the next step. Today that picture is split across HubSpot, Figma, Google Docs, PandaDoc and email. Tasks go to the deal owner, so deals owned by former staff or by no one drop their tasks, and nothing flags a prospect who has gone quiet.

**Goals**

- Show contracted revenue and pacing against each year’s goal: $4.2M for 2026 and $4.7M for 2027. Each year’s goal is spread evenly across its months (for 2027, $391,667 a month to start), with the monthly target recalculated each time a month closes.
- Show every open New Business deal on a pipeline board that updates within seconds of a change in HubSpot.
- Assign each stage task to the role responsible (Morgan, Fady or Meredith), not to the deal owner.
- Make it obvious what is overdue, what is next, and which prospects have gone stale.
- Give each deal one page with its HubSpot details and links to the Figma proposal, Fady's prep doc and the PandaDoc contract.

**Users**

| User | Use | Access in v1 |
| --- | --- | --- |
| Meredith (VP of Ops) | Pacing, contracts, owner of the tool | Full |
| Fady (Founder) | Pipeline health, his approvals and calls | Full |
| Morgan (Executive Assistant) | Daily task list, follow-ups, deck builds | Full |
| Patrick (Executive Creative Director) | Upcoming proposals and walkthroughs | Phase 2 |
| Celeste, Tierra, Bek (project managers) | Returning-client deals they own | Phase 2 |

**Success measures**

- No open deal goes more than 3 days (Proposal, Negotiation) or 5 days (New Lead, Scoping) without contact and without a flag on the dashboard.
- Every deal past Scoping has a proposal deck link, and every deal in Negotiation has a contract link.
- The weekly biz dev update and Monday pipeline review run from the dashboard, not from HubSpot exports.

## Scope

v1 reads from HubSpot and writes back only three things: completed tasks, deal links and logged-contact notes. Stage changes and everything else still happen in HubSpot.

**In v1**

- Revenue and pacing panel with the metrics in the next section: the numbers up front, each with its definition one tap or hover away (ⓘ).
- Live pipeline board for the New Business pipeline, with stage tasks on each card.
- Action views: overdue, next up, and by person (Meredith, Fady and Morgan).
- Staleness tracker.
- Deal detail page with HubSpot data and links to Figma, Google Docs and PandaDoc.
- Checking off tasks and adding links from the dashboard, synced back to HubSpot.
- Sign-in for Meredith, Fady and Morgan.

**Not in v1**

- Moving deals between stages, editing amounts or creating deals from the dashboard.
- The Nurture pipeline, beyond a count of its deals.
- Reading Gmail directly to find the last client email.
- Cost of sale (the sales effort is small: Fady, with support from Meredith and Morgan).

**Phase 2**

- Access for Patrick and the project managers (Celeste, Tierra, Bek). Returning-client deals are owned by the client's project manager, so Morgan's tasks on those deals go to the PM.
- Slack nudges for overdue tasks and stale deals.
- Feeding the Thursday biz dev update from dashboard data.
- Gmail as a backup source for last contact, if HubSpot email logging stays unreliable.

## Metrics and definitions

The top of the dashboard shows the numbers below. The number comes first and words are kept short. Each tile has an ⓘ beside its title that shows its definition, word for word as in the last column, so anyone can see how it is measured.

Dollar amounts on the dashboard are shortened: $3,500,255 shows as $3.50M (millions to two decimals), $820,800 as $821K, $950 as $950. Exact amounts stay where people type or check a figure: the deal page, the settings page and the monthly chart's table.

| Metric | Shown as | Definition (behind the ⓘ) |
| --- | --- | --- |
| Contracted revenue by month | Bar per month, Jan to Dec 2027, against each month's target drawn as one smooth line across the year | Sum of Amount on New Business deals moved to Closed Won, by close date month. |
| Contracted revenue, year to date | One number, with a bar showing the share of the goal | Sum of Amount on New Business deals Closed Won since Jan 1, 2027. |
| Pacing to goal | Three numbers: the annual goal, the gap to it, and this month's target | Goal is $4.7M for 2027. Gap = goal minus contracted revenue so far. Each open month's target = (goal minus revenue in closed months) divided by the months left, this month included. |
| Open pipeline | Total Amount of open deals | Sum of Amount on open New Business deals, Target through Negotiation. Deals with no Amount count as $0. |
| Deals in each stage | Count and total Amount per stage | Open New Business deals in each stage right now. |
| Days to close | A dial with a 20 to 30 day target window, the needle at the median; the average beside it | Days from entering Scoping (first call held) to Closed Won, for deals won in the last 6 months. Time in Target and New Lead is not counted. |
| Average days in each stage | Days per stage | Average days in Scoping, Proposal and Negotiation, for deals that left the stage in the last 6 months. Negotiation runs until the deal closes won or lost. Target and New Lead are shown apart and do not count toward sales speed. |
| Days in current stage | On each deal card | Days since the deal entered its current stage. Turns amber past the stage limit (see Pipeline board). |
| Win rate, Proposal to Closed Won | A dial with a 40% to 55% target window, the needle at the current rate (rolling 6 months); won and lost counts beside it | Of deals that reached Proposal and then closed in the last 6 months, the share that closed won, by count of deals. |

**Rolling monthly target**

The goal starts at an even $391,667 a month. When a month closes, its actual contracted revenue is locked in. The rest of the goal is then spread over the months left, so the current and future months always show what it takes to still reach $4.7M.

- Example: January closes at $300,000. That leaves $4,400,000 over 11 months, so February through December each become $400,000.
- A month closes at midnight Central time on its last day. Closed months keep their actual and show the target they had at the time.
- The current month's progress updates live as deals close.

There is no new-versus-returning toggle. Two tiles show the split instead: open pipeline value for new vs. returning clients, and contracted revenue from returning clients this year with a count of returning-client SOWs. Growing returning-client SOWs is a 2027 priority.

**Weighted pipeline and forecast**

- **Weighted pipeline:** Amount × the stage’s probability in HubSpot (Target 1%, New Lead 10%, Scoping 40%, Proposal 60%, Negotiation 80%), summed across open deals. Shown beside open pipeline.
- **Forecast by month:** the weighted value of deals in Negotiation (earlier stages are too uncertain to count) placed in each deal’s estimated close month, stacked on top of contracted revenue in the monthly chart. Flagship doesn’t set a close date until a deal closes, so the dashboard estimates one: the date the deal entered its current stage, plus the average days from that stage to Closed Won over the last 6 months. If a close date is entered in HubSpot, that date is used instead. This shows where revenue is expected to land against each month’s target, not just what is signed.
- **Forecast pacing:** contracted revenue plus the weighted value of deals in Negotiation (Amount × 80%) estimated to close this year, vs. the $4.7M goal. Deals in earlier stages are not counted.
- Close date in HubSpot stays as it is today: set when a deal moves to Closed Won or Closed Lost.

**Admin settings page**

A settings page, visible to Meredith only, holds the values the dashboard calculates from, so none of them are hard-coded:

- Annual goal for each year ($4.2M for 2026, $4.7M for 2027), with an option to set each month’s target by hand instead of an even split.
- Stage limits and staleness thresholds.
- The stage task list: task names, owners and due days, matching the HubSpot workflows.
- Who can sign in.

For reference, the win rate on today's HubSpot data is 50%: 6 won and 6 lost among deals that reached Proposal since mid-June 2026. Two of the wins are add-on SOWs for existing clients.

## Pipeline board

The board shows one column per New Business stage: Target, New Lead, Scoping, Proposal and Negotiation. Closed Won and Closed Lost for the current month appear as two collapsed columns at the end. All open stages fit on one laptop screen without scrolling sideways. A card moves within seconds of its stage changing in HubSpot.

**Each card shows**

- Deal name, Amount and service type.
- Scheduled intro discovery call and proposal presentation, with date and time. Shows "Not booked" when the deal's stage needs the call and none is on the calendar.
- Days in current stage, amber when past the stage limit.
- Days since last client contact, red when stale.
- Progress on the stage's tasks (for example, 3 of 6 done) and the next open task, with who owns it and when it is due.
- Icons that light up when the Figma deck, prep doc and PandaDoc contract are linked.
- A "Returning client" tag when the deal is with an existing client.

Opening a card's checklist shows every task for its stage, each with an owner and a checkbox. Checking a task here completes it in HubSpot, and completing it in HubSpot checks it here. Some stage workflows include delays, so follow-up tasks (3 days with no client reply) are created only after the delay. Until then, the checklist shows those tasks greyed out as “Scheduled”, with the date HubSpot will create them, so the full stage is always visible. HubSpot task titles follow the format “Task name | Deal name”; the dashboard matches tasks on the text before the “ | “.

**Stage tasks and who owns them**

Fady's and Meredith's tasks always go to them by name. Tasks listed for Morgan go to the deal owner, and Morgan owns every deal in v1. In phase 2, returning-client deals are owned by the client's project manager (Celeste, Tierra or Bek), so those tasks go to the PM. Patrick has no automatic tasks.

| Stage | Task | Owner | Due |
| --- | --- | --- | --- |
| Target | Add to HubSpot with lead source | Morgan | Same day |
| Target | Light research: fit, budget, red flags | Morgan | 1 days |
| Target | Decide whether to pursue | Fady | 2 days |
| New Lead | Reply and book the 60-minute intro discovery call | Morgan | 1 day |
| New Lead | Pre-read for Fady (Claude skill) | Morgan | Before the call |
| New Lead | Send NDA through PandaDoc, if needed | Morgan | Before the call |
| New Lead | Follow up if no reply | Morgan | 3 days |
| New Lead | Confirm decision-maker, deal value and engagement type | Morgan | Before the call |
| Scoping | Collect Granola notes and action steps | Morgan | 1 day after call |
| Scoping | Send thank-you email with both sides' action steps | Morgan | 1 day after call |
| Scoping | Write proposal content (Google Doc) | Fady | 48 hours |
| Scoping | Schedule proposal walkthrough | Morgan | Within 5 business days of Intro Discovery call |
| Scoping | Build proposal deck in Figma | Morgan | 1 day After content arrives |
| Scoping | Approve deck | Fady | Before walkthrough |
| Scoping | Add Amount and deck link, move to Proposal | Morgan | On approval |
| Proposal | Hold proposal walkthrough | Fady | Scheduled date |
| Proposal | Send follow-up email with proposal link | Morgan | 1 day after walkthrough |
| Proposal | Log outcome and next steps from Fady | Morgan | 1 day after walkthrough |
| Proposal | Follow up if no reply | Morgan | 3 days |
| Negotiation | Confirm final terms | Meredith | 2 days |
| Negotiation | Draft contract and SOW in PandaDoc | Morgan | 2 days |
| Negotiation | Send contract through PandaDoc and email, cc Fady | Morgan | On draft approval |
| Negotiation | Follow up on signature | Morgan | 3 days after sending |

**Stage limits**

A card turns amber when a deal sits in a stage past its limit: New Lead 7 days, Scoping 5 days, Proposal 5 days, Negotiation 10 days. Target has no limit: deals there are open conversations to explore in the new year.

## Action views

A bar beside the board answers three questions at a glance: what hasn't been done, what is next, and who owns it. Each view can be filtered to one person, and each user's view opens on their own list.

**Not done (overdue)**

Every open task past its due date, oldest first. Each row shows the deal, task, owner, and days overdue. A count per person sits at the top: Meredith, Fady and Morgan.

**Next up**

Tasks due today and in the next 3 business days, grouped by owner. Fady's approvals and calls are listed first, since other tasks wait on them.

**By person**

One column each for Meredith, Fady and Morgan. Project managers get a column in phase 2. Each column lists that person's open tasks across all deals, with overdue tasks at the top.

**Gaps**

Deals missing something the SOP requires:

- No lead source.
- No intro discovery call booked in New Lead, or no proposal presentation booked by the end of Scoping.
- No Amount or proposal deck link in Proposal or later.
- No contract link in Negotiation.
- A deck link that is not a Figma link (for example, Glow Pop's link today is flagship.agency).
- No contact associated with the deal.

## Staleness tracker

Each open deal shows how many days it has been since Flagship last heard from the client. Stale deals are listed at the top of the action bar and marked red on their cards.

| Stage | Stale after | Flag owner |
| --- | --- | --- |
| Target | No flag (open conversations) | Morgan |
| New Lead | 5 days with no client reply | Morgan |
| Scoping | 5 days with no client reply | Morgan, plus a nudge to Fady to push next steps |
| Proposal | 3 days with no client reply | Morgan |
| Negotiation | 3 days with no client reply or signature | Meredith |

Flags listed for Morgan go to the deal owner, which is Morgan on every deal in v1.

"Last heard from client" is the most recent email, meeting or call from the client logged in HubSpot. The card also shows the last time Flagship reached out, so a deal waiting on the client reads differently from one waiting on Flagship.

Email logging to HubSpot has been unreliable. Until that is fixed, any team member can tap "Log contact" on a deal to record a date and a one-line note. The note is saved to HubSpot as a deal note.

## Deal detail page

Clicking a card opens one page with everything about that deal. It reads from HubSpot live and links out to HubSpot, Figma, Google Docs and PandaDoc.

**Header**

Deal name, company, stage, Amount, service type, lead source, new or returning client, deal owner, created date and expected close date. A button opens the deal in HubSpot.

**Documents**

| Document | Where it lives | How it gets onto the deal |
| --- | --- | --- |
| Proposal deck | Figma | HubSpot field "Proposal deck link" (exists today). Editable on the page. |
| Proposal prep doc | Google Doc from Fady | New HubSpot field "Proposal content doc". Editable on the page. |
| Contract | PandaDoc | New HubSpot field "Contract link", plus an automatic match on the PandaDoc document name "Flagship \| Master Service Agreement and SOW \| \[Client\]". |
| Pre-read | Google Doc | Optional field "Pre-read link". |

The contract block also shows its PandaDoc status (draft, sent, viewed, completed), the date it was sent, and days waiting for signature. When the automatic match finds a contract the field is empty, the page offers to save the link.

**Contacts**

Associated contacts with name, title, email, and each one's last contact date.

**Tasks**

The full stage checklist for the current stage, plus completed tasks from earlier stages with who completed them and when.

**Timeline**

Stage history (date entered and days spent in each stage), plus logged emails, meetings, calls and notes from HubSpot, newest first.

**Next step**

The next open task and its owner, the scheduled intro discovery call and proposal presentation, and HubSpot's next scheduled activity if there is one.

## Data sources and HubSpot changes

HubSpot stays the source of truth. The dashboard keeps a copy in its database for speed, and adds only the 2027 goal, the task-to-role map and the stage limits.

**Data sources**

| Source | What the dashboard reads | Access needed |
| --- | --- | --- |
| HubSpot deals | Stage, Amount, owner, dates, time in each stage, links, lead source, service type | Private app token |
| HubSpot tasks | Stage tasks, owner, due date, done or open | Private app token |
| HubSpot activity | Logged emails, calls, notes, last contacted, and meetings with their type and scheduled time | Private app token |
| HubSpot contacts and companies | Names, titles, emails on each deal | Private app token |
| HubSpot webhooks | Stage changes, new deals, task completions, as they happen | Webhook subscription on the private app |
| PandaDoc | Contract name, status, sent date, link | PandaDoc API key |
| Figma, Google Docs | Links only, no content read | None |

**HubSpot changes to make before the build**

1. Add deal fields: "Proposal content doc" (URL), "Contract link" (URL) and "Pre-read link" (URL).
2. Add a deal field "Client type" with New, Returning and Reactivated, and map the intake form's Opportunity type to it. Today the form's value has no matching deal field.
3. Add two meeting types under call and meeting types: "Intro discovery call" and "Proposal presentation". The team picks one when booking, so the cards can show each call. No meeting types are set up today.
4. Phase 2: give Bek a HubSpot user so Bek can own returning-client deals. Celeste and Tierra already have one.
5. Update the five stage workflows so Fady's and Meredith's tasks are assigned to them by name, and Morgan's tasks stay with the deal owner.
6. Make Morgan the owner of every open New Business deal. That includes deals Fady owns today, the five still owned by De'Laija (Robles, GG Soto, Bexo, Inner Beauty, Trivergys) and the three with no owner (CARRA, Christine Beebe, DŌSE).
7. Replace Glow Pop's proposal deck link, which points to flagship.agency, with the Figma link.
8. Fix email logging (Gmail extension or BCC address) for Meredith, Fady and Morgan.
9. Turn on stage-calculated properties for Negotiation in the pipeline settings, so HubSpot tracks time spent there (it is off for that stage today). The 2027 team goal of $4.7M is set.

## Technical approach

The dashboard is a small web app built with Claude Code, with code in GitHub, hosted on Vercel and backed by Supabase. This is the same stack as the project status tracker.

**How it fits together**

- **Live updates.** HubSpot sends a webhook to the app when a deal changes stage, a deal is created, or a task is completed. The app updates Supabase, and Supabase pushes the change to every open browser, so cards move within seconds.
- **Safety net.** Every 5 minutes the app re-checks open deals against HubSpot, and once a night it does a full resync. A missed webhook never leaves the board wrong for long.
- **Writes.** Checking off a task, saving a link or logging a contact calls the HubSpot API right away. The change shows on the board when HubSpot confirms it.
- **PandaDoc.** Contract status is checked every 15 minutes, and matched to deals by client name.
- **Sign-in.** Google sign-in, limited to an allowlist of flagship.agency addresses: Meredith, Fady and Morgan in v1. Patrick and the project managers are added in phase 2.
- **Secrets.** The HubSpot token and PandaDoc key are stored as Vercel environment variables, never in GitHub.

**Audit trail**

The HubSpot token belongs to the app, not to a person, so HubSpot alone can’t tell who made a change from the dashboard. Every write (task completed, link saved, contact logged) is therefore recorded twice:

- In a Supabase audit log with the signed-in user, the deal, the field, the old and new value, and the time.
- On the HubSpot deal, as a note or a “Last updated in dashboard by” field naming that user, so the HubSpot record shows who did it.

The deal page shows this history. Test it by having Morgan make a change and confirming her name appears, not Meredith’s.

**Speed**

The deal page opens in under one second, from data already in Supabase, then refreshes from HubSpot in the background.

**Setup steps**

1. Meredith creates the GitHub repository, Vercel project and Supabase project. Supabase is already in place.
2. Meredith and Claude create the HubSpot private app together. It needs read access to deals, contacts, companies, tasks and activity, and write access to deals and tasks. Claude confirms the exact scope names on HubSpot's settings screen at the time.
3. Add the webhook subscriptions to the private app, pointing at the app's Vercel address.
4. Generate a PandaDoc API key.
5. Make the HubSpot changes listed above.
6. Build, then test against live HubSpot data before Fady and Morgan sign in.

## Rollout

1. **HubSpot cleanup.** Add the new fields, update the five stage workflows, reassign deal owners and fix links (see Data sources and HubSpot changes).
2. **Build the board and metrics.** Read-only first: pipeline board, revenue and pacing tiles, staleness and action views, deal detail page.
3. **Add write-back.** Checking off tasks, saving links and logging contact.
4. **Meredith tests for one week.** Check numbers against HubSpot reports and fix anything that doesn't match.
5. **Fady and Morgan join.** Use the dashboard to run the Monday pipeline review and the Thursday biz dev update.
6. **Phase 2.** Add Patrick and the project managers, Slack nudges, and Gmail as a backup for last contact.

## Risks

| Risk | Effect | Mitigation |
| --- | --- | --- |
| Email logging to HubSpot keeps failing | Staleness flags fire on deals that are actually active | "Log contact" button now; Gmail as a backup source in phase 2 |
| Workflows not updated to assign tasks by role | Morgan's tasks go to the wrong person, including former staff | Make the workflow changes before launch; the Gaps view lists tasks with no active owner |
| Contracts named off-template in PandaDoc | Automatic contract match misses | The Contract link field is the fallback; the Gaps view flags Negotiation deals with no contract |
| A webhook is missed | A card shows the wrong stage | 5-minute check and nightly full resync |
| Amount left blank before Proposal | Open pipeline total reads low | Tile definition says blank Amounts count as $0; Gaps view flags them from Proposal on |

## Open questions

- [x] Confirm the meeting type names: "Intro discovery call" and "Proposal presentation".
- [x] Confirm that Target deals get no staleness flag, as well as no stage limit.
