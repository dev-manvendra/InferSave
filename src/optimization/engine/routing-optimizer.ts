import { calculateMonthlyCostMetrics } from "../../features/cost-engine/calculations.ts";
import { matchCatalogModel } from "../../features/cost-engine/costService.ts";
import {
  MODEL_CATALOG,
  type ModelPricing,
  type ProviderCatalog,
} from "../../features/model-catalog/data/modelCatalog.ts";
import { confirmedWorkloadLineSchema } from "../../features/workload/schemas/workloadSchema.ts";
import type { TaskType, WorkloadLineItem } from "../../features/workload/types.ts";
import type {
  ModelEndpointSummary,
  RoutingOptimizationResult,
} from "../types/optimization.ts";
import { inferModelQualityTier } from "./model-recommender.ts";

// Conservative share of traffic that can be routed to a smaller tier by task type
const ROUTABLE_TRAFFIC_PCT_BY_TASK: Record<TaskType, number> = {
  chat: 55,
  rag: 40,
  summarization: 65,
  classification: 80,
  extraction: 70,
  code_generation: 30,
  evaluation: 75,
};

function findCheapestRoutingTarget(
  providerId: string,
  catalog: ProviderCatalog[],
  currentPricing: ModelPricing
): { providerId: string; providerName: string; pricing: ModelPricing } | null {
  const candidates: Array<{
    providerId: string;
    providerName: string;
    pricing: ModelPricing;
    sameProvider: boolean;
  }> = [];

  for (const provider of catalog) {
    for (const model of provider.models) {
      if (model.id === currentPricing.id) continue;
      if (model.status !== "active") continue;
      const tier = inferModelQualityTier(model);
      if (tier === "frontier") continue;

      if (model.input < currentPricing.input && model.output < currentPricing.output) {
        candidates.push({
          providerId: provider.id,
          providerName: provider.name,
          pricing: model,
          sameProvider: provider.id === providerId,
        });
      }
    }
  }

  if (candidates.length === 0) return null;

  candidates.sort((a, b) => {
    if (a.sameProvider !== b.sameProvider) {
      return Number(b.sameProvider) - Number(a.sameProvider);
    }
    const aBlended = a.pricing.input + a.pricing.output;
    const bBlended = b.pricing.input + b.pricing.output;
    return aBlended - bBlended;
  });

  return candidates[0];
}

export function analyzeTieredRoutingForLine(
  line: WorkloadLineItem,
  catalog: ProviderCatalog[] = MODEL_CATALOG
): RoutingOptimizationResult {
  const validated = confirmedWorkloadLineSchema.safeParse(line);
  if (!validated.success) {
    return {
      lineId: line.id,
      lineName: line.name,
      primaryModel: null,
      routedModel: null,
      eligible: false,
      eligibilityReason: "UNPRICED",
      routedTrafficPct: 0,
      routedRequestsMonthly: 0,
      primaryRequestsMonthly: 0,
      estimatedSavings: { monthlyUsd: 0, annualUsd: 0, percentage: 0 },
      tradeOffs: [],
      recommendation:
        "Supply missing request and token counts to evaluate tiered routing.",
    };
  }

  const confirmed = validated.data;
  const lookup = matchCatalogModel(confirmed.provider, confirmed.model, catalog);
  if (!lookup.match) {
    return {
      lineId: confirmed.id,
      lineName: confirmed.name,
      primaryModel: null,
      routedModel: null,
      eligible: false,
      eligibilityReason: "UNPRICED",
      routedTrafficPct: 0,
      routedRequestsMonthly: 0,
      primaryRequestsMonthly: confirmed.monthlyRequests,
      estimatedSavings: { monthlyUsd: 0, annualUsd: 0, percentage: 0 },
      tradeOffs: [],
      recommendation: `Model "${confirmed.model}" was not found in the catalog.`,
    };
  }

  const { providerId, providerName, pricing: currentPricing } = lookup.match;
  const baselineMetrics = calculateMonthlyCostMetrics({
    monthlyRequests: confirmed.monthlyRequests,
    avgInputTokens: confirmed.avgInputTokens,
    avgOutputTokens: confirmed.avgOutputTokens,
    inputPricePer1M: currentPricing.input,
    outputPricePer1M: currentPricing.output,
  });

  const currentTier = inferModelQualityTier(currentPricing);
  const primarySummary: ModelEndpointSummary = {
    providerId,
    providerName,
    modelId: currentPricing.id,
    displayName: currentPricing.displayName,
    inputPricePer1M: currentPricing.input,
    outputPricePer1M: currentPricing.output,
    monthlyCost: baselineMetrics.totalMonthlyCost,
    catalogRole: currentPricing.catalogRole,
    qualityTier: currentTier,
    status: currentPricing.status,
  };

  if (currentTier === "fast_economical") {
    return {
      lineId: confirmed.id,
      lineName: confirmed.name,
      primaryModel: primarySummary,
      routedModel: null,
      eligible: false,
      eligibilityReason: "ALREADY_ECONOMICAL",
      routedTrafficPct: 0,
      routedRequestsMonthly: 0,
      primaryRequestsMonthly: confirmed.monthlyRequests,
      estimatedSavings: { monthlyUsd: 0, annualUsd: 0, percentage: 0 },
      tradeOffs: [],
      recommendation: `${currentPricing.displayName} is already in the fast & economical tier; tiered routing adds complexity without meaningful upside.`,
    };
  }

  if (
    confirmed.qualityRequirement === "frontier" &&
    confirmed.taskType === "code_generation"
  ) {
    return {
      lineId: confirmed.id,
      lineName: confirmed.name,
      primaryModel: primarySummary,
      routedModel: null,
      eligible: false,
      eligibilityReason: "STRICT_FRONTIER_ONLY",
      routedTrafficPct: 0,
      routedRequestsMonthly: 0,
      primaryRequestsMonthly: confirmed.monthlyRequests,
      estimatedSavings: { monthlyUsd: 0, annualUsd: 0, percentage: 0 },
      tradeOffs: [],
      recommendation:
        "Strict frontier reasoning for code generation is kept on the primary model.",
    };
  }

  const target = findCheapestRoutingTarget(providerId, catalog, currentPricing);
  if (!target) {
    return {
      lineId: confirmed.id,
      lineName: confirmed.name,
      primaryModel: primarySummary,
      routedModel: null,
      eligible: false,
      eligibilityReason: "NO_CHEAPER_ROUTING_TARGET",
      routedTrafficPct: 0,
      routedRequestsMonthly: 0,
      primaryRequestsMonthly: confirmed.monthlyRequests,
      estimatedSavings: { monthlyUsd: 0, annualUsd: 0, percentage: 0 },
      tradeOffs: [],
      recommendation: `No lower-cost active routing target was found for ${currentPricing.displayName}.`,
    };
  }

  const baseRoutablePct = ROUTABLE_TRAFFIC_PCT_BY_TASK[confirmed.taskType];
  const routedTrafficPct =
    confirmed.qualityRequirement === "frontier"
      ? Math.round(baseRoutablePct * 0.5)
      : baseRoutablePct;

  const routedRequestsMonthly = Math.round(
    confirmed.monthlyRequests * (routedTrafficPct / 100)
  );
  const primaryRequestsMonthly =
    confirmed.monthlyRequests - routedRequestsMonthly;

  const routedCost = calculateMonthlyCostMetrics({
    monthlyRequests: routedRequestsMonthly,
    avgInputTokens: confirmed.avgInputTokens,
    avgOutputTokens: confirmed.avgOutputTokens,
    inputPricePer1M: target.pricing.input,
    outputPricePer1M: target.pricing.output,
  }).totalMonthlyCost;

  const primaryPortionCost = calculateMonthlyCostMetrics({
    monthlyRequests: primaryRequestsMonthly,
    avgInputTokens: confirmed.avgInputTokens,
    avgOutputTokens: confirmed.avgOutputTokens,
    inputPricePer1M: currentPricing.input,
    outputPricePer1M: currentPricing.output,
  }).totalMonthlyCost;

  const netMonthlySavings =
    baselineMetrics.totalMonthlyCost - (routedCost + primaryPortionCost);

  if (netMonthlySavings <= 0.0001) {
    return {
      lineId: confirmed.id,
      lineName: confirmed.name,
      primaryModel: primarySummary,
      routedModel: null,
      eligible: false,
      eligibilityReason: "NO_CHEAPER_ROUTING_TARGET",
      routedTrafficPct: 0,
      routedRequestsMonthly: 0,
      primaryRequestsMonthly: confirmed.monthlyRequests,
      estimatedSavings: { monthlyUsd: 0, annualUsd: 0, percentage: 0 },
      tradeOffs: [],
      recommendation: `Tiered routing does not produce meaningful savings for ${currentPricing.displayName}.`,
    };
  }

  const routedSummary: ModelEndpointSummary = {
    providerId: target.providerId,
    providerName: target.providerName,
    modelId: target.pricing.id,
    displayName: target.pricing.displayName,
    inputPricePer1M: target.pricing.input,
    outputPricePer1M: target.pricing.output,
    monthlyCost: routedCost,
    catalogRole: target.pricing.catalogRole,
    qualityTier: inferModelQualityTier(target.pricing),
    status: target.pricing.status,
  };

  const netAnnualSavings = netMonthlySavings * 12;
  const savingsPct =
    baselineMetrics.totalMonthlyCost > 0
      ? (netMonthlySavings / baselineMetrics.totalMonthlyCost) * 100
      : 0;

  return {
    lineId: confirmed.id,
    lineName: confirmed.name,
    primaryModel: primarySummary,
    routedModel: routedSummary,
    eligible: true,
    eligibilityReason: "ELIGIBLE",
    routedTrafficPct,
    routedRequestsMonthly,
    primaryRequestsMonthly,
    estimatedSavings: {
      monthlyUsd: netMonthlySavings,
      annualUsd: netAnnualSavings,
      percentage: savingsPct,
    },
    tradeOffs: [
      "Requires a lightweight intent/complexity router or confidence fallback to escalate hard prompts to the primary model.",
      `Monitor fallback rates on the ${routedTrafficPct}% routed slice to maintain output quality.`,
    ],
    recommendation: `Route ~${routedTrafficPct}% of routine ${confirmed.taskType.replace("_", " ")} requests to ${target.pricing.displayName} while keeping complex prompts on ${currentPricing.displayName}, saving $${netMonthlySavings.toFixed(2)}/mo.`,
  };
}

export function analyzeTieredRouting(
  lines: WorkloadLineItem[],
  catalog: ProviderCatalog[] = MODEL_CATALOG
): RoutingOptimizationResult[] {
  return lines.map((line) => analyzeTieredRoutingForLine(line, catalog));
}
