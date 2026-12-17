export type AllowanceRejectionReason = "RATE_LIMITED" | "DAILY_CAP_REACHED";

export interface AllowanceCheckResult {
  allowed: boolean;
  reason?: AllowanceRejectionReason;
  retryAfterSeconds?: number;
  remainingRequests: number;
  remainingBudgetUsd: number;
}

interface RateBucket {
  timestamps: number[];
}

const WINDOW_MS = 60_000;
const MAX_REQUESTS_PER_WINDOW = Number(
  process.env.LLM_RATE_LIMIT_PER_MIN ?? 10
);
const DAILY_SPEND_CAP_USD = Number(
  process.env.LLM_DAILY_SPEND_CAP_USD ?? 2.0
);

// Conservative per-token rates for Gemini Flash-Lite fallback accounting
const INPUT_COST_PER_1M_USD = 0.1;
const OUTPUT_COST_PER_1M_USD = 0.4;
const ESTIMATED_MAX_CALL_COST_USD = 0.005;

const ipBuckets = new Map<string, RateBucket>();

let currentDayKey = getUtcDayKey();
let dailySpendUsd = 0;

function getUtcDayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function resetDailyBudgetIfNeeded(): void {
  const today = getUtcDayKey();
  if (today !== currentDayKey) {
    currentDayKey = today;
    dailySpendUsd = 0;
  }
}

export function getClientIdentifier(headers: Headers): string {
  const forwardedFor = headers.get("x-forwarded-for");
  if (forwardedFor) {
    const firstIp = forwardedFor.split(",")[0]?.trim();
    if (firstIp) return firstIp;
  }
  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "anonymous";
}

export function checkIntakeAllowance(clientId: string): AllowanceCheckResult {
  resetDailyBudgetIfNeeded();

  const remainingBudgetUsd = Math.max(0, DAILY_SPEND_CAP_USD - dailySpendUsd);
  if (dailySpendUsd + ESTIMATED_MAX_CALL_COST_USD > DAILY_SPEND_CAP_USD) {
    return {
      allowed: false,
      reason: "DAILY_CAP_REACHED",
      remainingRequests: 0,
      remainingBudgetUsd,
    };
  }

  const now = Date.now();
  const bucket = ipBuckets.get(clientId) ?? { timestamps: [] };
  bucket.timestamps = bucket.timestamps.filter((ts) => now - ts < WINDOW_MS);

  if (bucket.timestamps.length >= MAX_REQUESTS_PER_WINDOW) {
    const oldest = bucket.timestamps[0] ?? now;
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((WINDOW_MS - (now - oldest)) / 1000)
    );
    ipBuckets.set(clientId, bucket);
    return {
      allowed: false,
      reason: "RATE_LIMITED",
      retryAfterSeconds,
      remainingRequests: 0,
      remainingBudgetUsd,
    };
  }

  bucket.timestamps.push(now);
  ipBuckets.set(clientId, bucket);

  return {
    allowed: true,
    remainingRequests: Math.max(
      0,
      MAX_REQUESTS_PER_WINDOW - bucket.timestamps.length
    ),
    remainingBudgetUsd,
  };
}

export function recordIntakeSpend(usage?: {
  promptTokens?: number;
  candidatesTokens?: number;
}): number {
  resetDailyBudgetIfNeeded();

  const promptCost =
    ((usage?.promptTokens ?? 1_500) / 1_000_000) * INPUT_COST_PER_1M_USD;
  const outputCost =
    ((usage?.candidatesTokens ?? 600) / 1_000_000) * OUTPUT_COST_PER_1M_USD;
  const totalCost = Math.max(0.0001, promptCost + outputCost);

  dailySpendUsd += totalCost;
  return totalCost;
}
