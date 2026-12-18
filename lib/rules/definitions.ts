// Printed under each number, word for word from the PRD's "Metrics and definitions".
// Change them here only if the PRD changes.
export const DEFINITIONS = {
  revenueByMonth: "Sum of Amount on New Business deals moved to Closed Won, by close date month.",
  revenueYtd: "Sum of Amount on New Business deals Closed Won since Jan 1, 2027.",
  pacing:
    "Goal is $4.7M for 2027. Each open month's target = (goal minus revenue in closed months) divided by the months left, this month included.",
  openPipeline:
    "Sum of Amount on open New Business deals, Target through Negotiation. Deals with no Amount count as $0.",
  dealsInStage: "Open New Business deals in each stage right now.",
  daysToClose: "Days from entering Scoping (first call held) to Closed Won, for deals won in the last 6 months. Time in Target and New Lead is not counted. Deals that never went through Scoping are left out.",
  daysInStage: "Average time deals spent in each stage, for deals that left that stage in the last 6 months.",
  daysInCurrentStage:
    "Days since the deal entered its current stage. Turns amber past the stage limit (see Pipeline board).",
  winRate:
    "Of deals that reached Proposal and then closed in the last 6 months, the share that closed won, by count of deals.",
} as const;
