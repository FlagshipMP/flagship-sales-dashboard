import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { buildPacing } from "@/lib/rules/pacing";

// Locks each month's numbers once it has closed (midnight Central on its last
// day), as the PRD's rolling target needs: a closed month keeps its actual and
// the target it had, even if deals are edited in HubSpot later. Runs after the
// nightly sync; any closed month without a lock gets one.

export async function closeMonths(db: SupabaseClient, today = new Date()) {
  const [goals, closes, deals] = await Promise.all([
    db.from("goals").select("year, amount, manual_targets, monthly_targets(month, amount)"),
    db.from("month_closes").select("month, actual, target"),
    db.from("deals").select("amount, close_date, client_type").eq("pipeline", "new_business").eq("stage", "closed_won").not("close_date", "is", null),
  ]);
  for (const r of [goals, closes, deals]) if (r.error) throw new Error(`Couldn't close months: ${r.error.message}`);

  const locks = (closes.data as { month: string; actual: number; target: number }[]).map((c) => ({
    month: String(c.month).slice(0, 7), actual: Number(c.actual), target: Number(c.target),
  }));
  const locked = new Set(locks.map((l) => l.month));
  const wonDeals = (deals.data as { amount: number | null; close_date: string; client_type: "new" | "returning" | "reactivated" | null }[])
    .map((d) => ({ amount: d.amount === null ? null : Number(d.amount), closeDate: new Date(d.close_date), clientType: d.client_type }));

  const added: string[] = [];
  for (const g of goals.data as { year: number; amount: number; manual_targets: boolean; monthly_targets: { month: number; amount: number }[] }[]) {
    const manual = g.manual_targets && g.monthly_targets.length === 12
      ? [...g.monthly_targets].sort((a, b) => a.month - b.month).map((m) => Number(m.amount))
      : null;
    const pacing = buildPacing({ goal: Number(g.amount), year: g.year, today, wonDeals, locks, manualTargets: manual });
    const rows = pacing.months
      .filter((m) => m.status === "closed" && !locked.has(m.key))
      .map((m) => ({ month: `${m.key}-01`, actual: m.actual, target: m.target }));
    if (!rows.length) continue;
    const { error } = await db.from("month_closes").insert(rows);
    if (error) throw new Error(`Couldn't save the closed months: ${error.message}`);
    added.push(...rows.map((r) => r.month.slice(0, 7)));
  }
  return { monthsClosed: added };
}
