import { calculateMonthlyCostMetrics } from "../../features/cost-engine/calculations.ts";
import { matchCatalogModel } from "../../features/cost-engine/costService.ts";
import {
  MODEL_CATALOG,
  type ProviderCatalog,
} from "../../features/model-catalog/data/modelCatalog.ts";
import { confirmedWorkloadLineSchema } from "../../features/workload/schemas/workloadSchema.ts";
import type { WorkloadLineItem } from "../../features/workload/types.ts";
import type { CachingOptimizationResult } from "../types/optimization.ts";

const TOKENS_PER_MILLION = 1_000_000;
const HOURS_PER_MONTH = 720;

const MIN_CACHEABLE_TOKENS_BY_PROVIDER: Record<string, number> = {
  openai: 1_024,
  anthropic: 1_024,
  "google-gemini": 1_024,
  mistral: 1_024,
  deepseek: 1_024,
  groq: 1_024,
  together: 1_024,
};

// Conservative assumption for explicit cache-write models: 95% cache hit, 5% cache write/refresh
const EXPLICIT_CACHE_HIT_RATIO = 0.95;

function getStorageRatePer1MHour(providerId: string, notes: string): number {
  if (
    providerId === "google-gemini" &&
    notes.toLowerCase().includes("storage billed")
  ) {
    return 1.0;
  }
  return 0;
}

export function analyzePromptCachingForLine(
  line: WorkloadLineItem,
  catalog: ProviderCatalog[] = MODEL_CATALOG
): CachingOptimizationResult {
  const validated = confirmedWorkloadLineSchema.safeParse(line);
  if (!validated.success) {
    return {
      lineId: line.id,
      lineName: line.name,
      providerName: line.provider,
      modelDisplayName: line.model,
      eligible: false,
      eligibilityReason: "UNPRICED",
      minCacheableTokens: 1_024,
      repeatedPrefixTokensPerRequest: 0,
      estimatedCachedTokensMonthly: 0,
      additionalCharges: { cacheWriteCost: 0, cacheStorageCost: 0, total: 0 },
      netSavings: {
        monthlyUsd: 0,
        annualUsd: 0,
        percentage: 0,
        percentageOfLineSpend: 0,
      },
      recommendation:
        "Supply missing request and token counts to evaluate prompt caching eligibility.",
    };
  }

  const confirmed = validated.data;
  const lookup = matchCatalogModel(confirmed.provider, confirmed.model, catalog);
  if (!lookup.match) {
    return {
      lineId: confirmed.id,
      lineName: confirmed.name,
      providerName: confirmed.provider,
      modelDisplayName: confirmed.model,
      eligible: false,
      eligibilityReason: "UNPRICED",
      minCacheableTokens: 1_024,
      repeatedPrefixTokensPerRequest: 0,
      estimatedCachedTokensMonthly: 0,
      additionalCharges: { cacheWriteCost: 0, cacheStorageCost: 0, total: 0 },
      netSavings: {
        monthlyUsd: 0,
        annualUsd: 0,
        percentage: 0,
        percentageOfLineSpend: 0,
      },
      recommendation: `Model "${confirmed.model}" was not found in the catalog.`,
    };
  }

  const { providerId, providerName, pricing } = lookup.match;
  if (
    !Number.isFinite(pricing.input) ||
    pricing.input < 0 ||
    !Number.isFinite(pricing.output) ||
    pricing.output < 0
  ) {
    return {
      lineId: confirmed.id,
      lineName: confirmed.name,
      providerName,
      modelDisplayName: pricing.displayName,
      eligible: false,
      eligibilityReason: "UNPRICED",
      minCacheableTokens: 1_024,
      repeatedPrefixTokensPerRequest: 0,
      estimatedCachedTokensMonthly: 0,
      additionalCharges: { cacheWriteCost: 0, cacheStorageCost: 0, total: 0 },
      netSavings: {
        monthlyUsd: 0,
        annualUsd: 0,
        percentage: 0,
        percentageOfLineSpend: 0,
      },
      recommendation: `Pricing rates are missing or invalid for "${pricing.displayName}".`,
    };
  }
  const minCacheableTokens = MIN_CACHEABLE_TOKENS_BY_PROVIDER[providerId] ?? 1_024;
  const repeatedPrefixTokensPerRequest = Math.round(
    confirmed.avgInputTokens * (confirmed.repeatedPrefixPct / 100)
  );

  if (confirmed.repeatedPrefixPct <= 0 || repeatedPrefixTokensPerRequest <= 0) {
    return {
      lineId: confirmed.id,
      lineName: confirmed.name,
      providerName,
      modelDisplayName: pricing.displayName,
      eligible: false,
      eligibilityReason: "NO_REPEATED_PREFIX",
      minCacheableTokens,
      repeatedPrefixTokensPerRequest: 0,
      estimatedCachedTokensMonthly: 0,
      additionalCharges: { cacheWriteCost: 0, cacheStorageCost: 0, total: 0 },
      netSavings: {
        monthlyUsd: 0,
        annualUsd: 0,
        percentage: 0,
        percentageOfLineSpend: 0,
      },
      recommendation:
        "No repeated input prefix was specified. If you share a system prompt or RAG context across calls, increase the repeated prefix percentage to model caching savings.",
    };
  }

  if (pricing.cachedInput === null) {
    return {
      lineId: confirmed.id,
      lineName: confirmed.name,
      providerName,
      modelDisplayName: pricing.displayName,
      eligible: false,
      eligibilityReason: "UNSUPPORTED_BY_MODEL",
      minCacheableTokens,
      repeatedPrefixTokensPerRequest,
      estimatedCachedTokensMonthly: 0,
      additionalCharges: { cacheWriteCost: 0, cacheStorageCost: 0, total: 0 },
      netSavings: {
        monthlyUsd: 0,
        annualUsd: 0,
        percentage: 0,
        percentageOfLineSpend: 0,
      },
      recommendation: `${pricing.displayName} (${providerName}) does not publish a cached-input discount in the catalog.`,
    };
  }

  if (repeatedPrefixTokensPerRequest < minCacheableTokens) {
    return {
      lineId: confirmed.id,
      lineName: confirmed.name,
      providerName,
      modelDisplayName: pricing.displayName,
      eligible: false,
      eligibilityReason: "BELOW_MIN_TOKENS",
      minCacheableTokens,
      repeatedPrefixTokensPerRequest,
      estimatedCachedTokensMonthly: 0,
      additionalCharges: { cacheWriteCost: 0, cacheStorageCost: 0, total: 0 },
      netSavings: {
        monthlyUsd: 0,
        annualUsd: 0,
        percentage: 0,
        percentageOfLineSpend: 0,
      },
      recommendation: `Repeated prefix is ${repeatedPrefixTokensPerRequest.toLocaleString("en-US")} tokens per request, below ${providerName}'s ${minCacheableTokens.toLocaleString("en-US")}-token minimum for prompt caching.`,
    };
  }

  const lineMetrics = calculateMonthlyCostMetrics({
    monthlyRequests: confirmed.monthlyRequests,
    avgInputTokens: confirmed.avgInputTokens,
    avgOutputTokens: confirmed.avgOutputTokens,
    inputPricePer1M: pricing.input,
    outputPricePer1M: pricing.output,
  });

  const monthlyRepeatedTokens =
    confirmed.monthlyRequests * repeatedPrefixTokensPerRequest;
  const hasExplicitWrites = pricing.cacheWrite5m !== null;
  const hitRatio = hasExplicitWrites ? EXPLICIT_CACHE_HIT_RATIO : 1;

  const estimatedCachedTokensMonthly = Math.round(
    monthlyRepeatedTokens * hitRatio
  );
  const cacheWriteTokens = monthlyRepeatedTokens - estimatedCachedTokensMonthly;

  const baselinePrefixCost =
    (monthlyRepeatedTokens * pricing.input) / TOKENS_PER_MILLION;
  const cachedReadCost =
    (estimatedCachedTokensMonthly * pricing.cachedInput) / TOKENS_PER_MILLION;

  const cacheWriteCost =
    pricing.cacheWrite5m !== null
      ? (cacheWriteTokens * pricing.cacheWrite5m) / TOKENS_PER_MILLION
      : 0;

  const storageRate = getStorageRatePer1MHour(providerId, pricing.notes);
  const cacheStorageCost =
    storageRate > 0
      ? (repeatedPrefixTokensPerRequest / TOKENS_PER_MILLION) *
        storageRate *
        HOURS_PER_MONTH
      : 0;

  const optimizedPrefixCost = cachedReadCost + cacheWriteCost + cacheStorageCost;
  const netMonthlySavings = baselinePrefixCost - optimizedPrefixCost;

  if (netMonthlySavings <= 0.0001) {
    return {
      lineId: confirmed.id,
      lineName: confirmed.name,
      providerName,
      modelDisplayName: pricing.displayName,
      eligible: false,
      eligibilityReason: "NOT_COST_EFFECTIVE",
      minCacheableTokens,
      repeatedPrefixTokensPerRequest,
      estimatedCachedTokensMonthly,
      additionalCharges: {
        cacheWriteCost,
        cacheStorageCost,
        total: cacheWriteCost + cacheStorageCost,
      },
      netSavings: {
        monthlyUsd: 0,
        annualUsd: 0,
        percentage: 0,
        percentageOfLineSpend: 0,
      },
      recommendation: `At current request volume, cache write/storage charges ($${(cacheWriteCost + cacheStorageCost).toFixed(2)}/mo) outweigh the read discount on ${pricing.displayName}.`,
    };
  }

  const netAnnualSavings = netMonthlySavings * 12;
  const percentageOfLineSpend =
    lineMetrics.totalMonthlyCost > 0
      ? (netMonthlySavings / lineMetrics.totalMonthlyCost) * 100
      : 0;

  return {
    lineId: confirmed.id,
    lineName: confirmed.name,
    providerName,
    modelDisplayName: pricing.displayName,
    eligible: true,
    eligibilityReason: "ELIGIBLE",
    minCacheableTokens,
    repeatedPrefixTokensPerRequest,
    estimatedCachedTokensMonthly,
    additionalCharges: {
      cacheWriteCost,
      cacheStorageCost,
      total: cacheWriteCost + cacheStorageCost,
    },
    netSavings: {
      monthlyUsd: netMonthlySavings,
      annualUsd: netAnnualSavings,
      percentage: percentageOfLineSpend,
      percentageOfLineSpend,
    },
    recommendation: `Enable prompt caching on ${pricing.displayName} for the ${repeatedPrefixTokensPerRequest.toLocaleString("en-US")}-token repeated prefix to save $${netMonthlySavings.toFixed(2)}/mo (${percentageOfLineSpend.toFixed(1)}% of line spend).`,
  };
}

export function analyzePromptCaching(
  lines: WorkloadLineItem[],
  catalog: ProviderCatalog[] = MODEL_CATALOG
): CachingOptimizationResult[] {
  return lines.map((line) => analyzePromptCachingForLine(line, catalog));
}
