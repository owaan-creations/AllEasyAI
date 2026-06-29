export type PlanKey = "free";

export interface PlanLimits {
  leadsPerMonth: number;
  sitesPerMonth: number;
  sitesLive: number;
  callMinutesPerDay: number;
  editsPerSite: number;
  maxLeadsPerSearch: number;
  siteModel: string;
  editModel: string;
  promptModel: string;
  voiceModel: string;
  leadModel: string;
  codeDownload: boolean;
  prioritySupport: boolean;
  featureRequests: boolean;
}

export const PLANS: Record<PlanKey, { name: string; price: string; priceNum: number; limits: PlanLimits }> = {
  free: {
    name: "Free",
    price: "$0",
    priceNum: 0,
    limits: {
      leadsPerMonth: 999999,
      sitesPerMonth: 999999,
      sitesLive: 999999,
      callMinutesPerDay: 999999,
      editsPerSite: 999999,
      maxLeadsPerSearch: 5,
      siteModel: "gemini-3.5-flash",
      editModel: "gemini-3.5-flash",
      promptModel: "gemini-3-flash-preview",
      voiceModel: "gemini-3-flash-live",
      leadModel: "gemini-3-flash-preview",
      codeDownload: true,
      prioritySupport: false,
      featureRequests: false,
    },
  },
};

export const PLAN_ORDER: PlanKey[] = ["free"];

export function getPlanLimits(plan: PlanKey): PlanLimits {
  return PLANS[plan]?.limits || PLANS.free.limits;
}

export function nextPlan(plan: PlanKey): PlanKey | null {
  return null;
}

export function getLimitMessage(type: string, plan: PlanKey): string {
  const msgs: Record<string, string> = {
    leads: "No leads remaining right now. Try again shortly.",
    sites: "Site limit reached.",
    live: "Live site limit reached.",
    calls: "5 minute call limit reached. Start a new call anytime!",
    edits: "Edit limit reached for this site.",
    codeDownload: "Code download unavailable.",
  };
  return msgs[type] || "Limit reached.";
}
