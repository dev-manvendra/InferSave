import type { WorkloadCostCalculationResult } from "../../cost-engine/types.ts";
import {
  MODEL_CATALOG,
  type ProviderCatalog,
} from "../../model-catalog/data/modelCatalog.ts";
import type { WorkloadLineItem } from "../../workload/types.ts";
import type { WorkloadOptimizationSummary } from "../../../optimization/types/optimization.ts";
import { costOptimizationReportSchema } from "../schemas/report-schema.ts";
import type {
  CostOptimizationReport,
  ReportPricingReference,
} from "../types/report.ts";

export interface BuildReportInput {
  reportId: string;
  createdAt?: string;
  lines: WorkloadLineItem[];
  costResult: WorkloadCostCalculationResult;
  optimization: WorkloadOptimizationSummary;
  catalog?: ProviderCatalog[];
}

function findProviderSourceUrl(
  providerId: string,
  catalog: ProviderCatalog[]
): string {
  const found = catalog.find((p) => p.id === providerId);
  return found?.sourceUrl ?? "https://infersafe.app/catalog";
}

function collectPricingReferences(
  costResult: WorkloadCostCalculationResult,
  optimization: WorkloadOptimizationSummary,
  catalog: ProviderCatalog[]
): ReportPricingReference[] {
  const refs = new Map<string, ReportPricingReference>();

  for (const line of costResult.lines) {
    if (line.status !== "calculated") continue;
    const { providerId, providerName, pricing } = line.matchedModel;
    if (!refs.has(pricing.id)) {
      refs.set(pricing.id, {
        providerId,
        providerName,
        modelId: pricing.id,
        displayName: pricing.displayName,
        inputPricePer1M: pricing.input,
        outputPricePer1M: pricing.output,
        cachedInputPricePer1M: pricing.cachedInput,
        batchInputPricePer1M: pricing.batchInput,
        batchOutputPricePer1M: pricing.batchOutput,
        sourceUrl: findProviderSourceUrl(providerId, catalog),
      });
    }
  }

  for (const lineSummary of optimization.lines) {
    const topAlt = lineSummary.modelRecommendations.alternatives[0];
    if (!topAlt) continue;
    const rec = topAlt.recommendedModel;
    if (refs.has(rec.modelId)) continue;

    const provider = catalog.find((p) => p.id === rec.providerId);
    const model = provider?.models.find((m) => m.id === rec.modelId);
    refs.set(rec.modelId, {
      providerId: rec.providerId,
      providerName: rec.providerName,
      modelId: rec.modelId,
      displayName: rec.displayName,
      inputPricePer1M: rec.inputPricePer1M,
      outputPricePer1M: rec.outputPricePer1M,
      cachedInputPricePer1M: model?.cachedInput ?? null,
      batchInputPricePer1M: model?.batchInput ?? null,
      batchOutputPricePer1M: model?.batchOutput ?? null,
      sourceUrl: provider?.sourceUrl ?? "https://infersafe.app/catalog",
    });
  }

  return Array.from(refs.values());
}

/**
 * Assembles and validates a single privacy-safe CostOptimizationReport
 * directly from precomputed Day 3 (costResult) and Day 4 (optimization) outputs.
 * Never recalculates costs or optimizations internally.
 */
export function buildCostOptimizationReport(
  input: BuildReportInput
): CostOptimizationReport {
  const {
    reportId,
    createdAt = new Date().toISOString(),
    lines,
    costResult,
    optimization,
    catalog = MODEL_CATALOG,
  } = input;

  const costLineById = new Map(
    costResult.lines.map((costLine) => [costLine.lineId, costLine])
  );

  const workload = lines.map((line) => {
    const costLine = costLineById.get(line.id);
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
      repeatedPrefixPct: line.repeatedPrefixPct ?? 0,
      batchEligiblePct: line.batchEligiblePct ?? 0,
    };
  });

  const usageByLine = lines.map((line) => {
    const costLine = costLineById.get(line.id);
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

  const baselineByLine = lines.map((line) => {
    const costLine = costLineById.get(line.id);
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

  const routingAssumptions = Array.from(
    new Set(
      optimization.lines.flatMap((lineSummary) => lineSummary.routing.assumptions)
    )
  );

  const committedCapacityCaveat =
    optimization.lines[0]?.capacity.commitmentCaveat ??
    "Assumed committed-capacity discounts are not guaranteed and depend on provider contract terms.";

  const report: CostOptimizationReport = {
    metadata: {
      reportId,
      createdAt,
      pricingDataVersion: costResult.catalogVerifiedAt,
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
    assumptions: {
      optimizationOrder: optimization.documentedOrder,
      routingAssumptions,
      committedCapacityCaveat,
      notes: [
        `All calculations use deterministic pricing verified at ${costResult.catalogVerifiedAt}.`,
        "Private lead details and raw intake descriptions are excluded from shareable reports.",
      ],
    },
    pricingReferences: collectPricingReferences(
      costResult,
      optimization,
      catalog
    ),
  };

  return costOptimizationReportSchema.parse(report);
}
