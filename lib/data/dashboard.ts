import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import type { Deal, Stage, StageVisit } from "@/lib/rules/metrics";
import type { ClientType, MonthLock } from "@/lib/rules/pacing";
import { centralParts } from "@/lib/rules/time";

export type DashboardData = {
  today: Date;
  usingSampleData: boolean;
  goal: { year: number; amount: number; manualTargets: number[] | null } | null;
  /** Every year with a goal, for the year switch. */
  years: number[];
  stages: Stage[];
  deals: (Deal & { clientType: ClientType })[];
  visits: StageVisit[];
  locks: MonthLock[];
};

const date = (s: string | null) => (s ? new Date(s) : null);

/** Everything the revenue and pacing panel needs, read as the signed-in user. */
export async function getDashboardData(requestedYear?: number): Promise<DashboardData> {
  const supabase = await createClient();
  const [settings, goals, stages, deals, history, closes] = await Promise.all([
    supabase.from("app_settings").select("as_of, sample_data").maybeSingle(),
    supabase.from("goals").select("year, amount, manual_targets, monthly_targets(month, amount)"),
    supabase.from("stages").select("key, label, sort_order, is_open, probability"),
    supabase.from("deals").select("hubspot_id, pipeline, stage, amount, client_type, created_at_hs, close_date, stage_entered_at"),
    supabase.from("deal_stage_history").select("deal_id, stage, entered_at, exited_at").limit(10000),
    supabase.from("month_closes").select("month, actual, target"),
  ]);
  for (const r of [settings, goals, stages, deals, history, closes]) {
    if (r.error) throw new Error(`Couldn't read the dashboard data: ${r.error.message}`);
  }

  // The sample data pretends "today" is a fixed date; real data uses the real clock.
  const today = settings.data?.as_of ? new Date(settings.data.as_of) : new Date();
  const year = centralParts(today).year;
  // The year asked for; otherwise this year's goal, or next year's if this year has none
  const goalRow =
    goals.data!.find((g) => g.year === requestedYear) ??
    goals.data!.find((g) => g.year === year) ??
    goals.data!.find((g) => g.year === year + 1);
  const months = (goalRow?.monthly_targets ?? []) as { month: number; amount: number | string }[];
  const manualTargets =
    goalRow?.manual_targets && months.length === 12
      ? [...months].sort((a, b) => a.month - b.month).map((m) => Number(m.amount))
      : null;

  return {
    today,
    usingSampleData: Boolean(settings.data?.sample_data),
    goal: goalRow ? { year: goalRow.year, amount: Number(goalRow.amount), manualTargets } : null,
    years: goals.data!.map((g) => g.year).sort((a, b) => a - b),
    stages: stages.data!.map((s) => ({ key: s.key, label: s.label, sortOrder: s.sort_order, isOpen: s.is_open,
      probability: s.probability === null ? null : Number(s.probability),
    })),
    deals: deals.data!.map((d) => ({
      id: d.hubspot_id,
      pipeline: d.pipeline,
      stage: d.stage,
      amount: d.amount === null ? null : Number(d.amount),
      clientType: d.client_type,
      createdAt: date(d.created_at_hs),
      closeDate: date(d.close_date),
      stageEnteredAt: date(d.stage_entered_at),
    })),
    visits: history.data!.map((h) => ({
      dealId: h.deal_id, stage: h.stage, enteredAt: new Date(h.entered_at), exitedAt: date(h.exited_at),
    })),
    locks: closes.data!.map((c) => ({ month: String(c.month).slice(0, 7), actual: Number(c.actual), target: Number(c.target) })),
  };
}

/** Just "today" and whether sample data is loaded, for pages that don't need the revenue numbers. */
export const getSettings = cache(async function getSettings() {
  const supabase = await createClient();
  const { data, error } = await supabase.from("app_settings").select("as_of, sample_data").maybeSingle();
  if (error) throw new Error(`Couldn't read the settings: ${error.message}`);
  return { today: data?.as_of ? new Date(data.as_of) : new Date(), usingSampleData: Boolean(data?.sample_data) };
});

