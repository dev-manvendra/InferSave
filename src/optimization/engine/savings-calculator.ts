import { calculateMonthlyCostMetrics } from "../../features/cost-engine/calculations.ts";
import {
  calculateWorkloadCosts,
  matchCatalogModel,
} from "../../features/cost-engine/costService.ts";
import {
  MODEL_CATALOG,
  VERIFIED_AT,
  type ModelPricing,
  type ProviderCatalog,
} from "../../features/model-catalog/data/modelCatalog.ts";
import type { ProviderId, WorkloadLineItem } from "../../features/workload/types.ts";
import type {
  AppliedOptimizationStep,
  OptimizationBreakdownItem,
  WorkloadOptimizationLineSummary,
  WorkloadOptimizationSummary,
} from "../types/optimization.ts";
import { analyzeBatchProcessingForLine } from "./batch-optimizer.ts";
import { analyzePromptCachingForLine } from "./caching-optimizer.ts";
import {
  analyzeCommittedCapacityForLine,
  ASSUMED_COMMITTED_DISCOUNT_PCT,
} from "./capacity-optimizer.ts";
import { recommendModelAlternativesForLine } from "./model-recommender.ts";
import { analyzeTieredRoutingForLine } from "./routing-optimizer.ts";

const HIGH_SAVINGS_MONTHLY_THRESHOLD_USD = 500;
const HIGH_SAVINGS_PCT_THRESHOLD = 25;

export const DOCUMENTED_OPTIMIZATION_ORDER = [
  "1. Architecture selection: apply the better of Model Alternative or Tiered Model Routing (mutually exclusive to prevent double-counting).",
  "2. Prompt Caching: recalculate cached-input reads, cache writes, and storage on the active model(s) from Step 1.",
  "3. Batch Processing: recalculate batch API discounts on the remaining eligible non-cached spend from Step 2.",
  "4. Committed Capacity: apply the assumed 20% discount to the remaining eligible list-price spend from Step 3.",
];

interface ActiveSlice {
  line: WorkloadLineItem;
  pricing: ModelPricing;
  monthlyCost: number;
  cachedInputShareOfCost: number;
  batchDoesNotStackWithCache: boolean;
}

function toWorkloadProviderId(catalogProviderId: string): ProviderId {
  if (catalogProviderId === "openai") return "openai";
  if (catalogProviderId === "anthropic") return "anthropic";
  if (catalogProviderId === "google-gemini") return "google";
  return "open_weight";
}

function computeSlicesCachingSavings(
  slices: ActiveSlice[],
  catalog: ProviderCatalog[]
): { savings: number; applied: boolean; reason: string } {
  let totalSavings = 0;
  let anyApplied = false;

  for (const slice of slices) {
    const result = analyzePromptCachingForLine(slice.line, catalog);
    if (result.eligible && result.netSavings.monthlyUsd > 0) {
      anyApplied = true;
      totalSavings += result.netSavings.monthlyUsd;
      slice.cachedInputShareOfCost =
        slice.monthlyCost > 0
          ? Math.min(1, result.netSavings.monthlyUsd / slice.monthlyCost)
          : 0;
      slice.monthlyCost = Math.max(
        0,
        slice.monthlyCost - result.netSavings.monthlyUsd
      );
    }
  }

  return {
    savings: totalSavings,
    applied: anyApplied,
    reason: anyApplied
      ? "Applied prompt caching on active model(s)."
      : "No eligible prompt caching savings on active model(s).",
  };
}

function computeSlicesBatchSavings(
  slices: ActiveSlice[],
  catalog: ProviderCatalog[]
): { savings: number; applied: boolean; reason: string } {
  let totalSavings = 0;
  let anyApplied = false;

  for (const slice of slices) {
    const result = analyzeBatchProcessingForLine(slice.line, catalog);
    if (!result.eligible || result.estimatedSavings.monthlyUsd <= 0) {
      continue;
    }

    // Recalculate batch savings against the post-caching cost on this slice.
    // If provider notes prohibit stacking batch + cache, avoid double-counting the cached portion.
    const baselineSliceCost = calculateMonthlyCostMetrics({
      monthlyRequests: slice.line.monthlyRequests ?? 0,
      avgInputTokens: slice.line.avgInputTokens ?? 0,
      avgOutputTokens: slice.line.avgOutputTokens ?? 0,
      inputPricePer1M: slice.pricing.input,
      outputPricePer1M: slice.pricing.output,
    }).totalMonthlyCost;

    const batchReductionRate =
      baselineSliceCost > 0
        ? result.estimatedSavings.monthlyUsd / baselineSliceCost
        : 0;

    const eligibleCostPool = slice.batchDoesNotStackWithCache
      ? slice.monthlyCost * (1 - slice.cachedInputShareOfCost)
      : slice.monthlyCost;

    const recalculatedBatchSavings = eligibleCostPool * batchReductionRate;
    if (recalculatedBatchSavings > 0) {
      anyApplied = true;
      totalSavings += recalculatedBatchSavings;
      slice.monthlyCost = Math.max(
        0,
        slice.monthlyCost - recalculatedBatchSavings
      );
    }
  }

  return {
    savings: totalSavings,
    applied: anyApplied,
    reason: anyApplied
      ? "Applied batch API pricing on eligible async requests."
      : "No eligible batch processing savings on active model(s).",
  };
}

export function calculateWorkloadOptimizations(
  lines: WorkloadLineItem[],
  catalog: ProviderCatalog[] = MODEL_CATALOG
): WorkloadOptimizationSummary {
  const costResult = calculateWorkloadCosts(lines, catalog);

  let currentMonthlyCost = 0;
  let optimizedMonthlyCost = 0;

  let modelAltTotal = 0;
  let routingTotal = 0;
  let cachingTotal = 0;
  let batchTotal = 0;
  let capacityTotal = 0;

  const lineSummaries: WorkloadOptimizationLineSummary[] = lines.map(
    (line, idx) => {
      const costLine = costResult.lines[idx];
      const baselineMonthlyCost =
        costLine && costLine.status === "calculated"
          ? costLine.metrics.totalMonthlyCost
          : 0;

      const modelRecommendations = recommendModelAlternativesForLine(
        line,
        catalog
      );
      const caching = analyzePromptCachingForLine(line, catalog);
      const batch = analyzeBatchProcessingForLine(line, catalog);
      const routing = analyzeTieredRoutingForLine(line, catalog);
      const capacity = analyzeCommittedCapacityForLine(line, catalog);

      if (baselineMonthlyCost <= 0 || costLine.status !== "calculated") {
        return {
          lineId: line.id,
          lineName: line.name,
          baselineMonthlyCost: 0,
          optimizedMonthlyCost: 0,
          monthlySavings: 0,
          annualSavings: 0,
          savingsPct: 0,
          hasApplicableOptimizations: false,
          steps: [],
          modelRecommendations,
          caching,
          batch,
          routing,
          capacity,
        };
      }

      const steps: AppliedOptimizationStep[] = [];
      let activeCost = baselineMonthlyCost;

      // Step 1: Choose the higher-impact compatible architecture between Model Alternative and Tiered Routing.
      const topAlt = modelRecommendations.alternatives[0];
      const altSavings = topAlt ? topAlt.estimatedSavings.monthlyUsd : 0;
      const routingSavings = routing.eligible
        ? routing.estimatedSavings.monthlyUsd
        : 0;

      let activeSlices: ActiveSlice[] = [];
      let step1Strategy: "model_alternatives" | "tiered_routing" =
        "model_alternatives";

      if (altSavings >= routingSavings && topAlt) {
        step1Strategy = "model_alternatives";
        const matched = matchCatalogModel(
          topAlt.recommendedModel.providerId,
          topAlt.recommendedModel.modelId,
          catalog
        );
        const targetPricing = matched.match?.pricing ?? costLine.matchedModel.pricing;
        const nextLine: WorkloadLineItem = {
          ...line,
          provider: toWorkloadProviderId(topAlt.recommendedModel.providerId),
          model: topAlt.recommendedModel.modelId,
        };
        const nextCost = topAlt.recommendedModel.monthlyCost;
        const stepSavings = Math.max(0, activeCost - nextCost);

        activeSlices = [
          {
            line: nextLine,
            pricing: targetPricing,
            monthlyCost: nextCost,
            cachedInputShareOfCost: 0,
            batchDoesNotStackWithCache: targetPricing.notes
              .toLowerCase()
              .includes("does not stack"),
          },
        ];

        steps.push({
          step: 1,
          strategy: "model_alternatives",
          label: "Model Alternative",
          applied: stepSavings > 0,
          reason: `Switched to ${topAlt.recommendedModel.displayName}.`,
          costBefore: activeCost,
          costAfter: nextCost,
          monthlySavings: stepSavings,
          annualSavings: stepSavings * 12,
        });
        modelAltTotal += stepSavings;
        activeCost = nextCost;
      } else if (routingSavings > 0 && routing.eligible) {
        step1Strategy = "tiered_routing";
        activeSlices = routing.modelAllocation.map((alloc) => {
          const matched = matchCatalogModel(
            alloc.model.providerId,
            alloc.model.modelId,
            catalog
          );
          const slicePricing =
            matched.match?.pricing ?? costLine.matchedModel.pricing;
          return {
            line: {
              ...line,
              provider: toWorkloadProviderId(alloc.model.providerId),
              model: alloc.model.modelId,
              monthlyRequests: alloc.monthlyRequests,
            },
            pricing: slicePricing,
            monthlyCost: alloc.model.monthlyCost,
            cachedInputShareOfCost: 0,
            batchDoesNotStackWithCache: slicePricing.notes
              .toLowerCase()
              .includes("does not stack"),
          };
        });

        const nextCost = routing.estimatedMonthlyCost;
        const stepSavings = Math.max(0, activeCost - nextCost);

        steps.push({
          step: 1,
          strategy: "tiered_routing",
          label: "Tiered Model Routing",
          applied: stepSavings > 0,
          reason: routing.proposedStrategy,
          costBefore: activeCost,
          costAfter: nextCost,
          monthlySavings: stepSavings,
          annualSavings: stepSavings * 12,
        });
        routingTotal += stepSavings;
        activeCost = nextCost;
      } else {
        activeSlices = [
          {
            line,
            pricing: costLine.matchedModel.pricing,
            monthlyCost: activeCost,
            cachedInputShareOfCost: 0,
            batchDoesNotStackWithCache: costLine.matchedModel.pricing.notes
              .toLowerCase()
              .includes("does not stack"),
          },
        ];

        steps.push({
          step: 1,
          strategy: step1Strategy,
          label: "Model Alternative / Routing",
          applied: false,
          reason: "Current model is already optimal for the quality tier.",
          costBefore: activeCost,
          costAfter: activeCost,
          monthlySavings: 0,
          annualSavings: 0,
        });
      }

      // Step 2: Prompt Caching recalculated on active slice(s)
      const costBeforeCaching = activeCost;
      const cachingStep = computeSlicesCachingSavings(activeSlices, catalog);
      activeCost = activeSlices.reduce((sum, s) => sum + s.monthlyCost, 0);
      const cachingMonthlySavings = Math.max(0, costBeforeCaching - activeCost);
      cachingTotal += cachingMonthlySavings;
      steps.push({
        step: 2,
        strategy: "prompt_caching",
        label: "Prompt Caching",
        applied: cachingStep.applied && cachingMonthlySavings > 0,
        reason: cachingStep.reason,
        costBefore: costBeforeCaching,
        costAfter: activeCost,
        monthlySavings: cachingMonthlySavings,
        annualSavings: cachingMonthlySavings * 12,
      });

      // Step 3: Batch Processing recalculated on remaining post-cache cost
      const costBeforeBatch = activeCost;
      const batchStep = computeSlicesBatchSavings(activeSlices, catalog);
      activeCost = activeSlices.reduce((sum, s) => sum + s.monthlyCost, 0);
      const batchMonthlySavings = Math.max(0, costBeforeBatch - activeCost);
      batchTotal += batchMonthlySavings;
      steps.push({
        step: 3,
        strategy: "batch_processing",
        label: "Batch Processing",
        applied: batchStep.applied && batchMonthlySavings > 0,
        reason: batchStep.reason,
        costBefore: costBeforeBatch,
        costAfter: activeCost,
        monthlySavings: batchMonthlySavings,
        annualSavings: batchMonthlySavings * 12,
      });

      // Step 4: Committed Capacity (assumed 20% discount) recalculated on remaining spend
      // Only eligible if post-optimization spend or token volume still meets commitment thresholds
      const costBeforeCapacity = activeCost;
      const capacityEligibleOnRemaining =
        capacity.eligible &&
        (costBeforeCapacity >= 500 || capacity.monthlyTokens >= 100_000_000);
      const capacitySavings =
        capacityEligibleOnRemaining && activeCost > 0
          ? activeCost * (ASSUMED_COMMITTED_DISCOUNT_PCT / 100)
          : 0;
      activeCost = Math.max(0, activeCost - capacitySavings);
      capacityTotal += capacitySavings;
      steps.push({
        step: 4,
        strategy: "committed_capacity",
        label: "Committed Capacity (20% assumed)",
        applied: capacitySavings > 0,
        reason: capacityEligibleOnRemaining
          ? "Applied assumed 20% committed-capacity discount (subject to contract terms)."
          : "Post-optimization spend and volume are below committed-capacity thresholds.",
        costBefore: costBeforeCapacity,
        costAfter: activeCost,
        monthlySavings: capacitySavings,
        annualSavings: capacitySavings * 12,
      });

      const lineMonthlySavings = Math.max(0, baselineMonthlyCost - activeCost);
      const lineAnnualSavings = lineMonthlySavings * 12;
      const lineSavingsPct =
        baselineMonthlyCost > 0
          ? (lineMonthlySavings / baselineMonthlyCost) * 100
          : 0;

      currentMonthlyCost += baselineMonthlyCost;
      optimizedMonthlyCost += activeCost;

      return {
        lineId: line.id,
        lineName: line.name,
        baselineMonthlyCost,
        optimizedMonthlyCost: activeCost,
        monthlySavings: lineMonthlySavings,
        annualSavings: lineAnnualSavings,
        savingsPct: lineSavingsPct,
        hasApplicableOptimizations: steps.some((s) => s.applied),
        steps,
        modelRecommendations,
        caching,
        batch,
        routing,
        capacity,
      };
    }
  );

  const totalMonthlySavings = Math.max(
    0,
    currentMonthlyCost - optimizedMonthlyCost
  );
  const totalAnnualSavings = totalMonthlySavings * 12;
  const totalSavingsPct =
    currentMonthlyCost > 0 ? (totalMonthlySavings / currentMonthlyCost) * 100 : 0;

  const toShare = (monthly: number) =>
    totalMonthlySavings > 0 ? (monthly / totalMonthlySavings) * 100 : 0;

  let runningCost = currentMonthlyCost;
  const buildBreakdownItem = (
    step: number,
    strategy: OptimizationBreakdownItem["strategy"],
    label: string,
    savings: number
  ): OptimizationBreakdownItem => {
    const costBefore = runningCost;
    const costAfter = Math.max(0, costBefore - savings);
    runningCost = costAfter;
    return {
      step,
      strategy,
      label,
      costBefore,
      costAfter,
      monthlySavings: savings,
      annualSavings: savings * 12,
      shareOfSavingsPct: toShare(savings),
    };
  };

  const breakdown: OptimizationBreakdownItem[] = [
    buildBreakdownItem(1, "model_alternatives", "Model Alternatives", modelAltTotal),
    buildBreakdownItem(1, "tiered_routing", "Tiered Model Routing", routingTotal),
    buildBreakdownItem(2, "prompt_caching", "Prompt Caching", cachingTotal),
    buildBreakdownItem(3, "batch_processing", "Batch Processing", batchTotal),
    buildBreakdownItem(
      4,
      "committed_capacity",
      "Committed Capacity (20% assumed)",
      capacityTotal
    ),
  ];

  const highSavingsEligible =
    totalMonthlySavings >= HIGH_SAVINGS_MONTHLY_THRESHOLD_USD ||
    totalSavingsPct >= HIGH_SAVINGS_PCT_THRESHOLD;

  return {
    catalogVerifiedAt: VERIFIED_AT,
    documentedOrder: DOCUMENTED_OPTIMIZATION_ORDER,
    currentMonthlyCost,
    optimizedMonthlyCost,
    totalMonthlySavings,
    totalAnnualSavings,
    totalSavingsPct,
    breakdown,
    lines: lineSummaries,
    highSavingsEligible,
  };
}
