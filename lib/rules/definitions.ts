// Shown behind the ⓘ beside each number, word for word from the PRD's "Metrics
// and definitions" and "Weighted pipeline and forecast". Change them here only
// if the PRD changes. "2027" and "$4.7M" are swapped for the year and goal shown.
export const DEFINITIONS = {
  revenueByMonth: "Sum of Amount on New Business deals moved to Closed Won, by close date month. The line is each month's target.",
  forecastByMonth:
    "Forecast: each Negotiation deal's weighted value (Amount × stage probability) in its estimated close month: the date it entered Negotiation plus the average days from Negotiation to Closed Won over the last 6 months, or its close date if one is set in HubSpot. Estimates that have already passed count in the current month. Deals in earlier stages are not forecast.",
  revenueYtd: "Sum of Amount on New Business deals Closed Won since Jan 1, 2027. The bar shows how much of the $4.7M goal that is.",
  pacing:
    "Goal is $4.7M for 2027. Gap = goal minus contracted revenue so far. Each open month's target = (goal minus revenue in closed months) divided by the months left, this month included.",
  pacingManual:
    "Goal is $4.7M for 2027. Gap = goal minus contracted revenue so far. Each month's target is set by hand on the settings page.",
  forecastPacing:
    "Contracted revenue so far plus the weighted value (Amount × stage probability) of deals in Negotiation estimated to close by Dec 31, 2027, vs. the $4.7M goal. Deals in earlier stages are not counted.",
  openPipeline:
    "Sum of Amount on open New Business deals, Target through Negotiation. Deals with no Amount count as $0.",
  // The percentages are filled in from HubSpot's pipeline settings
  weightedPipeline: "Weighted: Amount × the stage's probability in HubSpot ({probabilities}), summed across open deals.",
  pipelineByClient:
    "Sum of Amount on open New Business deals, split by the deal's Client type in HubSpot. Reactivated counts as returning.",
  returningRevenue:
    "Sum of Amount on New Business deals Closed Won since Jan 1, 2027 with Client type Returning or Reactivated. Each Closed Won deal is one SOW.",
  dealsInStage: "Open New Business deals in each stage right now.",
  daysToClose: "Days from entering Scoping (first call held) to Closed Won, for deals won in the last 6 months. Time in Target and New Lead is not counted. Deals that never went through Scoping are left out. The dial shows the median; the target window is 20 to 30 days.",
  daysInStage:
    "Average days in Scoping, Proposal and Negotiation, for deals that left the stage in the last 6 months. Negotiation runs until the deal closes won or lost. Target and New Lead are shown apart and do not count toward sales speed.",
  daysInCurrentStage:
    "Days since the deal entered its current stage. Turns amber past the stage limit (see Pipeline board).",
  winRate:
    "Of deals that reached Proposal and then closed in the last 6 months, the share that closed won, by count of deals. The target window is 40% to 55%.",
} as const;
