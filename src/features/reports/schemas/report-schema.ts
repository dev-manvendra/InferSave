import { z } from "zod";

export const reportMetadataSchema = z.object({
  reportId: z.string().min(1),
  createdAt: z.string().datetime(),
  pricingDataVersion: z.string().min(1),
});

export const reportWorkloadEntrySchema = z.object({
  lineId: z.string().min(1),
  name: z.string().min(1),
  provider: z.enum(["openai", "anthropic", "google", "open_weight"]),
  providerName: z.string().min(1),
  model: z.string().min(1),
  modelDisplayName: z.string().min(1),
  taskType: z.enum([
    "chat",
    "rag",
    "summarization",
    "classification",
    "extraction",
    "code_generation",
    "evaluation",
  ]),
  qualityRequirement: z.enum(["frontier", "balanced", "fast_economical"]),
  monthlyRequests: z.number().int().nonnegative(),
  repeatedPrefixPct: z.number().min(0).max(100),
  batchEligiblePct: z.number().min(0).max(100),
});

export const reportUsageEntrySchema = z.object({
  lineId: z.string().min(1),
  avgInputTokens: z.number().int().nonnegative(),
  avgOutputTokens: z.number().int().nonnegative(),
  monthlyInputTokens: z.number().nonnegative(),
  monthlyOutputTokens: z.number().nonnegative(),
  totalMonthlyTokens: z.number().nonnegative(),
});

export const reportUsageSectionSchema = z.object({
  totalMonthlyRequests: z.number().nonnegative(),
  totalMonthlyInputTokens: z.number().nonnegative(),
  totalMonthlyOutputTokens: z.number().nonnegative(),
  totalMonthlyTokens: z.number().nonnegative(),
  byLine: z.array(reportUsageEntrySchema).min(1),
});

export const reportBaselineLineCostSchema = z.object({
  lineId: z.string().min(1),
  monthlyCost: z.number().nonnegative(),
  annualCost: z.number().nonnegative(),
  costPerRequest: z.number().nonnegative(),
});

export const reportBaselineSectionSchema = z.object({
  currentMonthlyCost: z.number().nonnegative(),
  currentAnnualCost: z.number().nonnegative(),
  blendedCostPerRequest: z.number().nonnegative(),
  byLine: z.array(reportBaselineLineCostSchema).min(1),
});

export const reportModelRecommendationSummarySchema = z.object({
  lineId: z.string().min(1),
  lineName: z.string().min(1),
  currentModel: z.string().min(1),
  recommendedModel: z.string().min(1).nullable(),
  recommendedProvider: z.string().min(1).nullable(),
  recommendedMonthlyCost: z.number().nonnegative().nullable(),
  monthlySavings: z.number().nonnegative(),
  annualSavings: z.number().nonnegative(),
  suitabilityExplanation: z.string().min(1),
  tradeOffs: z.array(z.string()),
});

export const reportStrategySummarySchema = z.object({
  lineId: z.string().min(1),
  lineName: z.string().min(1),
  caching: z.object({
    eligible: z.boolean(),
    monthlySavings: z.number().nonnegative(),
    recommendation: z.string().min(1),
  }),
  batch: z.object({
    eligible: z.boolean(),
    batchProcessedPct: z.number().min(0).max(100),
    monthlySavings: z.number().nonnegative(),
    recommendation: z.string().min(1),
  }),
  routing: z.object({
    eligible: z.boolean(),
    proposedStrategy: z.string().min(1),
    monthlySavings: z.number().nonnegative(),
    recommendation: z.string().min(1),
  }),
  committedCapacity: z.object({
    eligible: z.boolean(),
    isGuaranteed: z.boolean(),
    discountPct: z.number().min(0).max(100),
    monthlySavings: z.number().nonnegative(),
    caveat: z.string().min(1),
  }),
});

export const reportOptimizationSectionSchema = z.object({
  documentedOrder: z.array(z.string().min(1)).min(1),
  recommendedModels: z.array(reportModelRecommendationSummarySchema).min(1),
  strategies: z.array(reportStrategySummarySchema).min(1),
});

export const reportIndividualSavingSchema = z.object({
  step: z.number().int().min(1),
  strategy: z.enum([
    "model_alternatives",
    "tiered_routing",
    "prompt_caching",
    "batch_processing",
    "committed_capacity",
  ]),
  label: z.string().min(1),
  monthlySavings: z.number().nonnegative(),
  annualSavings: z.number().nonnegative(),
  shareOfSavingsPct: z.number().min(0).max(100),
});

export const reportSavingsSectionSchema = z.object({
  individual: z.array(reportIndividualSavingSchema),
  combined: z.object({
    monthlySavings: z.number().nonnegative(),
    annualSavings: z.number().nonnegative(),
    savingsPct: z.number().min(0).max(100),
  }),
});

export const reportFinalResultSectionSchema = z.object({
  optimizedMonthlyCost: z.number().nonnegative(),
  optimizedAnnualCost: z.number().nonnegative(),
  monthlySavings: z.number().nonnegative(),
  annualSavings: z.number().nonnegative(),
  savingsPct: z.number().min(0).max(100),
  highSavingsEligible: z.boolean(),
});

export const reportPricingReferenceSchema = z.object({
  providerId: z.string().min(1),
  providerName: z.string().min(1),
  modelId: z.string().min(1),
  displayName: z.string().min(1),
  inputPricePer1M: z.number().nonnegative(),
  outputPricePer1M: z.number().nonnegative(),
  cachedInputPricePer1M: z.number().nonnegative().nullable(),
  batchInputPricePer1M: z.number().nonnegative().nullable(),
  batchOutputPricePer1M: z.number().nonnegative().nullable(),
  sourceUrl: z.string().min(1),
});

export const reportAssumptionsSectionSchema = z.object({
  optimizationOrder: z.array(z.string().min(1)).min(1),
  routingAssumptions: z.array(z.string().min(1)),
  committedCapacityCaveat: z.string().min(1),
  notes: z.array(z.string().min(1)),
});

export const costOptimizationReportSchema = z
  .object({
    metadata: reportMetadataSchema,
    workload: z.array(reportWorkloadEntrySchema).min(1),
    usage: reportUsageSectionSchema,
    baseline: reportBaselineSectionSchema,
    optimization: reportOptimizationSectionSchema,
    savings: reportSavingsSectionSchema,
    finalResult: reportFinalResultSectionSchema,
    assumptions: reportAssumptionsSectionSchema,
    pricingReferences: z.array(reportPricingReferenceSchema),
  })
  .strict();
