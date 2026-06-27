export type PlanKey = "free" | "easyCents" | "easyDollar" | "easyGrand";

export interface PlanLimits {
  leadsPerMonth: number;
  sitesPerMonth: number;
  sitesLive: number;
  callMinutesPerDay: number;
  editsPerSite: number;
  aiModel: "basic" | "standard" | "premium";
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
      leadsPerMonth: 5,
      sitesPerMonth: 2,
      sitesLive: 1,
      callMinutesPerDay: 5,
      editsPerSite: 0,
      aiModel: "basic",
      codeDownload: false,
      prioritySupport: false,
      featureRequests: false,
    },
  },
  easyCents: {
    name: "EasyCents",
    price: "$5.49",
    priceNum: 5.49,
    limits: {
      leadsPerMonth: 399,
      sitesPerMonth: 50,
      sitesLive: 11,
      callMinutesPerDay: 40,
      editsPerSite: 3,
      aiModel: "standard",
      codeDownload: true,
      prioritySupport: true,
      featureRequests: true,
    },
  },
  easyDollar: {
    name: "EasyDollar",
    price: "$11.99",
    priceNum: 11.99,
    limits: {
      leadsPerMonth: 1000,
      sitesPerMonth: 100,
      sitesLive: 25,
      callMinutesPerDay: 90,
      editsPerSite: 10,
      aiModel: "premium",
      codeDownload: true,
      prioritySupport: true,
      featureRequests: true,
    },
  },
  easyGrand: {
    name: "EasyGrand",
    price: "$19.99",
    priceNum: 19.99,
    limits: {
      leadsPerMonth: 999999,
      sitesPerMonth: 999999,
      sitesLive: 999999,
      callMinutesPerDay: 999999,
      editsPerSite: 999999,
      aiModel: "premium",
      codeDownload: true,
      prioritySupport: true,
      featureRequests: true,
    },
  },
};

export const PLAN_ORDER: PlanKey[] = ["free", "easyCents", "easyDollar", "easyGrand"];

export function getPlanLimits(plan: PlanKey): PlanLimits {
  return PLANS[plan]?.limits || PLANS.free.limits;
}

export function nextPlan(plan: PlanKey): PlanKey | null {
  const idx = PLAN_ORDER.indexOf(plan);
  return idx < PLAN_ORDER.length - 1 ? PLAN_ORDER[idx + 1] : null;
}

export function getLimitMessage(type: string, plan: PlanKey): string {
  const next = nextPlan(plan);
  const upgrade = next ? `Upgrade to ${PLANS[next].name} for more.` : "Upgrade your plan.";
  const msgs: Record<string, string> = {
    leads: `You've used all ${getPlanLimits(plan).leadsPerMonth} leads this month. ${upgrade}`,
    sites: `You've built your ${getPlanLimits(plan).sitesPerMonth} sites this month. ${upgrade}`,
    live: `You have ${getPlanLimits(plan).sitesLive} sites live. ${upgrade}`,
    calls: `You've used all ${getPlanLimits(plan).callMinutesPerDay} minutes of calls today. Resets tomorrow. ${upgrade}`,
    edits: `You've used all ${getPlanLimits(plan).editsPerSite} edits for this site. ${upgrade}`,
    codeDownload: "Code download is available on EasyCents and above.",
  };
  return msgs[type] || "Limit reached. " + upgrade;
}
