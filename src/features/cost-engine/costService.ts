import {
  MODEL_CATALOG,
  VERIFIED_AT,
  type ModelPricing,
  type ProviderCatalog,
} from "../model-catalog/data/modelCatalog.ts";
import { confirmedWorkloadLineSchema } from "../workload/schemas/workloadSchema.ts";
import type { WorkloadLineItem } from "../workload/types.ts";
import { calculateMonthlyCostMetrics } from "./calculations.ts";
import type {
  CombinedExpenditure,
  MatchedCatalogModel,
  WorkloadCostCalculationResult,
  WorkloadLineCostResult,
} from "./types.ts";

const PROVIDER_ALIASES: Record<string, string[]> = {
  openai: ["openai"],
  anthropic: ["anthropic"],
  google: ["google-gemini"],
  "google-gemini": ["google-gemini"],
  mistral: ["mistral"],
  deepseek: ["deepseek"],
  groq: ["groq"],
  together: ["together"],
  open_weight: ["mistral", "deepseek", "groq", "together"],
};

function normalizeKey(value: string): string {
  return value.trim().toLowerCase();
}

function findModelInProvider(
  provider: ProviderCatalog,
  modelQuery: string
): ModelPricing | undefined {
  const target = normalizeKey(modelQuery);
  return provider.models.find(
    (m) =>
      normalizeKey(m.id) === target ||
      normalizeKey(m.apiModelId) === target ||
      normalizeKey(m.displayName) === target
  );
}

export function matchCatalogModel(
  providerId: string,
  modelId: string,
  catalog: ProviderCatalog[] = MODEL_CATALOG
): { match?: MatchedCatalogModel; reason?: "UNKNOWN_PROVIDER" | "UNKNOWN_MODEL" } {
  const normalizedProvider = normalizeKey(providerId);
  const candidateProviderIds = PROVIDER_ALIASES[normalizedProvider] ?? [
    normalizedProvider,
  ];

  const matchingProviders = catalog.filter((provider) =>
    candidateProviderIds.includes(normalizeKey(provider.id))
  );

  if (matchingProviders.length === 0) {
    return { reason: "UNKNOWN_PROVIDER" };
  }

  for (const provider of matchingProviders) {
    const model = findModelInProvider(provider, modelId);
    if (model) {
      return {
        match: {
          providerId: provider.id,
          providerName: provider.name,
          pricing: model,
        },
      };
    }
  }

  return { reason: "UNKNOWN_MODEL" };
}

function hasValidPricing(pricing: ModelPricing): boolean {
  return (
    typeof pricing.input === "number" &&
    Number.isFinite(pricing.input) &&
    pricing.input >= 0 &&
    typeof pricing.output === "number" &&
    Number.isFinite(pricing.output) &&
    pricing.output >= 0
  );
}

export function calculateWorkloadCosts(
  lines: WorkloadLineItem[],
  catalog: ProviderCatalog[] = MODEL_CATALOG
): WorkloadCostCalculationResult {
  const lineResults: WorkloadLineCostResult[] = [];

  const totals: CombinedExpenditure = {
    monthlyInputTokens: 0,
    monthlyOutputTokens: 0,
    totalMonthlyTokens: 0,
    totalMonthlyRequests: 0,
    inputCost: 0,
    outputCost: 0,
    totalMonthlyCost: 0,
    totalAnnualCost: 0,
    blendedCostPerRequest: 0,
  };

  let pricedLineCount = 0;
  let unpricedLineCount = 0;

  for (const line of lines) {
    const validated = confirmedWorkloadLineSchema.safeParse(line);
    if (!validated.success) {
      unpricedLineCount += 1;
      lineResults.push({
        lineId: line.id,
        name: line.name,
        provider: line.provider,
        model: line.model,
        status: "unpriced",
        reason: "MISSING_USAGE",
        message:
          validated.error.issues[0]?.message ??
          "Workload line is missing required request or token counts.",
      });
      continue;
    }

    const confirmed = validated.data;
    const lookup = matchCatalogModel(confirmed.provider, confirmed.model, catalog);

    if (!lookup.match) {
      unpricedLineCount += 1;
      const reason = lookup.reason ?? "UNKNOWN_MODEL";
      lineResults.push({
        lineId: confirmed.id,
        name: confirmed.name,
        provider: confirmed.provider,
        model: confirmed.model,
        status: "unpriced",
        reason,
        message:
          reason === "UNKNOWN_PROVIDER"
            ? `Provider "${confirmed.provider}" was not found in the model catalog.`
            : `Model "${confirmed.model}" was not found under provider "${confirmed.provider}".`,
      });
      continue;
    }

    if (!hasValidPricing(lookup.match.pricing)) {
      unpricedLineCount += 1;
      lineResults.push({
        lineId: confirmed.id,
        name: confirmed.name,
        provider: confirmed.provider,
        model: confirmed.model,
        status: "unpriced",
        reason: "MISSING_PRICING",
        message: `Pricing rates are missing or invalid for "${lookup.match.pricing.displayName}".`,
      });
      continue;
    }

    const metrics = calculateMonthlyCostMetrics({
      monthlyRequests: confirmed.monthlyRequests,
      avgInputTokens: confirmed.avgInputTokens,
      avgOutputTokens: confirmed.avgOutputTokens,
      inputPricePer1M: lookup.match.pricing.input,
      outputPricePer1M: lookup.match.pricing.output,
    });

    const annualCost = metrics.totalMonthlyCost * 12;

    pricedLineCount += 1;
    totals.monthlyInputTokens += metrics.monthlyInputTokens;
    totals.monthlyOutputTokens += metrics.monthlyOutputTokens;
    totals.totalMonthlyTokens += metrics.totalMonthlyTokens;
    totals.totalMonthlyRequests += confirmed.monthlyRequests;
    totals.inputCost += metrics.inputCost;
    totals.outputCost += metrics.outputCost;
    totals.totalMonthlyCost += metrics.totalMonthlyCost;
    totals.totalAnnualCost += annualCost;

    lineResults.push({
      lineId: confirmed.id,
      name: confirmed.name,
      provider: confirmed.provider,
      model: confirmed.model,
      status: "calculated",
      matchedModel: lookup.match,
      metrics,
      annualCost,
    });
  }

  totals.blendedCostPerRequest =
    totals.totalMonthlyRequests > 0
      ? totals.totalMonthlyCost / totals.totalMonthlyRequests
      : 0;

  return {
    catalogVerifiedAt: VERIFIED_AT,
    lines: lineResults,
    pricedLineCount,
    unpricedLineCount,
    hasUnpricedLines: unpricedLineCount > 0,
    totals,
  };
}
