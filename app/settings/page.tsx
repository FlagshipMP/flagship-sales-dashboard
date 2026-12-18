import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { addGoalYear, saveGoal, savePeople, saveStages, saveTasks } from "@/app/actions/settings";
import { SiteHeader } from "@/components/layout/site-header";
import { getCurrentMember } from "@/lib/auth";
import { getSettings } from "@/lib/data/dashboard";
import { money, percent } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { getSettingsHistory } from "@/lib/data/history";
import { ChangeList } from "@/components/history/change-list";

// The admin settings page (Meredith only): the values the dashboard calculates from.

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const ASSIGNEES = [
  ["deal_owner", "Deal owner (Morgan)"],
  ["fady", "Fady"],
  ["meredith", "Meredith"],
] as const;
const ROLES = [
  ["admin", "Admin: everything, plus this page"],
  ["member", "Member: tick tasks, edit links, log contact"],
  ["viewer", "Viewer: read only"],
] as const;

type GoalRow = { year: number; amount: number; manual_targets: boolean; monthly_targets: { month: number; amount: number }[] };
type StageRow = { key: string; label: string; sort_order: number; stage_limit_days: number | null; stale_after_days: number | null; stale_flag_assignee: string | null; probability: number | null };
type TaskRow = { id: number; stage: string; sort_order: number; title: string; assignee: string; due_rule: string; created_after_days: number | null; in_workflow: boolean };
type PersonRow = { id: string; slug: string; name: string; title: string | null; email: string | null; can_sign_in: boolean; role: string };

export default async function SettingsPage({ searchParams }: PageProps<"/settings">) {
  const [member, settings, params] = await Promise.all([getCurrentMember(), getSettings(), searchParams]);
  if (member.role !== "admin") notFound();

  const supabase = await createClient();
  const [goals, stages, tasks, people, history] = await Promise.all([
    supabase.from("goals").select("year, amount, manual_targets, monthly_targets(month, amount)").order("year"),
    supabase.from("stages").select("key, label, sort_order, stage_limit_days, stale_after_days, stale_flag_assignee, probability").eq("is_open", true).order("sort_order"),
    supabase.from("task_templates").select("id, stage, sort_order, title, assignee, due_rule, created_after_days, in_workflow").order("sort_order"),
    supabase.from("team_members").select("id, slug, name, title, email, can_sign_in, role").order("name"),
    getSettingsHistory(),
  ]);
  for (const r of [goals, stages, tasks, people]) if (r.error) throw new Error(`Couldn't read the settings: ${r.error.message}`);
  const stageRows = stages.data as StageRow[];
  const taskRows = tasks.data as TaskRow[];
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const saved = one(params.saved);
  const error = one(params.error);

  return (
    <main className="flex flex-1 flex-col bg-zinc-50">
      <SiteHeader member={member} usingSampleData={settings.usingSampleData} today={settings.today} />
      <div className="mx-auto w-full max-w-5xl space-y-8 p-6">
        <div>
          <h2 className="text-lg font-semibold text-zinc-900">Settings</h2>
          <p className="mt-1 text-sm text-zinc-600">
            The values the dashboard calculates from. Only you can see this page. Changes show on the dashboard straight away.
          </p>
        </div>

        {(saved || error) && (
          <p role="status"
            className={`rounded-md border px-4 py-2 text-sm ${error ? "border-red-200 bg-red-50 text-red-800" : "border-emerald-200 bg-emerald-50 text-emerald-800"}`}>
            {error ?? saved}
          </p>
        )}

        <Section id="goals" title="Sales goals" intro="Each year's goal drives pacing and the monthly chart when that year is shown. By default the goal is spread evenly and rolls forward as months close. Tick the box to set each month's target by hand instead.">
          <div className="space-y-4">
            {(goals.data as GoalRow[]).map((g) => {
              const amount = Number(g.amount);
              const byMonth = new Map(g.monthly_targets.map((m) => [m.month, Number(m.amount)]));
              const months = MONTHS.map((_, i) => byMonth.get(i + 1) ?? Math.round((amount / 12) * 100) / 100);
              const total = months.reduce((s, m) => s + m, 0);
              return (
                <form key={g.year} action={saveGoal} className="rounded-lg border border-zinc-200 bg-white p-4">
                  <input type="hidden" name="year" value={g.year} />
                  <div className="flex flex-wrap items-end gap-4">
                    <h4 className="w-16 text-base font-semibold tabular-nums text-zinc-900">{g.year}</h4>
                    <Field label="Annual goal">
                      <input name="amount" defaultValue={amount} inputMode="decimal" required className={`${INPUT} w-36`} />
                    </Field>
                    <label className="flex items-center gap-2 pb-1.5 text-sm text-zinc-700">
                      <input type="checkbox" name="manual" defaultChecked={g.manual_targets} className="h-4 w-4" />
                      Set each month&rsquo;s target by hand
                    </label>
                    <Save />
                  </div>
                  <details className="mt-3" open={g.manual_targets}>
                    <summary className="cursor-pointer select-none text-xs text-zinc-500 hover:text-zinc-800">
                      Monthly targets{g.manual_targets ? " (in use)" : " (used only when the box is ticked)"}
                    </summary>
                    <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-6">
                      {MONTHS.map((m, i) => (
                        <Field key={m} label={m}>
                          <input name={`m${i + 1}`} defaultValue={months[i]} inputMode="decimal" required className={`${INPUT} w-full`} />
                        </Field>
                      ))}
                    </div>
                    <p className={`mt-2 text-xs ${Math.abs(total - amount) > 1 ? "text-amber-700" : "text-zinc-500"}`}>
                      These add up to {money(total)}
                      {Math.abs(total - amount) > 1 ? `, which is ${money(Math.abs(total - amount))} ${total > amount ? "more" : "less"} than the ${money(amount)} goal.` : ", the same as the goal."}
                    </p>
                  </details>
                </form>
              );
            })}
            <form action={addGoalYear} className="flex flex-wrap items-end gap-4 rounded-lg border border-dashed border-zinc-300 p-4">
              <Field label="Add a year">
                <input name="year" placeholder="2028" inputMode="numeric" required className={`${INPUT} w-24`} />
              </Field>
              <Field label="Annual goal">
                <input name="amount" placeholder="$5,000,000" inputMode="decimal" required className={`${INPUT} w-36`} />
              </Field>
              <Save label="Add year" />
            </form>
          </div>
        </Section>

        <Section id="stages" title="Stage limits and staleness" intro="A card turns amber when a deal has been in its stage longer than the stage limit, and red (stale) when the client hasn't been heard from for longer than the stale threshold. Leave a box blank for none. Win probabilities come from HubSpot's pipeline settings and update every night.">
          <form action={saveStages} className="rounded-lg border border-zinc-200 bg-white p-4">
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-zinc-500">
                <tr>
                  <th className="pb-2 font-medium">Stage</th>
                  <th className="pb-2 font-medium">Stage limit (days)</th>
                  <th className="pb-2 font-medium">Stale after (days)</th>
                  <th className="pb-2 font-medium">Stale flag goes to</th>
                  <th className="pb-2 font-medium">Win probability</th>
                </tr>
              </thead>
              <tbody>
                {stageRows.map((s) => (
                  <tr key={s.key} className="border-t border-zinc-100">
                    <td className="py-2 text-zinc-900">{s.label}</td>
                    <td className="py-2"><input name={`limit_${s.key}`} defaultValue={s.stage_limit_days ?? ""} inputMode="numeric" aria-label={`${s.label} stage limit in days`} className={`${INPUT} w-20`} /></td>
                    <td className="py-2"><input name={`stale_${s.key}`} defaultValue={s.stale_after_days ?? ""} inputMode="numeric" aria-label={`${s.label} stale after, in days`} className={`${INPUT} w-20`} /></td>
                    <td className="py-2">
                      <select name={`flag_${s.key}`} defaultValue={s.stale_flag_assignee ?? "deal_owner"} aria-label={`Who gets ${s.label}'s stale flag`} className={INPUT}>
                        {ASSIGNEES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                      </select>
                    </td>
                    <td className="py-2 tabular-nums text-zinc-600">{s.probability === null ? "–" : percent(Number(s.probability))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="mt-3 flex justify-end"><Save /></div>
          </form>
        </Section>

        <Section id="tasks" title="Stage task list" intro={<>The checklist on each deal. Names must match the task titles the HubSpot workflows create (the part before &ldquo; | &rdquo;): renaming one here doesn&rsquo;t change the workflow, so change both. &ldquo;Delay&rdquo; is how many days after the deal enters the stage the workflow creates the task (blank = straight away). Untick &ldquo;In workflow&rdquo; for a task no workflow creates: it then only shows once someone adds it in HubSpot.</>}>
          <form action={saveTasks} className="space-y-4 rounded-lg border border-zinc-200 bg-white p-4">
            <div className="hidden grid-cols-[minmax(0,2fr)_11rem_minmax(0,1fr)_4.5rem_6rem] gap-2 text-[11px] text-zinc-400 sm:grid">
              <span>Task name</span><span>Owner</span><span>Due</span><span>Delay</span><span />
            </div>
            {stageRows.map((s) => (
              <fieldset key={s.key}>
                <legend className="text-sm font-semibold text-zinc-900">{s.label}</legend>
                <div className="mt-1 space-y-1.5">
                  {taskRows.filter((t) => t.stage === s.key).map((t) => (
                    <div key={t.id} className="grid grid-cols-[minmax(0,2fr)_11rem_minmax(0,1fr)_4.5rem_6rem] items-center gap-2">
                      <input name={`title_${t.id}`} defaultValue={t.title} aria-label="Task name" required className={INPUT} />
                      <select name={`assignee_${t.id}`} defaultValue={t.assignee} aria-label={`Owner of ${t.title}`} className={INPUT}>
                        {ASSIGNEES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                      </select>
                      <input name={`due_${t.id}`} defaultValue={t.due_rule} aria-label={`When ${t.title} is due`} required className={INPUT} />
                      <input name={`delay_${t.id}`} defaultValue={t.created_after_days ?? ""} inputMode="numeric" placeholder="–" aria-label={`Delay in days before ${t.title} is created`} className={INPUT} />
                      <label className="flex items-center gap-1.5 text-xs text-zinc-600">
                        <input type="checkbox" name={`workflow_${t.id}`} defaultChecked={t.in_workflow} className="h-4 w-4" />
                        In workflow
                      </label>
                    </div>
                  ))}
                </div>
              </fieldset>
            ))}
            <fieldset className="rounded-md border border-dashed border-zinc-300 p-3">
              <legend className="px-1 text-xs font-medium text-zinc-600">Add a task (optional)</legend>
              <div className="grid grid-cols-[8rem_minmax(0,2fr)_11rem_minmax(0,1fr)_4.5rem_6rem] items-center gap-2">
                <select name="new_stage" defaultValue="" aria-label="Stage for the new task" className={INPUT}>
                  <option value="" disabled>Stage…</option>
                  {stageRows.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
                </select>
                <input name="new_title" placeholder="Task name" aria-label="New task name" className={INPUT} />
                <select name="new_assignee" defaultValue="deal_owner" aria-label="Owner of the new task" className={INPUT}>
                  {ASSIGNEES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
                <input name="new_due" placeholder="Due, e.g. 2 days" aria-label="When the new task is due" className={INPUT} />
                <input name="new_delay" placeholder="–" inputMode="numeric" aria-label="Delay in days" className={INPUT} />
                <label className="flex items-center gap-1.5 text-xs text-zinc-600">
                  <input type="checkbox" name="new_workflow" defaultChecked className="h-4 w-4" />
                  In workflow
                </label>
              </div>
            </fieldset>
            <div className="flex justify-end"><Save /></div>
          </form>
        </Section>

        <Section id="people" title="Who can sign in" intro="People ticked under Sign in can open the dashboard with their Google account at that email. Unticking someone takes their access away at once. Names here are also how tasks show their owner.">
          <form action={savePeople} className="rounded-lg border border-zinc-200 bg-white p-4">
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-zinc-500">
                <tr>
                  <th className="pb-2 font-medium">Name</th>
                  <th className="pb-2 font-medium">Title</th>
                  <th className="pb-2 font-medium">Email</th>
                  <th className="pb-2 font-medium">Access</th>
                  <th className="pb-2 font-medium">Sign in</th>
                </tr>
              </thead>
              <tbody>
                {(people.data as PersonRow[]).map((p) => {
                  const isMe = p.id === member.id;
                  return (
                    <tr key={p.id} className="border-t border-zinc-100">
                      <td className="py-1.5 pr-2"><input name={`name_${p.id}`} defaultValue={p.name} required aria-label="Name" className={`${INPUT} w-full`} /></td>
                      <td className="py-1.5 pr-2"><input name={`title_${p.id}`} defaultValue={p.title ?? ""} aria-label={`${p.name}'s title`} className={`${INPUT} w-full`} /></td>
                      <td className="py-1.5 pr-2">
                        <input name={`email_${p.id}`} defaultValue={p.email ?? ""} readOnly={isMe} type="email" aria-label={`${p.name}'s email`}
                          className={`${INPUT} w-full ${isMe ? "bg-zinc-50 text-zinc-500" : ""}`} />
                      </td>
                      <td className="py-1.5 pr-2">
                        {isMe ? (
                          <>
                            <input type="hidden" name={`role_${p.id}`} value="admin" />
                            <span className="text-xs text-zinc-500">Admin (you)</span>
                          </>
                        ) : (
                          <select name={`role_${p.id}`} defaultValue={p.role} aria-label={`${p.name}'s access`} className={`${INPUT} w-full`}>
                            {ROLES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                          </select>
                        )}
                      </td>
                      <td className="py-1.5 text-center">
                        {isMe ? (
                          <>
                            <input type="hidden" name={`signin_${p.id}`} value="on" />
                            <span className="text-xs text-zinc-500">Yes</span>
                          </>
                        ) : (
                          <input type="checkbox" name={`signin_${p.id}`} defaultChecked={p.can_sign_in} aria-label={`${p.name} can sign in`} className="h-4 w-4" />
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <fieldset className="mt-4 rounded-md border border-dashed border-zinc-300 p-3">
              <legend className="px-1 text-xs font-medium text-zinc-600">Add a person (optional)</legend>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_1fr_1.5fr_1.5fr]">
                <input name="new_name" placeholder="Name" aria-label="New person's name" className={INPUT} />
                <input name="new_title" placeholder="Title" aria-label="New person's title" className={INPUT} />
                <input name="new_email" type="email" placeholder="Email (their Google sign-in)" aria-label="New person's email" className={INPUT} />
                <select name="new_role" defaultValue="viewer" aria-label="New person's access" className={INPUT}>
                  {ROLES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </div>
            </fieldset>
            <div className="mt-3 flex justify-end"><Save /></div>
          </form>
        </Section>

        <Section id="history" title="Recent changes to settings" intro="The last 50 changes saved on this page, newest first. Changes to deals are listed on each deal's page.">
          <div className="rounded-lg border border-zinc-200 bg-white p-4">
            <ChangeList changes={history} empty="No settings changed yet." />
          </div>
        </Section>
      </div>
    </main>
  );
}

const INPUT = "rounded-md border border-zinc-300 bg-white px-2 py-1 text-sm text-zinc-900 focus:border-zinc-500 focus:outline-none";

function Section({ id, title, intro, children }: { id: string; title: string; intro: ReactNode; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-heading`} className="scroll-mt-6 space-y-3">
      <div>
        <h3 id={`${id}-heading`} className="text-sm font-semibold text-zinc-900">{title}</h3>
        <p className="mt-1 max-w-3xl text-xs leading-relaxed text-zinc-600">{intro}</p>
      </div>
      {children}
    </section>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1 text-xs text-zinc-500">
      {label}
      {children}
    </label>
  );
}

function Save({ label = "Save" }: { label?: string }) {
  return (
    <button type="submit" className="rounded-md bg-zinc-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-zinc-700">
      {label}
    </button>
  );
}
