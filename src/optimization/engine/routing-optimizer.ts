import { calculateMonthlyCostMetrics } from "../../features/cost-engine/calculations.ts";
import { matchCatalogModel } from "../../features/cost-engine/costService.ts";
import {
  MODEL_CATALOG,
  type ModelPricing,
  type ProviderCatalog,
} from "../../features/model-catalog/data/modelCatalog.ts";
import { confirmedWorkloadLineSchema } from "../../features/workload/schemas/workloadSchema.ts";
import type {
  QualityRequirement,
  TaskType,
  WorkloadLineItem,
} from "../../features/workload/types.ts";
import type {
  ModelEndpointSummary,
  RoutingCategoryAllocation,
  RoutingOptimizationResult,
} from "../types/optimization.ts";
import { inferModelQualityTier } from "./model-recommender.ts";

interface RoutingCategoryTemplate {
  category: string;
  description: string;
  trafficPct: number;
  targetTier: QualityRequirement;
}

const TASK_ROUTING_TEMPLATES: Record<TaskType, RoutingCategoryTemplate[]> = {
  chat: [
    {
      category: "Simple FAQ & Greeting Turns",
      description: "Routine lookups, greetings, and policy Q&A",
      trafficPct: 55,
      targetTier: "fast_economical",
    },
    {
      category: "Multi-Turn Context & Tool Use",
      description: "Standard support troubleshooting and account workflows",
      trafficPct: 30,
      targetTier: "balanced",
    },
    {
      category: "Complex Escalations",
      description: "Ambiguous edge cases requiring deep reasoning",
      trafficPct: 15,
      targetTier: "frontier",
    },
  ],
  rag: [
    {
      category: "Single-Document Lookup",
      description: "Direct factual retrieval with clear citations",
      trafficPct: 45,
      targetTier: "fast_economical",
    },
    {
      category: "Cross-Document Synthesis",
      description: "Combining multiple retrieved passages",
      trafficPct: 35,
      targetTier: "balanced",
    },
    {
      category: "Complex Analytical Q&A",
      description: "Nuanced reasoning over conflicting or dense sources",
      trafficPct: 20,
      targetTier: "frontier",
    },
  ],
  summarization: [
    {
      category: "Short-Form Summaries",
      description: "Brief tickets, emails, and single-thread digests",
      trafficPct: 65,
      targetTier: "fast_economical",
    },
    {
      category: "Long-Form / Multi-Source Digests",
      description: "Executive briefs requiring high coherence",
      trafficPct: 35,
      targetTier: "balanced",
    },
  ],
  classification: [
    {
      category: "High-Confidence Intent & Tagging",
      description: "Clear-cut taxonomy classification and spam filtering",
      trafficPct: 80,
      targetTier: "fast_economical",
    },
    {
      category: "Low-Confidence Escalations",
      description: "Borderline or multi-label cases routed on low confidence",
      trafficPct: 20,
      targetTier: "balanced",
    },
  ],
  extraction: [
    {
      category: "Standard Schema Extraction",
      description: "Consistent forms, invoices, and structured fields",
      trafficPct: 70,
      targetTier: "fast_economical",
    },
    {
      category: "Unstructured / Nested Extraction",
      description: "Messy documents requiring strict schema adherence",
      trafficPct: 30,
      targetTier: "balanced",
    },
  ],
  code_generation: [
    {
      category: "Boilerplate, Tests & Formatting",
      description: "Repetitive unit tests, types, and simple edits",
      trafficPct: 35,
      targetTier: "balanced",
    },
    {
      category: "Architecture & Complex Debugging",
      description: "Multi-file reasoning and subtle bug fixes",
      trafficPct: 65,
      targetTier: "frontier",
    },
  ],
  evaluation: [
    {
      category: "Rubric & Format Checks",
      description: "Deterministic-style grading and binary pass/fail",
      trafficPct: 75,
      targetTier: "fast_economical",
    },
    {
      category: "Nuanced Quality Judging",
      description: "Open-ended tone, safety, and reasoning evaluation",
      trafficPct: 25,
      targetTier: "balanced",
    },
  ],
};

const TIER_RANK: Record<QualityRequirement, number> = {
  fast_economical: 1,
  balanced: 2,
  frontier: 3,
};

function selectModelForCategory(
  targetTier: QualityRequirement,
  currentProviderId: string,
  currentPricing: ModelPricing,
  catalog: ProviderCatalog[]
): { providerId: string; providerName: string; pricing: ModelPricing } {
  const candidates: Array<{
    providerId: string;
    providerName: string;
    pricing: ModelPricing;
    sameProvider: boolean;
  }> = [];

  for (const provider of catalog) {
    for (const model of provider.models) {
      if (model.status !== "active") continue;
      if (inferModelQualityTier(model) !== targetTier) continue;
      if (model.input > currentPricing.input && model.output > currentPricing.output) {
        continue;
      }
      candidates.push({
        providerId: provider.id,
        providerName: provider.name,
        pricing: model,
        sameProvider: provider.id === currentProviderId,
      });
    }
  }

  if (candidates.length === 0) {
    const fallbackProvider = catalog.find((p) => p.id === currentProviderId);
    return {
      providerId: currentProviderId,
      providerName: fallbackProvider?.name ?? currentProviderId,
      pricing: currentPricing,
    };
  }

  candidates.sort((a, b) => {
    const aCost = a.pricing.input + a.pricing.output;
    const bCost = b.pricing.input + b.pricing.output;
    if (Math.abs(aCost - bCost) > 0.05) return aCost - bCost;
    return Number(b.sameProvider) - Number(a.sameProvider);
  });

  return candidates[0];
}

function buildUnpricedResult(
  line: WorkloadLineItem,
  message: string
): RoutingOptimizationResult {
  return {
    lineId: line.id,
    lineName: line.name,
    primaryModel: null,
    routedModel: null,
    eligible: false,
    eligibilityReason: "UNPRICED",
    proposedStrategy: "Single-model (unpriced)",
    modelAllocation: [],
    baselineMonthlyCost: 0,
    estimatedMonthlyCost: 0,
    routedTrafficPct: 0,
    routedRequestsMonthly: 0,
    primaryRequestsMonthly: 0,
    estimatedSavings: { monthlyUsd: 0, annualUsd: 0, percentage: 0 },
    assumptions: [],
    qualityConsiderations: [],
    tradeOffs: [],
    recommendation: message,
  };
}

export function analyzeTieredRoutingForLine(
  line: WorkloadLineItem,
  catalog: ProviderCatalog[] = MODEL_CATALOG
): RoutingOptimizationResult {
  const validated = confirmedWorkloadLineSchema.safeParse(line);
  if (!validated.success) {
    return buildUnpricedResult(
      line,
      "Supply missing request and token counts to evaluate tiered routing."
    );
  }

  const confirmed = validated.data;
  const lookup = matchCatalogModel(confirmed.provider, confirmed.model, catalog);
  if (!lookup.match) {
    return buildUnpricedResult(
      line,
      `Model "${confirmed.model}" was not found in the catalog.`
    );
  }

  const { providerId, providerName, pricing: currentPricing } = lookup.match;
  if (
    !Number.isFinite(currentPricing.input) ||
    currentPricing.input < 0 ||
    !Number.isFinite(currentPricing.output) ||
    currentPricing.output < 0
  ) {
    return buildUnpricedResult(
      line,
      `Pricing rates are missing or invalid for "${currentPricing.displayName}".`
    );
  }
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
      proposedStrategy: "Single economical model",
      modelAllocation: [
        {
          category: "All Traffic",
          description: "Already running on a fast & economical tier",
          trafficPct: 100,
          monthlyRequests: confirmed.monthlyRequests,
          model: primarySummary,
        },
      ],
      baselineMonthlyCost: baselineMetrics.totalMonthlyCost,
      estimatedMonthlyCost: baselineMetrics.totalMonthlyCost,
      routedTrafficPct: 0,
      routedRequestsMonthly: 0,
      primaryRequestsMonthly: confirmed.monthlyRequests,
      estimatedSavings: { monthlyUsd: 0, annualUsd: 0, percentage: 0 },
      assumptions: [],
      qualityConsiderations: [
        `${currentPricing.displayName} is already optimized for low-cost, high-volume inference.`,
      ],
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
      proposedStrategy: "Dedicated frontier model",
      modelAllocation: [
        {
          category: "All Code Generation Traffic",
          description: "Strict frontier reasoning requirement",
          trafficPct: 100,
          monthlyRequests: confirmed.monthlyRequests,
          model: primarySummary,
        },
      ],
      baselineMonthlyCost: baselineMetrics.totalMonthlyCost,
      estimatedMonthlyCost: baselineMetrics.totalMonthlyCost,
      routedTrafficPct: 0,
      routedRequestsMonthly: 0,
      primaryRequestsMonthly: confirmed.monthlyRequests,
      estimatedSavings: { monthlyUsd: 0, annualUsd: 0, percentage: 0 },
      assumptions: [],
      qualityConsiderations: [
        "Code generation with a frontier quality requirement is kept on a single frontier model to prevent subtle logic regressions.",
      ],
      tradeOffs: [],
      recommendation:
        "Strict frontier reasoning for code generation is kept on the primary model.",
    };
  }

  const rawTemplates = TASK_ROUTING_TEMPLATES[confirmed.taskType];
  // If the user requires frontier quality, keep complex/standard slices at least balanced/frontier
  const templates = rawTemplates.map((tpl) => {
    if (
      confirmed.qualityRequirement === "frontier" &&
      tpl.targetTier === "fast_economical"
    ) {
      return {
        ...tpl,
        trafficPct: Math.round(tpl.trafficPct * 0.6),
      };
    }
    return tpl;
  });

  // Normalize percentages to sum to 100%
  const pctSum = templates.reduce((sum, t) => sum + t.trafficPct, 0);
  if (pctSum !== 100 && templates.length > 0) {
    const lastIdx = templates.length - 1;
    templates[lastIdx] = {
      ...templates[lastIdx],
      trafficPct: templates[lastIdx].trafficPct + (100 - pctSum),
    };
  }

  const allocations: RoutingCategoryAllocation[] = [];
  let allocatedRequests = 0;
  let estimatedMonthlyCost = 0;

  templates.forEach((tpl, idx) => {
    const isLast = idx === templates.length - 1;
    const categoryRequests = isLast
      ? confirmed.monthlyRequests - allocatedRequests
      : Math.round(confirmed.monthlyRequests * (tpl.trafficPct / 100));
    allocatedRequests += categoryRequests;

    // Never route a category to a tier higher than the current model if the current model already satisfies it
    const effectiveTier =
      TIER_RANK[tpl.targetTier] > TIER_RANK[currentTier]
        ? currentTier
        : tpl.targetTier;

    const chosen =
      effectiveTier === currentTier &&
      TIER_RANK[currentTier] === TIER_RANK[tpl.targetTier]
        ? {
            providerId,
            providerName,
            pricing: currentPricing,
          }
        : selectModelForCategory(
            effectiveTier,
            providerId,
            currentPricing,
            catalog
          );

    const categoryCost = calculateMonthlyCostMetrics({
      monthlyRequests: categoryRequests,
      avgInputTokens: confirmed.avgInputTokens,
      avgOutputTokens: confirmed.avgOutputTokens,
      inputPricePer1M: chosen.pricing.input,
      outputPricePer1M: chosen.pricing.output,
    }).totalMonthlyCost;

    estimatedMonthlyCost += categoryCost;

    allocations.push({
      category: tpl.category,
      description: tpl.description,
      trafficPct: tpl.trafficPct,
      monthlyRequests: categoryRequests,
      model: {
        providerId: chosen.providerId,
        providerName: chosen.providerName,
        modelId: chosen.pricing.id,
        displayName: chosen.pricing.displayName,
        inputPricePer1M: chosen.pricing.input,
        outputPricePer1M: chosen.pricing.output,
        monthlyCost: categoryCost,
        catalogRole: chosen.pricing.catalogRole,
        qualityTier: inferModelQualityTier(chosen.pricing),
        status: chosen.pricing.status,
      },
    });
  });

  const netMonthlySavings =
    baselineMetrics.totalMonthlyCost - estimatedMonthlyCost;

  if (netMonthlySavings <= 0.0001) {
    return {
      lineId: confirmed.id,
      lineName: confirmed.name,
      primaryModel: primarySummary,
      routedModel: null,
      eligible: false,
      eligibilityReason: "NO_CHEAPER_ROUTING_TARGET",
      proposedStrategy: "Single-model (already cost-optimal for distribution)",
      modelAllocation: allocations,
      baselineMonthlyCost: baselineMetrics.totalMonthlyCost,
      estimatedMonthlyCost: baselineMetrics.totalMonthlyCost,
      routedTrafficPct: 0,
      routedRequestsMonthly: 0,
      primaryRequestsMonthly: confirmed.monthlyRequests,
      estimatedSavings: { monthlyUsd: 0, annualUsd: 0, percentage: 0 },
      assumptions: [],
      qualityConsiderations: [],
      tradeOffs: [],
      recommendation: `Tiered routing does not produce meaningful savings for ${currentPricing.displayName}.`,
    };
  }

  const routedAllocations = allocations.filter(
    (a) => a.model.modelId !== currentPricing.id
  );
  const routedRequestsMonthly = routedAllocations.reduce(
    (sum, a) => sum + a.monthlyRequests,
    0
  );
  const routedTrafficPct = Math.round(
    (routedRequestsMonthly / confirmed.monthlyRequests) * 100
  );
  const primaryRequestsMonthly =
    confirmed.monthlyRequests - routedRequestsMonthly;
  const primaryRoutedTarget = routedAllocations[0]?.model ?? null;

  const netAnnualSavings = netMonthlySavings * 12;
  const savingsPct =
    baselineMetrics.totalMonthlyCost > 0
      ? (netMonthlySavings / baselineMetrics.totalMonthlyCost) * 100
      : 0;

  const assumptions = [
    `Traffic split across ${allocations.length} ${confirmed.taskType.replace("_", " ")} complexity tiers (${allocations
      .map((a) => `${a.trafficPct}% ${a.category}`)
      .join(", ")}).`,
    "Assumes average input/output token counts are consistent across routed categories and a lightweight classifier or confidence threshold routes requests accurately.",
    confirmed.qualityRequirement === "frontier"
      ? "Because your quality requirement is High (Frontier), the routine traffic share was reduced to protect complex reasoning accuracy."
      : "Assumes routine requests can be served by smaller/mid-tier models with fallback escalation on low confidence.",
  ];

  const qualityConsiderations = [
    "Add a confidence check or schema validator on the economical tier so uncertain outputs automatically escalate to the higher-tier model.",
    "Run an offline eval across 100–200 representative production prompts before shifting full traffic.",
  ];

  const tradeOffs = [
    "Adds a lightweight routing step (keyword, heuristic, or small classifier) before model invocation.",
    "Multi-provider allocations may require maintaining prompt formatting and API keys for more than one provider.",
  ];

  const proposedStrategy = `${allocations.length}-tier ${confirmed.taskType.replace("_", " ")} routing (${routedTrafficPct}% offloaded from ${currentPricing.displayName})`;

  return {
    lineId: confirmed.id,
    lineName: confirmed.name,
    primaryModel: primarySummary,
    routedModel: primaryRoutedTarget,
    eligible: true,
    eligibilityReason: "ELIGIBLE",
    proposedStrategy,
    modelAllocation: allocations,
    baselineMonthlyCost: baselineMetrics.totalMonthlyCost,
    estimatedMonthlyCost,
    routedTrafficPct,
    routedRequestsMonthly,
    primaryRequestsMonthly,
    estimatedSavings: {
      monthlyUsd: netMonthlySavings,
      annualUsd: netAnnualSavings,
      percentage: savingsPct,
    },
    assumptions,
    qualityConsiderations,
    tradeOffs,
    recommendation: `Distribute ${confirmed.name} across ${allocations.length} tiers—routing ${routedTrafficPct}% (${routedRequestsMonthly.toLocaleString("en-US")} req/mo) to lower-cost models—reducing monthly spend from $${baselineMetrics.totalMonthlyCost.toFixed(2)} to $${estimatedMonthlyCost.toFixed(2)} ($${netMonthlySavings.toFixed(2)}/mo saved).`,
  };
}

export function analyzeTieredRouting(
  lines: WorkloadLineItem[],
  catalog: ProviderCatalog[] = MODEL_CATALOG
): RoutingOptimizationResult[] {
  return lines.map((line) => analyzeTieredRoutingForLine(line, catalog));
}
