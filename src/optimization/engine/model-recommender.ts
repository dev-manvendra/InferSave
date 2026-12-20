import { calculateMonthlyCostMetrics } from "../../features/cost-engine/calculations.ts";
import { matchCatalogModel } from "../../features/cost-engine/costService.ts";
import {
  MODEL_CATALOG,
  type CatalogRole,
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
  ModelAlternativeRecommendation,
  ModelEndpointSummary,
  WorkloadModelRecommendationResult,
} from "../types/optimization.ts";

const QUALITY_RANK: Record<QualityRequirement, number> = {
  fast_economical: 1,
  balanced: 2,
  frontier: 3,
};

const TASK_LABELS: Record<TaskType, string> = {
  chat: "interactive chat",
  rag: "RAG & document Q&A",
  summarization: "summarization",
  classification: "classification & routing",
  extraction: "structured extraction",
  code_generation: "code generation",
  evaluation: "offline evaluation",
};

const QUALITY_LABELS: Record<QualityRequirement, string> = {
  frontier: "High (Frontier Reasoning)",
  balanced: "Balanced (Quality & Cost)",
  fast_economical: "Fast & Economical",
};

const REPRESENTATIVE_TIER_BY_MODEL_ID: Record<string, QualityRequirement> = {
  "together-glm-5.3": "balanced",
  "together-kimi-k3.1-pro": "balanced",
  "groq-qwen3.8-27b": "balanced",
  "groq-gpt-oss-120b": "balanced",
  "together-inkling-2-small": "fast_economical",
  "together-deepseek-flash-1214": "fast_economical",
};

export function inferModelQualityTier(model: ModelPricing): QualityRequirement {
  if (model.id in REPRESENTATIVE_TIER_BY_MODEL_ID) {
    return REPRESENTATIVE_TIER_BY_MODEL_ID[model.id];
  }
  const role: CatalogRole = model.catalogRole;
  if (role === "flagship") return "frontier";
  if (role === "mid_tier") {
    // Small/flash-priced models ($0.15/$0.60) belong in fast_economical for task-level quality
    return model.output >= 1.5 ? "balanced" : "fast_economical";
  }
  if (role === "smallest") return "fast_economical";
  return "balanced";
}

function getTaskSuitabilityScore(
  model: ModelPricing,
  tier: QualityRequirement,
  taskType: TaskType,
  repeatedPrefixPct: number,
  batchEligiblePct: number
): number {
  let score = 0;

  // Prefer active GA models over preview models
  if (model.status === "active") score += 20;

  // Task-specific alignment
  if (
    taskType === "classification" ||
    taskType === "extraction" ||
    taskType === "evaluation"
  ) {
    if (tier === "fast_economical") score += 15;
    if (tier === "balanced") score += 10;
  } else if (taskType === "code_generation" || taskType === "rag") {
    if (tier === "frontier") score += 15;
    if (tier === "balanced") score += 12;
  } else if (taskType === "chat" || taskType === "summarization") {
    if (tier === "balanced") score += 14;
    if (tier === "fast_economical") score += 10;
  }

  // Bonus when caching or batching is needed and supported by the candidate
  if (repeatedPrefixPct > 0 && model.cachedInput !== null) {
    score += 8;
  }
  if (batchEligiblePct > 0 && model.batchInput !== null) {
    score += 6;
  }

  return score;
}

function buildSuitabilityExplanation(
  candidate: ModelEndpointSummary,
  taskType: TaskType,
  qualityRequirement: QualityRequirement,
  savingsPct: number,
  isSameProvider: boolean
): string {
  const providerContext = isSameProvider
    ? `Stays within ${candidate.providerName}, minimizing integration changes.`
    : `Available via ${candidate.providerName} (${candidate.displayName}).`;

  return `${candidate.displayName} meets your "${QUALITY_LABELS[qualityRequirement]}" quality requirement for ${TASK_LABELS[taskType]} while cutting monthly spend by ${savingsPct.toFixed(1)}%. ${providerContext}`;
}

function buildTradeOffs(
  current: ModelEndpointSummary,
  candidate: ModelEndpointSummary,
  candidatePricing: ModelPricing,
  currentPricing: ModelPricing,
  repeatedPrefixPct: number,
  batchEligiblePct: number
): string[] {
  const tradeOffs: string[] = [];

  if (candidate.providerId !== current.providerId) {
    tradeOffs.push(
      `Requires migrating API integration and prompt formatting from ${current.providerName} to ${candidate.providerName}.`
    );
  }

  if (QUALITY_RANK[candidate.qualityTier] < QUALITY_RANK[current.qualityTier]) {
    tradeOffs.push(
      `Steps down from ${current.catalogRole} (${current.qualityTier}) to ${candidate.catalogRole} (${candidate.qualityTier}) tier; validate edge-case accuracy on your eval set.`
    );
  }

  if (candidate.status === "preview") {
    tradeOffs.push(
      "Currently in public preview; verify rate limits and SLA guarantees before full production rollout."
    );
  }

  if (
    repeatedPrefixPct > 0 &&
    currentPricing.cachedInput !== null &&
    candidatePricing.cachedInput === null
  ) {
    tradeOffs.push(
      `${candidate.displayName} does not list explicit prompt-caching rates, which may reduce caching benefits on repeated prefixes.`
    );
  }

  if (
    batchEligiblePct > 0 &&
    currentPricing.batchInput !== null &&
    candidatePricing.batchInput === null
  ) {
    tradeOffs.push(
      `${candidate.displayName} does not publish a batch API discount for async workloads.`
    );
  }

  if (tradeOffs.length === 0) {
    tradeOffs.push(
      "Run a small A/B evaluation on representative production prompts to confirm output tone and formatting parity."
    );
  }

  return tradeOffs;
}

export function recommendModelAlternativesForLine(
  line: WorkloadLineItem,
  catalog: ProviderCatalog[] = MODEL_CATALOG,
  topN = 3
): WorkloadModelRecommendationResult {
  const validated = confirmedWorkloadLineSchema.safeParse(line);
  if (!validated.success) {
    return {
      lineId: line.id,
      lineName: line.name,
      taskType: line.taskType,
      qualityRequirement: line.qualityRequirement,
      status: "unpriced",
      alternatives: [],
      message:
        validated.error.issues[0]?.message ??
        "Workload line is missing required request or token counts.",
    };
  }

  const confirmed = validated.data;
  const currentLookup = matchCatalogModel(
    confirmed.provider,
    confirmed.model,
    catalog
  );

  if (!currentLookup.match) {
    return {
      lineId: confirmed.id,
      lineName: confirmed.name,
      taskType: confirmed.taskType,
      qualityRequirement: confirmed.qualityRequirement,
      status: "unpriced",
      alternatives: [],
      message: `Current model "${confirmed.model}" could not be matched in the catalog.`,
    };
  }

  const currentPricing = currentLookup.match.pricing;
  if (
    !Number.isFinite(currentPricing.input) ||
    currentPricing.input < 0 ||
    !Number.isFinite(currentPricing.output) ||
    currentPricing.output < 0
  ) {
    return {
      lineId: confirmed.id,
      lineName: confirmed.name,
      taskType: confirmed.taskType,
      qualityRequirement: confirmed.qualityRequirement,
      status: "unpriced",
      alternatives: [],
      message: `Pricing rates are missing or invalid for "${currentPricing.displayName}".`,
    };
  }
  const currentMetrics = calculateMonthlyCostMetrics({
    monthlyRequests: confirmed.monthlyRequests,
    avgInputTokens: confirmed.avgInputTokens,
    avgOutputTokens: confirmed.avgOutputTokens,
    inputPricePer1M: currentPricing.input,
    outputPricePer1M: currentPricing.output,
  });

  const currentSummary: ModelEndpointSummary = {
    providerId: currentLookup.match.providerId,
    providerName: currentLookup.match.providerName,
    modelId: currentPricing.id,
    displayName: currentPricing.displayName,
    inputPricePer1M: currentPricing.input,
    outputPricePer1M: currentPricing.output,
    monthlyCost: currentMetrics.totalMonthlyCost,
    catalogRole: currentPricing.catalogRole,
    qualityTier: inferModelQualityTier(currentPricing),
    status: currentPricing.status,
  };

  const requiredRank = QUALITY_RANK[confirmed.qualityRequirement];

  interface ScoredCandidate {
    recommendation: ModelAlternativeRecommendation;
    suitabilityScore: number;
    isSameProvider: boolean;
  }

  const candidates: ScoredCandidate[] = [];

  for (const provider of catalog) {
    for (const model of provider.models) {
      if (model.id === currentPricing.id) continue;
      // Exclude preview models from automated production recommendations
      if (model.status !== "active") continue;

      const candidateTier = inferModelQualityTier(model);
      if (QUALITY_RANK[candidateTier] < requiredRank) {
        continue;
      }

      const candidateMetrics = calculateMonthlyCostMetrics({
        monthlyRequests: confirmed.monthlyRequests,
        avgInputTokens: confirmed.avgInputTokens,
        avgOutputTokens: confirmed.avgOutputTokens,
        inputPricePer1M: model.input,
        outputPricePer1M: model.output,
      });

      const monthlySavings =
        currentSummary.monthlyCost - candidateMetrics.totalMonthlyCost;

      if (monthlySavings <= 0.0001) {
        continue;
      }

      const annualSavings = monthlySavings * 12;
      const savingsPercentage =
        currentSummary.monthlyCost > 0
          ? (monthlySavings / currentSummary.monthlyCost) * 100
          : 0;

      const candidateSummary: ModelEndpointSummary = {
        providerId: provider.id,
        providerName: provider.name,
        modelId: model.id,
        displayName: model.displayName,
        inputPricePer1M: model.input,
        outputPricePer1M: model.output,
        monthlyCost: candidateMetrics.totalMonthlyCost,
        catalogRole: model.catalogRole,
        qualityTier: candidateTier,
        status: model.status,
      };

      const isSameProvider = provider.id === currentSummary.providerId;
      const suitabilityScore = getTaskSuitabilityScore(
        model,
        candidateTier,
        confirmed.taskType,
        confirmed.repeatedPrefixPct,
        confirmed.batchEligiblePct
      );

      candidates.push({
        isSameProvider,
        suitabilityScore,
        recommendation: {
          currentModel: currentSummary,
          recommendedModel: candidateSummary,
          costDifference: {
            monthlySavings,
            annualSavings,
            savingsPercentage,
            inputPriceDeltaPer1M: currentSummary.inputPricePer1M - model.input,
            outputPriceDeltaPer1M:
              currentSummary.outputPricePer1M - model.output,
          },
          estimatedSavings: {
            monthlyUsd: monthlySavings,
            annualUsd: annualSavings,
            percentage: savingsPercentage,
          },
          suitabilityExplanation: buildSuitabilityExplanation(
            candidateSummary,
            confirmed.taskType,
            confirmed.qualityRequirement,
            savingsPercentage,
            isSameProvider
          ),
          tradeOffs: buildTradeOffs(
            currentSummary,
            candidateSummary,
            model,
            currentPricing,
            confirmed.repeatedPrefixPct,
            confirmed.batchEligiblePct
          ),
        },
      });
    }
  }

  candidates.sort((a, b) => {
    const savingsDiff =
      b.recommendation.costDifference.monthlySavings -
      a.recommendation.costDifference.monthlySavings;
    if (Math.abs(savingsDiff) > 0.01) return savingsDiff;
    if (b.suitabilityScore !== a.suitabilityScore) {
      return b.suitabilityScore - a.suitabilityScore;
    }
    return Number(b.isSameProvider) - Number(a.isSameProvider);
  });

  const topAlternatives = candidates
    .slice(0, topN)
    .map((entry) => entry.recommendation);

  if (topAlternatives.length === 0) {
    return {
      lineId: confirmed.id,
      lineName: confirmed.name,
      taskType: confirmed.taskType,
      qualityRequirement: confirmed.qualityRequirement,
      status: "already_optimal",
      currentModel: currentSummary,
      alternatives: [],
      message: `${currentSummary.displayName} is already the lowest-cost catalog model that meets your "${QUALITY_LABELS[confirmed.qualityRequirement]}" quality requirement.`,
    };
  }

  return {
    lineId: confirmed.id,
    lineName: confirmed.name,
    taskType: confirmed.taskType,
    qualityRequirement: confirmed.qualityRequirement,
    status: "recommended",
    currentModel: currentSummary,
    alternatives: topAlternatives,
    message: `Found ${topAlternatives.length} cheaper ${
      topAlternatives.length === 1 ? "alternative" : "alternatives"
    } meeting your quality requirement.`,
  };
}

export function recommendModelAlternatives(
  lines: WorkloadLineItem[],
  catalog: ProviderCatalog[] = MODEL_CATALOG
): WorkloadModelRecommendationResult[] {
  return lines.map((line) => recommendModelAlternativesForLine(line, catalog));
}
