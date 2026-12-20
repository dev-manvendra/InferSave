import { calculateWorkloadCosts } from "../../cost-engine/costService.ts";
import {
  MODEL_CATALOG,
  type ProviderCatalog,
} from "../../model-catalog/data/modelCatalog.ts";
import type { WorkloadLineItem } from "../../workload/types.ts";
import { calculateWorkloadOptimizations } from "../../../optimization/engine/savings-calculator.ts";
import { costOptimizationReportSchema } from "../schemas/report-schema.ts";
import type { CostOptimizationReport } from "../types/report.ts";

export interface BuildReportOptions {
  reportId: string;
  createdAt?: string;
  catalog?: ProviderCatalog[];
}

export function buildCostOptimizationReport(
  lines: WorkloadLineItem[],
  options: BuildReportOptions
): CostOptimizationReport {
  const catalog = options.catalog ?? MODEL_CATALOG;
  const createdAt = options.createdAt ?? new Date().toISOString();

  const costResult = calculateWorkloadCosts(lines, catalog);
  const optimization = calculateWorkloadOptimizations(lines, catalog);

  const workload = lines.map((line, index) => {
    const costLine = costResult.lines[index];
    const matched =
      costLine && costLine.status === "calculated"
        ? costLine.matchedModel
        : null;

    return {
      lineId: line.id,
      name: line.name,
      provider: line.provider,
      providerName: matched?.providerName ?? line.provider,
      model: line.model,
      modelDisplayName: matched?.pricing.displayName ?? line.model,
      taskType: line.taskType,
      qualityRequirement: line.qualityRequirement,
      monthlyRequests: line.monthlyRequests ?? 0,
    };
  });

  const usageByLine = lines.map((line, index) => {
    const costLine = costResult.lines[index];
    const calculated =
      costLine && costLine.status === "calculated" ? costLine : null;

    return {
      lineId: line.id,
      avgInputTokens: line.avgInputTokens ?? 0,
      avgOutputTokens: line.avgOutputTokens ?? 0,
      monthlyInputTokens: calculated?.metrics.monthlyInputTokens ?? 0,
      monthlyOutputTokens: calculated?.metrics.monthlyOutputTokens ?? 0,
      totalMonthlyTokens: calculated?.metrics.totalMonthlyTokens ?? 0,
    };
  });

  const baselineByLine = lines.map((line, index) => {
    const costLine = costResult.lines[index];
    const calculated =
      costLine && costLine.status === "calculated" ? costLine : null;

    return {
      lineId: line.id,
      monthlyCost: calculated?.metrics.totalMonthlyCost ?? 0,
      annualCost: calculated?.annualCost ?? 0,
      costPerRequest: calculated?.metrics.costPerRequest ?? 0,
    };
  });

  const recommendedModels = optimization.lines.map((lineSummary) => {
    const topAlt = lineSummary.modelRecommendations.alternatives[0] ?? null;
    const currentDisplay =
      lineSummary.modelRecommendations.currentModel?.displayName ??
      lineSummary.lineName;

    return {
      lineId: lineSummary.lineId,
      lineName: lineSummary.lineName,
      currentModel: currentDisplay,
      recommendedModel: topAlt?.recommendedModel.displayName ?? null,
      recommendedProvider: topAlt?.recommendedModel.providerName ?? null,
      recommendedMonthlyCost: topAlt?.recommendedModel.monthlyCost ?? null,
      monthlySavings: topAlt?.estimatedSavings.monthlyUsd ?? 0,
      annualSavings: topAlt?.estimatedSavings.annualUsd ?? 0,
      suitabilityExplanation:
        topAlt?.suitabilityExplanation ??
        lineSummary.modelRecommendations.message,
      tradeOffs: topAlt?.tradeOffs ?? [],
    };
  });

  const strategies = optimization.lines.map((lineSummary) => ({
    lineId: lineSummary.lineId,
    lineName: lineSummary.lineName,
    caching: {
      eligible: lineSummary.caching.eligible,
      monthlySavings: lineSummary.caching.netSavings.monthlyUsd,
      recommendation: lineSummary.caching.recommendation,
    },
    batch: {
      eligible: lineSummary.batch.eligible,
      batchProcessedPct: lineSummary.batch.batchProcessedPct,
      monthlySavings: lineSummary.batch.estimatedSavings.monthlyUsd,
      recommendation: lineSummary.batch.recommendation,
    },
    routing: {
      eligible: lineSummary.routing.eligible,
      proposedStrategy: lineSummary.routing.proposedStrategy,
      monthlySavings: lineSummary.routing.estimatedSavings.monthlyUsd,
      recommendation: lineSummary.routing.recommendation,
    },
    committedCapacity: {
      eligible: lineSummary.capacity.eligible,
      isGuaranteed: lineSummary.capacity.isGuaranteed,
      discountPct: lineSummary.capacity.discountPct,
      monthlySavings: lineSummary.capacity.estimatedDiscount.monthlyUsd,
      caveat: lineSummary.capacity.commitmentCaveat,
    },
  }));

  const report: CostOptimizationReport = {
    metadata: {
      reportId: options.reportId,
      createdAt,
      pricingDataVersion: optimization.catalogVerifiedAt,
    },
    workload,
    usage: {
      totalMonthlyRequests: costResult.totals.totalMonthlyRequests,
      totalMonthlyInputTokens: costResult.totals.monthlyInputTokens,
      totalMonthlyOutputTokens: costResult.totals.monthlyOutputTokens,
      totalMonthlyTokens: costResult.totals.totalMonthlyTokens,
      byLine: usageByLine,
    },
    baseline: {
      currentMonthlyCost: costResult.totals.totalMonthlyCost,
      currentAnnualCost: costResult.totals.totalAnnualCost,
      blendedCostPerRequest: costResult.totals.blendedCostPerRequest,
      byLine: baselineByLine,
    },
    optimization: {
      documentedOrder: optimization.documentedOrder,
      recommendedModels,
      strategies,
    },
    savings: {
      individual: optimization.breakdown.map((item) => ({
        step: item.step,
        strategy: item.strategy,
        label: item.label,
        monthlySavings: item.monthlySavings,
        annualSavings: item.annualSavings,
        shareOfSavingsPct: item.shareOfSavingsPct,
      })),
      combined: {
        monthlySavings: optimization.totalMonthlySavings,
        annualSavings: optimization.totalAnnualSavings,
        savingsPct: optimization.totalSavingsPct,
      },
    },
    finalResult: {
      optimizedMonthlyCost: optimization.optimizedMonthlyCost,
      optimizedAnnualCost: optimization.optimizedMonthlyCost * 12,
      monthlySavings: optimization.totalMonthlySavings,
      annualSavings: optimization.totalAnnualSavings,
      savingsPct: optimization.totalSavingsPct,
      highSavingsEligible: optimization.highSavingsEligible,
    },
  };

  return costOptimizationReportSchema.parse(report);
}
