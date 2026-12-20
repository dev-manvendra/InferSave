import { calculateMonthlyCostMetrics } from "../../features/cost-engine/calculations.ts";
import { matchCatalogModel } from "../../features/cost-engine/costService.ts";
import {
  MODEL_CATALOG,
  type ProviderCatalog,
} from "../../features/model-catalog/data/modelCatalog.ts";
import { confirmedWorkloadLineSchema } from "../../features/workload/schemas/workloadSchema.ts";
import type { WorkloadLineItem } from "../../features/workload/types.ts";
import type { BatchOptimizationResult } from "../types/optimization.ts";

export function analyzeBatchProcessingForLine(
  line: WorkloadLineItem,
  catalog: ProviderCatalog[] = MODEL_CATALOG
): BatchOptimizationResult {
  const validated = confirmedWorkloadLineSchema.safeParse(line);
  if (!validated.success) {
    return {
      lineId: line.id,
      lineName: line.name,
      providerName: line.provider,
      modelDisplayName: line.model,
      eligible: false,
      eligibilityReason: "UNPRICED",
      batchProcessedPct: 0,
      batchRequestsMonthly: 0,
      realtimeRequestsMonthly: 0,
      estimatedSavings: { monthlyUsd: 0, annualUsd: 0, percentage: 0 },
      tradeOffs: [],
      recommendation:
        "Supply missing request and token counts to evaluate batch processing eligibility.",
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
      batchProcessedPct: 0,
      batchRequestsMonthly: 0,
      realtimeRequestsMonthly: confirmed.monthlyRequests,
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
      batchProcessedPct: 0,
      batchRequestsMonthly: 0,
      realtimeRequestsMonthly: confirmed.monthlyRequests,
      estimatedSavings: { monthlyUsd: 0, annualUsd: 0, percentage: 0 },
      tradeOffs: [],
      recommendation: `Pricing rates are missing or invalid for "${pricing.displayName}".`,
    };
  }
  const batchEligiblePct = confirmed.batchEligiblePct;

  if (batchEligiblePct <= 0) {
    return {
      lineId: confirmed.id,
      lineName: confirmed.name,
      providerName,
      modelDisplayName: pricing.displayName,
      eligible: false,
      eligibilityReason: "NO_BATCH_ELIGIBLE_REQUESTS",
      batchProcessedPct: 0,
      batchRequestsMonthly: 0,
      realtimeRequestsMonthly: confirmed.monthlyRequests,
      estimatedSavings: { monthlyUsd: 0, annualUsd: 0, percentage: 0 },
      tradeOffs: [
        "All requests require synchronous real-time responses based on current workload settings.",
      ],
      recommendation:
        "No requests are marked as eligible for delayed processing. If any offline jobs (e.g. summaries, evals, enrichment) can tolerate asynchronous turnaround, increase the batch-eligible percentage.",
    };
  }

  if (pricing.batchInput === null || pricing.batchOutput === null) {
    return {
      lineId: confirmed.id,
      lineName: confirmed.name,
      providerName,
      modelDisplayName: pricing.displayName,
      eligible: false,
      eligibilityReason: "UNSUPPORTED_BY_MODEL",
      batchProcessedPct: 0,
      batchRequestsMonthly: 0,
      realtimeRequestsMonthly: confirmed.monthlyRequests,
      estimatedSavings: { monthlyUsd: 0, annualUsd: 0, percentage: 0 },
      tradeOffs: [
        `${pricing.displayName} (${providerName}) does not publish batch API pricing in the catalog.`,
      ],
      recommendation: `${pricing.displayName} does not support verified batch pricing. Consider routing async jobs to a batch-enabled model.`,
    };
  }

  const batchRequestsMonthly = Math.round(
    confirmed.monthlyRequests * (batchEligiblePct / 100)
  );
  const realtimeRequestsMonthly =
    confirmed.monthlyRequests - batchRequestsMonthly;

  const baselineCost = calculateMonthlyCostMetrics({
    monthlyRequests: confirmed.monthlyRequests,
    avgInputTokens: confirmed.avgInputTokens,
    avgOutputTokens: confirmed.avgOutputTokens,
    inputPricePer1M: pricing.input,
    outputPricePer1M: pricing.output,
  }).totalMonthlyCost;

  const batchPortionCost = calculateMonthlyCostMetrics({
    monthlyRequests: batchRequestsMonthly,
    avgInputTokens: confirmed.avgInputTokens,
    avgOutputTokens: confirmed.avgOutputTokens,
    inputPricePer1M: pricing.batchInput,
    outputPricePer1M: pricing.batchOutput,
  }).totalMonthlyCost;

  const realtimePortionCost = calculateMonthlyCostMetrics({
    monthlyRequests: realtimeRequestsMonthly,
    avgInputTokens: confirmed.avgInputTokens,
    avgOutputTokens: confirmed.avgOutputTokens,
    inputPricePer1M: pricing.input,
    outputPricePer1M: pricing.output,
  }).totalMonthlyCost;

  const optimizedCost = batchPortionCost + realtimePortionCost;
  const netMonthlySavings = baselineCost - optimizedCost;

  if (netMonthlySavings <= 0.0001) {
    return {
      lineId: confirmed.id,
      lineName: confirmed.name,
      providerName,
      modelDisplayName: pricing.displayName,
      eligible: false,
      eligibilityReason: "NOT_COST_EFFECTIVE",
      batchProcessedPct: 0,
      batchRequestsMonthly: 0,
      realtimeRequestsMonthly: confirmed.monthlyRequests,
      estimatedSavings: { monthlyUsd: 0, annualUsd: 0, percentage: 0 },
      tradeOffs: [],
      recommendation: `Batch pricing on ${pricing.displayName} does not yield net savings at current rates.`,
    };
  }

  const netAnnualSavings = netMonthlySavings * 12;
  const savingsPct =
    baselineCost > 0 ? (netMonthlySavings / baselineCost) * 100 : 0;

  const tradeOffs: string[] = [
    "Batch requests run asynchronously (typically within a 24-hour completion window) and are unsuitable for interactive user-facing calls.",
    "Requires job queuing, status polling, or webhook handling to ingest batch results.",
  ];

  if (realtimeRequestsMonthly > 0) {
    tradeOffs.push(
      `Remaining ${realtimeRequestsMonthly.toLocaleString("en-US")} requests/mo (${(100 - batchEligiblePct).toFixed(0)}%) stay on synchronous pricing.`
    );
  }

  if (pricing.notes.toLowerCase().includes("does not stack")) {
    tradeOffs.push(
      "Provider note: batch discount does not stack with prompt-caching discounts on the same requests."
    );
  }

  return {
    lineId: confirmed.id,
    lineName: confirmed.name,
    providerName,
    modelDisplayName: pricing.displayName,
    eligible: true,
    eligibilityReason: "ELIGIBLE",
    batchProcessedPct: batchEligiblePct,
    batchRequestsMonthly,
    realtimeRequestsMonthly,
    estimatedSavings: {
      monthlyUsd: netMonthlySavings,
      annualUsd: netAnnualSavings,
      percentage: savingsPct,
    },
    tradeOffs,
    recommendation: `Route ${batchEligiblePct}% (${batchRequestsMonthly.toLocaleString("en-US")} requests/mo) to ${pricing.displayName}'s Batch API to save $${netMonthlySavings.toFixed(2)}/mo (${savingsPct.toFixed(1)}% of line spend).`,
  };
}

export function analyzeBatchProcessing(
  lines: WorkloadLineItem[],
  catalog: ProviderCatalog[] = MODEL_CATALOG
): BatchOptimizationResult[] {
  return lines.map((line) => analyzeBatchProcessingForLine(line, catalog));
}
