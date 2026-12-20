import { calculateMonthlyCostMetrics } from "../../features/cost-engine/calculations.ts";
import { matchCatalogModel } from "../../features/cost-engine/costService.ts";
import {
  MODEL_CATALOG,
  type ProviderCatalog,
} from "../../features/model-catalog/data/modelCatalog.ts";
import { confirmedWorkloadLineSchema } from "../../features/workload/schemas/workloadSchema.ts";
import type { WorkloadLineItem } from "../../features/workload/types.ts";
import type { CapacityOptimizationResult } from "../types/optimization.ts";

export const ASSUMED_COMMITTED_DISCOUNT_PCT = 20;
const MIN_TOKENS_FOR_CAPACITY = 100_000_000;
const MIN_MONTHLY_SPEND_FOR_CAPACITY_USD = 500;

const COMMITMENT_CAVEAT =
  "Assumes a 20% committed-capacity discount against eligible list-price usage. This is not a guaranteed saving: actual discounts depend on provider-specific contract terms, minimum spend or provisioned-throughput commitments, term length, and steady baseline utilization.";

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
      isGuaranteed: false,
      monthlyTokens: 0,
      eligibleSpend: 0,
      recommendedTierLabel: "None",
      discountPct: 0,
      estimatedDiscount: { monthlyUsd: 0, annualUsd: 0, percentage: 0 },
      netCost: 0,
      commitmentCaveat: COMMITMENT_CAVEAT,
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
      isGuaranteed: false,
      monthlyTokens: 0,
      eligibleSpend: 0,
      recommendedTierLabel: "None",
      discountPct: 0,
      estimatedDiscount: { monthlyUsd: 0, annualUsd: 0, percentage: 0 },
      netCost: 0,
      commitmentCaveat: COMMITMENT_CAVEAT,
      estimatedSavings: { monthlyUsd: 0, annualUsd: 0, percentage: 0 },
      tradeOffs: [],
      recommendation: `Model "${confirmed.model}" was not found in the catalog.`,
    };
  }

  const { providerName, pricing } = lookup.match;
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
      isGuaranteed: false,
      monthlyTokens: 0,
      eligibleSpend: 0,
      recommendedTierLabel: "None",
      discountPct: 0,
      estimatedDiscount: { monthlyUsd: 0, annualUsd: 0, percentage: 0 },
      netCost: 0,
      commitmentCaveat: COMMITMENT_CAVEAT,
      estimatedSavings: { monthlyUsd: 0, annualUsd: 0, percentage: 0 },
      tradeOffs: [],
      recommendation: `Pricing rates are missing or invalid for "${pricing.displayName}".`,
    };
  }
  const metrics = calculateMonthlyCostMetrics({
    monthlyRequests: confirmed.monthlyRequests,
    avgInputTokens: confirmed.avgInputTokens,
    avgOutputTokens: confirmed.avgOutputTokens,
    inputPricePer1M: pricing.input,
    outputPricePer1M: pricing.output,
  });

  const eligibleSpend = metrics.totalMonthlyCost;
  const meetsVolumeOrSpend =
    metrics.totalMonthlyTokens >= MIN_TOKENS_FOR_CAPACITY ||
    eligibleSpend >= MIN_MONTHLY_SPEND_FOR_CAPACITY_USD;

  if (!meetsVolumeOrSpend) {
    return {
      lineId: confirmed.id,
      lineName: confirmed.name,
      providerName,
      modelDisplayName: pricing.displayName,
      eligible: false,
      eligibilityReason: "BELOW_VOLUME_THRESHOLD",
      isGuaranteed: false,
      monthlyTokens: metrics.totalMonthlyTokens,
      eligibleSpend,
      recommendedTierLabel: "Pay-as-you-go",
      discountPct: 0,
      estimatedDiscount: { monthlyUsd: 0, annualUsd: 0, percentage: 0 },
      netCost: eligibleSpend,
      commitmentCaveat: COMMITMENT_CAVEAT,
      estimatedSavings: { monthlyUsd: 0, annualUsd: 0, percentage: 0 },
      tradeOffs: [],
      recommendation: `Monthly usage (${(metrics.totalMonthlyTokens / 1_000_000).toFixed(1)}M tokens, $${eligibleSpend.toFixed(2)}/mo) is below the threshold where committed-capacity agreements typically apply.`,
    };
  }

  const monthlyDiscount =
    eligibleSpend * (ASSUMED_COMMITTED_DISCOUNT_PCT / 100);
  const annualDiscount = monthlyDiscount * 12;
  const netCost = Math.max(0, eligibleSpend - monthlyDiscount);

  const estimatedDiscount = {
    monthlyUsd: monthlyDiscount,
    annualUsd: annualDiscount,
    percentage: ASSUMED_COMMITTED_DISCOUNT_PCT,
  };

  return {
    lineId: confirmed.id,
    lineName: confirmed.name,
    providerName,
    modelDisplayName: pricing.displayName,
    eligible: true,
    eligibilityReason: "ELIGIBLE",
    isGuaranteed: false,
    monthlyTokens: metrics.totalMonthlyTokens,
    eligibleSpend,
    recommendedTierLabel: "Committed Capacity / Provisioned Throughput (20% assumed)",
    discountPct: ASSUMED_COMMITTED_DISCOUNT_PCT,
    estimatedDiscount,
    netCost,
    commitmentCaveat: COMMITMENT_CAVEAT,
    estimatedSavings: estimatedDiscount,
    tradeOffs: [
      "Requires an upfront monthly or annual spend/throughput commitment with the provider.",
      "Under-utilized reserved capacity still incurs the committed baseline fee, so savings are not guaranteed if traffic fluctuates.",
    ],
    recommendation: `Potential (non-guaranteed) ${ASSUMED_COMMITTED_DISCOUNT_PCT}% committed-capacity discount on $${eligibleSpend.toFixed(2)}/mo list-price usage: ~$${monthlyDiscount.toFixed(2)}/mo off ($${netCost.toFixed(2)}/mo net), subject to provider commitment terms.`,
  };
}

export function analyzeCommittedCapacity(
  lines: WorkloadLineItem[],
  catalog: ProviderCatalog[] = MODEL_CATALOG
): CapacityOptimizationResult[] {
  return lines.map((line) => analyzeCommittedCapacityForLine(line, catalog));
}
