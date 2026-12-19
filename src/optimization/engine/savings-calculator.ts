import { calculateWorkloadCosts } from "../../features/cost-engine/costService.ts";
import {
  MODEL_CATALOG,
  VERIFIED_AT,
  type ProviderCatalog,
} from "../../features/model-catalog/data/modelCatalog.ts";
import type { WorkloadLineItem } from "../../features/workload/types.ts";
import type {
  OptimizationBreakdownItem,
  WorkloadOptimizationLineSummary,
  WorkloadOptimizationSummary,
} from "../types/optimization.ts";
import { analyzeBatchProcessingForLine } from "./batch-optimizer.ts";
import { analyzePromptCachingForLine } from "./caching-optimizer.ts";
import { analyzeCommittedCapacityForLine } from "./capacity-optimizer.ts";
import { recommendModelAlternativesForLine } from "./model-recommender.ts";
import { analyzeTieredRoutingForLine } from "./routing-optimizer.ts";

const HIGH_SAVINGS_MONTHLY_THRESHOLD_USD = 500;
const HIGH_SAVINGS_PCT_THRESHOLD = 25;

export function calculateWorkloadOptimizations(
  lines: WorkloadLineItem[],
  catalog: ProviderCatalog[] = MODEL_CATALOG
): WorkloadOptimizationSummary {
  const costResult = calculateWorkloadCosts(lines, catalog);

  let currentMonthlyCost = 0;
  let optimizedMonthlyCost = 0;

  let modelAltTotal = 0;
  let cachingTotal = 0;
  let batchTotal = 0;
  let routingTotal = 0;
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

      if (baselineMonthlyCost <= 0) {
        return {
          lineId: line.id,
          lineName: line.name,
          baselineMonthlyCost: 0,
          optimizedMonthlyCost: 0,
          monthlySavings: 0,
          annualSavings: 0,
          savingsPct: 0,
          modelRecommendations,
          caching,
          batch,
          routing,
          capacity,
        };
      }

      // Apply savings sequentially on the remaining spend pool to avoid double-counting.
      let remaining = baselineMonthlyCost;

      const topAlt = modelRecommendations.alternatives[0];
      const modelAltFraction = topAlt
        ? Math.min(0.95, topAlt.estimatedSavings.percentage / 100)
        : 0;
      const modelAltSavings = remaining * modelAltFraction;
      remaining -= modelAltSavings;

      // Tiered routing applies when not already switching the entire line to a cheaper model.
      const routingFraction =
        !topAlt && routing.eligible
          ? Math.min(0.9, routing.estimatedSavings.percentage / 100)
          : 0;
      const routingSavings = remaining * routingFraction;
      remaining -= routingSavings;

      const cachingFraction = caching.eligible
        ? Math.min(0.9, caching.netSavings.percentageOfLineSpend / 100)
        : 0;
      const cachingSavings = remaining * cachingFraction;
      remaining -= cachingSavings;

      const batchFraction = batch.eligible
        ? Math.min(0.9, batch.estimatedSavings.percentage / 100)
        : 0;
      const batchSavings = remaining * batchFraction;
      remaining -= batchSavings;

      const capacityFraction = capacity.eligible
        ? Math.min(0.5, capacity.estimatedSavings.percentage / 100)
        : 0;
      const capacitySavings = remaining * capacityFraction;
      remaining -= capacitySavings;

      const lineOptimized = Math.max(0, remaining);
      const lineMonthlySavings = baselineMonthlyCost - lineOptimized;
      const lineAnnualSavings = lineMonthlySavings * 12;
      const lineSavingsPct =
        baselineMonthlyCost > 0
          ? (lineMonthlySavings / baselineMonthlyCost) * 100
          : 0;

      currentMonthlyCost += baselineMonthlyCost;
      optimizedMonthlyCost += lineOptimized;

      modelAltTotal += modelAltSavings;
      routingTotal += routingSavings;
      cachingTotal += cachingSavings;
      batchTotal += batchSavings;
      capacityTotal += capacitySavings;

      return {
        lineId: line.id,
        lineName: line.name,
        baselineMonthlyCost,
        optimizedMonthlyCost: lineOptimized,
        monthlySavings: lineMonthlySavings,
        annualSavings: lineAnnualSavings,
        savingsPct: lineSavingsPct,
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

  const breakdown: OptimizationBreakdownItem[] = [
    {
      strategy: "model_alternatives",
      label: "Model Alternatives",
      monthlySavings: modelAltTotal,
      annualSavings: modelAltTotal * 12,
      shareOfSavingsPct: toShare(modelAltTotal),
    },
    {
      strategy: "prompt_caching",
      label: "Prompt Caching",
      monthlySavings: cachingTotal,
      annualSavings: cachingTotal * 12,
      shareOfSavingsPct: toShare(cachingTotal),
    },
    {
      strategy: "batch_processing",
      label: "Batch Processing",
      monthlySavings: batchTotal,
      annualSavings: batchTotal * 12,
      shareOfSavingsPct: toShare(batchTotal),
    },
    {
      strategy: "tiered_routing",
      label: "Tiered Model Routing",
      monthlySavings: routingTotal,
      annualSavings: routingTotal * 12,
      shareOfSavingsPct: toShare(routingTotal),
    },
    {
      strategy: "committed_capacity",
      label: "Committed Capacity",
      monthlySavings: capacityTotal,
      annualSavings: capacityTotal * 12,
      shareOfSavingsPct: toShare(capacityTotal),
    },
  ];

  const highSavingsEligible =
    totalMonthlySavings >= HIGH_SAVINGS_MONTHLY_THRESHOLD_USD ||
    totalSavingsPct >= HIGH_SAVINGS_PCT_THRESHOLD;

  return {
    catalogVerifiedAt: VERIFIED_AT,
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
