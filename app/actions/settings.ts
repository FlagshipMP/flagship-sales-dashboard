"use server";

// Saves from the settings page. Admin only (Meredith): the person's role is read
// through row-level security, then the change is written with the server's
// secret key. Settings live only in the dashboard, so nothing goes to HubSpot.
// Each save sends the page back with a message: ?saved=… or ?error=….

import { redirect } from "next/navigation";
import { money } from "@/lib/format";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { type Parsed, parseDays, parseEmail, parseMoney, parseText, parseYear, slugFrom } from "@/lib/settings/parse";

type Section = "goals" | "stages" | "tasks" | "people";
const ASSIGNEES = ["deal_owner", "fady", "meredith"] as const;
const ROLES = ["admin", "member", "viewer"] as const;

function back(section: Section, result: { error: string } | { saved: string }): never {
  const q = new URLSearchParams("error" in result ? { error: result.error } : { saved: result.saved });
  redirect(`/settings?${q}#${section}`);
}

/** The signed-in admin and a client that can write, or back to the page with an error. */
async function adminOnly(section: Section) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const email = (data?.claims?.email as string | undefined)?.toLowerCase();
  const { data: me } = email
    ? await supabase.from("team_members").select("id, email, name, role").eq("email", email).maybeSingle()
    : { data: null };
  if (!me || me.role !== "admin") back(section, { error: "Only an admin can change settings." });
  const db = createAdminClient();
  if (!db) back(section, { error: "Saving isn't switched on: the server's Supabase secret key is missing in Vercel." });
  return { me: me as { id: string; email: string; name: string; role: string }, db };
}

function must<T>(p: Parsed<T>, section: Section): T {
  if (!p.ok) back(section, { error: p.error });
  return p.value;
}

const checked = (form: FormData, name: string) => form.get(name) === "on";

type Db = NonNullable<ReturnType<typeof createAdminClient>>;
type Change = { field: string; old: string | null; new: string | null };
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const ASSIGNEE_NAMES: Record<string, string> = { deal_owner: "Deal owner", fady: "Fady", meredith: "Meredith" };
const days = (n: number | null) => (n === null ? "None" : `${n} days`);
const yesNo = (b: boolean) => (b ? "Yes" : "No");

/** A change, only if the value actually changed. */
function diff(field: string, before: string | null, after: string | null): Change[] {
  return before === after ? [] : [{ field, old: before, new: after }];
}

/** Adds settings changes to the audit trail. A failure here doesn't undo the save. */
async function logSettings(db: Db, me: { email: string; name: string }, changes: Change[]) {
  if (!changes.length) return;
  const { error } = await db.from("audit_log").insert(changes.map((c) => ({
    actor_email: me.email, actor_name: me.name, area: "settings", field: c.field, old_value: c.old, new_value: c.new,
  })));
  if (error) console.error("Couldn't write the audit log:", error.message);
}

/** One year's goal, and its hand-set monthly targets if switched on. */
export async function saveGoal(form: FormData) {
  const { me, db } = await adminOnly("goals");
  const year = must(parseYear(form.get("year")), "goals");
  const amount = must(parseMoney(form.get("amount"), `The ${year} goal`), "goals");
  if (amount <= 0) back("goals", { error: `The ${year} goal must be more than $0.` });
  const manual = checked(form, "manual");
  const months = Array.from({ length: 12 }, (_, i) =>
    must(parseMoney(form.get(`m${i + 1}`), `The target for month ${i + 1} of ${year}`), "goals"),
  );

  const { data: before } = await db.from("goals").select("amount, manual_targets").eq("year", year).maybeSingle();
  const { data: beforeMonths } = await db.from("monthly_targets").select("month, amount").eq("year", year);
  const oldMonth = new Map((beforeMonths ?? []).map((m: { month: number; amount: number | string }) => [m.month, Number(m.amount)]));

  const { error } = await db.from("goals").upsert({ year, amount, manual_targets: manual });
  if (error) back("goals", { error: `Not saved: ${error.message}` });
  // Hand-set targets are kept even while switched off, so switching back on restores them
  const { error: mErr } = await db
    .from("monthly_targets")
    .upsert(months.map((m, i) => ({ year, month: i + 1, amount: m })));
  if (mErr) back("goals", { error: `The goal saved, but the monthly targets didn't: ${mErr.message}` });
  const wasManual = Boolean(before?.manual_targets);
  await logSettings(db, me, [
    ...diff(`${year} goal`, before ? money(Number(before.amount)) : null, money(amount)),
    ...diff(`${year} monthly targets`, before ? (wasManual ? "Set by hand" : "Even split") : null, manual ? "Set by hand" : "Even split"),
    // Month values matter only while hand-set targets are (or were) in use
    ...(manual || wasManual
      ? months.flatMap((m, i) => diff(`${year} ${MONTHS[i]} target`, oldMonth.has(i + 1) ? money(oldMonth.get(i + 1)!) : null, money(m)))
      : []),
  ]);
  back("goals", { saved: `Saved the ${year} goal.` });
}

/** Adds a goal for a new year, spread evenly to start. */
export async function addGoalYear(form: FormData) {
  const { me, db } = await adminOnly("goals");
  const year = must(parseYear(form.get("year")), "goals");
  const amount = must(parseMoney(form.get("amount"), `The ${year} goal`), "goals");
  if (amount <= 0) back("goals", { error: `The ${year} goal must be more than $0.` });
  const { data: exists } = await db.from("goals").select("year").eq("year", year).maybeSingle();
  if (exists) back("goals", { error: `${year} already has a goal. Change it in its own box.` });
  const { error } = await db.from("goals").insert({ year, amount, manual_targets: false });
  if (error) back("goals", { error: `Not saved: ${error.message}` });
  await logSettings(db, me, [{ field: `${year} goal`, old: null, new: money(amount) }]);
  back("goals", { saved: `Added a ${year} goal.` });
}

/** Stage limits (amber), staleness thresholds (red) and who gets the stale flag. */
export async function saveStages(form: FormData) {
  const { me, db } = await adminOnly("stages");
  const { data: stages, error } = await db
    .from("stages")
    .select("key, label, stage_limit_days, stale_after_days, stale_flag_assignee")
    .eq("is_open", true);
  if (error || !stages) back("stages", { error: `Couldn't read the stages: ${error?.message}` });
  // Check everything first, so a typing mistake saves nothing
  const planned = stages.map((s) => {
    const limit = must(parseDays(form.get(`limit_${s.key}`), `${s.label} stage limit`), "stages");
    const stale = must(parseDays(form.get(`stale_${s.key}`), `${s.label} stale after`), "stages");
    const flag = String(form.get(`flag_${s.key}`) ?? "");
    if (!(ASSIGNEES as readonly string[]).includes(flag)) back("stages", { error: `Pick who gets ${s.label}'s stale flag.` });
    return { s, limit, stale, flag };
  });
  const changes: Change[] = [];
  for (const { s, limit, stale, flag } of planned) {
    const { error: e } = await db
      .from("stages")
      .update({ stage_limit_days: limit, stale_after_days: stale, stale_flag_assignee: flag })
      .eq("key", s.key);
    if (e) {
      await logSettings(db, me, changes); // the rows saved before this one
      back("stages", { error: `${s.label} not saved: ${e.message}` });
    }
    changes.push(
      ...diff(`${s.label} stage limit`, days(s.stage_limit_days), days(limit)),
      ...diff(`${s.label} stale after`, days(s.stale_after_days), days(stale)),
      ...diff(`${s.label} stale flag goes to`, ASSIGNEE_NAMES[s.stale_flag_assignee ?? ""] ?? null, ASSIGNEE_NAMES[flag]),
    );
  }
  await logSettings(db, me, changes);
  back("stages", { saved: "Saved the stage limits and staleness thresholds." });
}

/** The stage task list: edits to existing tasks, plus one new task if filled in. */
export async function saveTasks(form: FormData) {
  const { me, db } = await adminOnly("tasks");
  const { data: tasks, error } = await db
    .from("task_templates")
    .select("id, stage, title, assignee, due_rule, created_after_days, in_workflow");
  if (error || !tasks) back("tasks", { error: `Couldn't read the task list: ${error?.message}` });

  // Check everything first, so a typing mistake saves nothing
  const planned = tasks.filter((t) => form.has(`title_${t.id}`)).map((t) => {
    const title = must(parseText(form.get(`title_${t.id}`), `A ${t.stage.replace("_", " ")} task name`, 120), "tasks");
    if (title.includes(" | ")) back("tasks", { error: `"${title}": a task name can't contain " | ", which separates it from the deal name in HubSpot.` });
    const assignee = String(form.get(`assignee_${t.id}`) ?? "");
    if (!(ASSIGNEES as readonly string[]).includes(assignee)) back("tasks", { error: `Pick an owner for "${title}".` });
    const dueRule = must(parseText(form.get(`due_${t.id}`), `The due rule for "${title}"`, 120), "tasks");
    const delay = must(parseDays(form.get(`delay_${t.id}`), `The delay for "${title}"`), "tasks");
    return { t, title, assignee, dueRule, delay, inWorkflow: checked(form, `workflow_${t.id}`) };
  });
  const newTitle = String(form.get("new_title") ?? "").trim();
  let added: { stage: string; title: string; assignee: string; dueRule: string; delay: number | null } | null = null;
  if (newTitle) {
    const stage = String(form.get("new_stage") ?? "");
    const { data: st } = await db.from("stages").select("key").eq("key", stage).eq("is_open", true).maybeSingle();
    if (!st) back("tasks", { error: "Pick a stage for the new task." });
    const title = must(parseText(newTitle, "The new task's name", 120), "tasks");
    if (title.includes(" | ")) back("tasks", { error: `A task name can't contain " | ".` });
    const assignee = String(form.get("new_assignee") ?? "");
    if (!(ASSIGNEES as readonly string[]).includes(assignee)) back("tasks", { error: "Pick an owner for the new task." });
    const dueRule = must(parseText(form.get("new_due"), "The new task's due rule", 120), "tasks");
    const delay = must(parseDays(form.get("new_delay"), "The new task's delay"), "tasks");
    added = { stage, title, assignee, dueRule, delay };
  }

  const changes: Change[] = [];
  for (const { t, title, assignee, dueRule, delay, inWorkflow } of planned) {
    const { error: e } = await db
      .from("task_templates")
      .update({ title, assignee, due_rule: dueRule, created_after_days: delay, in_workflow: inWorkflow })
      .eq("id", t.id);
    if (e) {
      await logSettings(db, me, changes); // the rows saved before this one
      back("tasks", { error: `"${title}" not saved: ${e.message.includes("unique") ? "that stage already has a task with this name" : e.message}` });
    }
    changes.push(
      ...diff(`Task name (was "${t.title}")`, t.title, title),
      ...diff(`Task "${title}": owner`, ASSIGNEE_NAMES[t.assignee], ASSIGNEE_NAMES[assignee]),
      ...diff(`Task "${title}": due`, t.due_rule, dueRule),
      ...diff(`Task "${title}": delay`, days(t.created_after_days), days(delay)),
      ...diff(`Task "${title}": in workflow`, yesNo(t.in_workflow), yesNo(inWorkflow)),
    );
  }

  if (added) {
    const { stage, title, assignee, dueRule, delay } = added;
    const { data: last } = await db.from("task_templates").select("sort_order").eq("stage", stage).order("sort_order", { ascending: false }).limit(1);
    const { error: e } = await db.from("task_templates").insert({
      stage, title, assignee, due_rule: dueRule, created_after_days: delay,
      in_workflow: checked(form, "new_workflow"), sort_order: (last?.[0]?.sort_order ?? 0) + 1,
    });
    if (e) {
      await logSettings(db, me, changes);
      back("tasks", { error: `New task not saved: ${e.message.includes("unique") ? "that stage already has a task with this name" : e.message}` });
    }
    changes.push({ field: `New ${stage.replace("_", " ")} task`, old: null, new: `${title} (${ASSIGNEE_NAMES[assignee]}, ${dueRule})` });
  }
  await logSettings(db, me, changes);
  back("tasks", { saved: newTitle ? `Saved the task list and added "${newTitle}".` : "Saved the task list." });
}

/** Who can sign in, and with what access. Plus one new person if filled in. */
export async function savePeople(form: FormData) {
  const { me, db } = await adminOnly("people");
  const { data: people, error } = await db.from("team_members").select("id, slug, name, title, email, can_sign_in, role");
  if (error || !people) back("people", { error: `Couldn't read the team: ${error?.message}` });

  const rows = people
    .filter((p) => form.has(`name_${p.id}`))
    .map((p) => {
      const name = must(parseText(form.get(`name_${p.id}`), "A name", 60), "people");
      const role = String(form.get(`role_${p.id}`) ?? "");
      if (!(ROLES as readonly string[]).includes(role)) back("people", { error: `Pick an access level for ${name}.` });
      return {
        id: p.id, name,
        title: String(form.get(`title_${p.id}`) ?? "").trim() || null,
        email: must(parseEmail(form.get(`email_${p.id}`)), "people"),
        can_sign_in: checked(form, `signin_${p.id}`),
        role,
      };
    });

  // Never lock the admin out: keep your own sign-in and admin access
  const mine = rows.find((r) => r.id === me.id);
  if (mine && (!mine.can_sign_in || mine.role !== "admin" || mine.email !== me.email))
    back("people", { error: "You can't remove your own sign-in, admin access or email here. Nothing was saved." });
  const signIns = rows.filter((r) => r.can_sign_in && !r.email);
  if (signIns.length) back("people", { error: `${signIns[0].name} needs an email to be able to sign in. Nothing was saved.` });

  const changes: Change[] = [];
  for (const r of rows) {
    const { id, ...change } = r;
    const { error: e } = await db.from("team_members").update(change).eq("id", id);
    if (e) {
      await logSettings(db, me, changes); // the rows saved before this one
      back("people", { error: `${r.name} not saved: ${e.message.includes("unique") ? "someone else already has that email" : e.message}` });
    }
    const p = people.find((x) => x.id === id)!;
    changes.push(
      ...diff(`Name (was ${p.name})`, p.name, r.name),
      ...diff(`${r.name}: title`, p.title, r.title),
      ...diff(`${r.name}: email`, p.email, r.email),
      ...diff(`${r.name}: can sign in`, yesNo(p.can_sign_in), yesNo(r.can_sign_in)),
      ...diff(`${r.name}: access`, p.role, r.role),
    );
  }

  // Log the edits now, so a mistake in the new person's details doesn't lose them
  await logSettings(db, me, changes.splice(0));

  const newName = String(form.get("new_name") ?? "").trim();
  if (newName) {
    const name = must(parseText(newName, "The new person's name", 60), "people");
    const email = must(parseEmail(form.get("new_email")), "people");
    if (!email) back("people", { error: `Add an email for ${name}, so they can sign in.` });
    const role = String(form.get("new_role") ?? "");
    if (!(ROLES as readonly string[]).includes(role)) back("people", { error: `Pick an access level for ${name}.` });
    let slug = slugFrom(name) || "person";
    if (people.some((p) => p.slug === slug)) slug = `${slug}-${people.length + 1}`;
    const { error: e } = await db.from("team_members").insert({
      slug, name, email, role, can_sign_in: true,
      title: String(form.get("new_title") ?? "").trim() || null,
    });
    if (e) back("people", { error: `${name} not added: ${e.message.includes("unique") ? "someone already has that email" : e.message}` });
    changes.push({ field: "New person", old: null, new: `${name}, ${email}, ${role}` });
  }
  await logSettings(db, me, changes);
  back("people", { saved: newName ? `Saved, and ${newName} can now sign in.` : "Saved who can sign in." });
}
