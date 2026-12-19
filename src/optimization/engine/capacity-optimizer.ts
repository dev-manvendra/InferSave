import { calculateMonthlyCostMetrics } from "../../features/cost-engine/calculations.ts";
import { matchCatalogModel } from "../../features/cost-engine/costService.ts";
import {
  MODEL_CATALOG,
  type ProviderCatalog,
} from "../../features/model-catalog/data/modelCatalog.ts";
import { confirmedWorkloadLineSchema } from "../../features/workload/schemas/workloadSchema.ts";
import type { WorkloadLineItem } from "../../features/workload/types.ts";
import type { CapacityOptimizationResult } from "../types/optimization.ts";

interface CapacityTier {
  minMonthlyTokens: number;
  label: string;
  discountPct: number;
}

const CAPACITY_TIERS: CapacityTier[] = [
  {
    minMonthlyTokens: 2_000_000_000,
    label: "Enterprise Provisioned Throughput (2B+ tokens/mo)",
    discountPct: 25,
  },
  {
    minMonthlyTokens: 500_000_000,
    label: "Reserved Capacity Tier (500M+ tokens/mo)",
    discountPct: 18,
  },
  {
    minMonthlyTokens: 100_000_000,
    label: "Committed Spend Tier (100M+ tokens/mo)",
    discountPct: 10,
  },
];

const MIN_TOKENS_FOR_CAPACITY = 100_000_000;

export function analyzeCommittedCapacityForLine(
  line: WorkloadLineItem,
  catalog: ProviderCatalog[] = MODEL_CATALOG
): CapacityOptimizationResult {
  const validated = confirmedWorkloadLineSchema.safeParse(line);
  if (!validated.success) {
    return {
      lineId: line.id,
      lineName: line.name,
      providerName: line.provider,
      modelDisplayName: line.model,
      eligible: false,
      eligibilityReason: "UNPRICED",
      monthlyTokens: 0,
      recommendedTierLabel: "None",
      discountPct: 0,
      estimatedSavings: { monthlyUsd: 0, annualUsd: 0, percentage: 0 },
      tradeOffs: [],
      recommendation:
        "Supply missing request and token counts to evaluate committed-capacity discounts.",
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
      monthlyTokens: 0,
      recommendedTierLabel: "None",
      discountPct: 0,
      estimatedSavings: { monthlyUsd: 0, annualUsd: 0, percentage: 0 },
      tradeOffs: [],
      recommendation: `Model "${confirmed.model}" was not found in the catalog.`,
    };
  }

  const { providerName, pricing } = lookup.match;
  const metrics = calculateMonthlyCostMetrics({
    monthlyRequests: confirmed.monthlyRequests,
    avgInputTokens: confirmed.avgInputTokens,
    avgOutputTokens: confirmed.avgOutputTokens,
    inputPricePer1M: pricing.input,
    outputPricePer1M: pricing.output,
  });

  const matchedTier = CAPACITY_TIERS.find(
    (tier) => metrics.totalMonthlyTokens >= tier.minMonthlyTokens
  );

  if (!matchedTier) {
    return {
      lineId: confirmed.id,
      lineName: confirmed.name,
      providerName,
      modelDisplayName: pricing.displayName,
      eligible: false,
      eligibilityReason: "BELOW_VOLUME_THRESHOLD",
      monthlyTokens: metrics.totalMonthlyTokens,
      recommendedTierLabel: "Pay-as-you-go",
      discountPct: 0,
      estimatedSavings: { monthlyUsd: 0, annualUsd: 0, percentage: 0 },
      tradeOffs: [],
      recommendation: `Monthly volume (${(metrics.totalMonthlyTokens / 1_000_000).toFixed(1)}M tokens) is below the ${(MIN_TOKENS_FOR_CAPACITY / 1_000_000).toFixed(0)}M-token threshold where committed capacity discounts typically apply.`,
    };
  }

  const monthlySavings =
    metrics.totalMonthlyCost * (matchedTier.discountPct / 100);
  const annualSavings = monthlySavings * 12;

  return {
    lineId: confirmed.id,
    lineName: confirmed.name,
    providerName,
    modelDisplayName: pricing.displayName,
    eligible: true,
    eligibilityReason: "ELIGIBLE",
    monthlyTokens: metrics.totalMonthlyTokens,
    recommendedTierLabel: matchedTier.label,
    discountPct: matchedTier.discountPct,
    estimatedSavings: {
      monthlyUsd: monthlySavings,
      annualUsd: annualSavings,
      percentage: matchedTier.discountPct,
    },
    tradeOffs: [
      "Requires a monthly or annual spend commitment (or provisioned throughput reservation) with the provider.",
      "Under-utilized reserved capacity still incurs the committed baseline fee.",
    ],
    recommendation: `With ${(metrics.totalMonthlyTokens / 1_000_000).toFixed(1)}M monthly tokens on ${pricing.displayName}, negotiate ${matchedTier.label} for an estimated ${matchedTier.discountPct}% discount ($${monthlySavings.toFixed(2)}/mo).`,
  };
}

export function analyzeCommittedCapacity(
  lines: WorkloadLineItem[],
  catalog: ProviderCatalog[] = MODEL_CATALOG
): CapacityOptimizationResult[] {
  return lines.map((line) => analyzeCommittedCapacityForLine(line, catalog));
}
