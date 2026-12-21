import { z } from "zod";
import {
  MAX_MONTHLY_REQUESTS,
  MAX_TOKENS_PER_REQUEST,
  MAX_WORKLOAD_ID_LENGTH,
  MAX_WORKLOAD_LINE_COUNT,
  MAX_WORKLOAD_MODEL_LENGTH,
  MAX_WORKLOAD_NAME_LENGTH,
} from "@/features/workload/constants";

const MAX_MONTHLY_TOKENS =
  MAX_MONTHLY_REQUESTS * MAX_TOKENS_PER_REQUEST;

export const reportMetadataSchema = z.object({
  reportId: z.string().min(1).max(128),
  createdAt: z.string().datetime(),
  pricingDataVersion: z.string().min(1).max(64),
});

export const reportWorkloadEntrySchema = z.object({
  lineId: z.string().min(1).max(MAX_WORKLOAD_ID_LENGTH),
  name: z.string().min(1).max(MAX_WORKLOAD_NAME_LENGTH),
  provider: z.enum(["openai", "anthropic", "google", "open_weight"]),
  providerName: z.string().min(1).max(80),
  model: z.string().min(1).max(MAX_WORKLOAD_MODEL_LENGTH),
  modelDisplayName: z.string().min(1).max(MAX_WORKLOAD_MODEL_LENGTH),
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
  monthlyRequests: z
    .number()
    .int()
    .nonnegative()
    .max(MAX_MONTHLY_REQUESTS),
  repeatedPrefixPct: z.number().min(0).max(100),
  batchEligiblePct: z.number().min(0).max(100),
});

export const reportUsageEntrySchema = z.object({
  lineId: z.string().min(1).max(MAX_WORKLOAD_ID_LENGTH),
  avgInputTokens: z.number().int().nonnegative().max(MAX_TOKENS_PER_REQUEST),
  avgOutputTokens: z.number().int().nonnegative().max(MAX_TOKENS_PER_REQUEST),
  monthlyInputTokens: z.number().nonnegative().max(MAX_MONTHLY_TOKENS),
  monthlyOutputTokens: z.number().nonnegative().max(MAX_MONTHLY_TOKENS),
  totalMonthlyTokens: z.number().nonnegative().max(MAX_MONTHLY_TOKENS * 2),
});

export const reportUsageSectionSchema = z.object({
  totalMonthlyRequests: z
    .number()
    .nonnegative()
    .max(MAX_MONTHLY_REQUESTS * MAX_WORKLOAD_LINE_COUNT),
  totalMonthlyInputTokens: z
    .number()
    .nonnegative()
    .max(MAX_MONTHLY_TOKENS * MAX_WORKLOAD_LINE_COUNT),
  totalMonthlyOutputTokens: z
    .number()
    .nonnegative()
    .max(MAX_MONTHLY_TOKENS * MAX_WORKLOAD_LINE_COUNT),
  totalMonthlyTokens: z
    .number()
    .nonnegative()
    .max(MAX_MONTHLY_TOKENS * 2 * MAX_WORKLOAD_LINE_COUNT),
  byLine: z.array(reportUsageEntrySchema).min(1).max(MAX_WORKLOAD_LINE_COUNT),
});

export const reportBaselineLineCostSchema = z.object({
  lineId: z.string().min(1).max(MAX_WORKLOAD_ID_LENGTH),
  monthlyCost: z.number().nonnegative().max(1_000_000_000_000),
  annualCost: z.number().nonnegative().max(12_000_000_000_000),
  costPerRequest: z.number().nonnegative(),
});

export const reportBaselineSectionSchema = z.object({
  currentMonthlyCost: z.number().nonnegative(),
  currentAnnualCost: z.number().nonnegative(),
  blendedCostPerRequest: z.number().nonnegative(),
  byLine: z
    .array(reportBaselineLineCostSchema)
    .min(1)
    .max(MAX_WORKLOAD_LINE_COUNT),
});

export const reportModelRecommendationSummarySchema = z.object({
  lineId: z.string().min(1).max(MAX_WORKLOAD_ID_LENGTH),
  lineName: z.string().min(1).max(MAX_WORKLOAD_NAME_LENGTH),
  currentModel: z.string().min(1).max(MAX_WORKLOAD_MODEL_LENGTH),
  recommendedModel: z.string().min(1).max(MAX_WORKLOAD_MODEL_LENGTH).nullable(),
  recommendedProvider: z.string().min(1).max(80).nullable(),
  recommendedMonthlyCost: z.number().nonnegative().nullable(),
  monthlySavings: z.number().nonnegative(),
  annualSavings: z.number().nonnegative(),
  suitabilityExplanation: z.string().min(1).max(1_000),
  tradeOffs: z.array(z.string().max(500)).max(10),
});

export const reportStrategySummarySchema = z.object({
  lineId: z.string().min(1).max(MAX_WORKLOAD_ID_LENGTH),
  lineName: z.string().min(1).max(MAX_WORKLOAD_NAME_LENGTH),
  caching: z.object({
    eligible: z.boolean(),
    monthlySavings: z.number().nonnegative(),
    recommendation: z.string().min(1).max(800),
  }),
  batch: z.object({
    eligible: z.boolean(),
    batchProcessedPct: z.number().min(0).max(100),
    monthlySavings: z.number().nonnegative(),
    recommendation: z.string().min(1).max(800),
  }),
  routing: z.object({
    eligible: z.boolean(),
    proposedStrategy: z.string().min(1).max(300),
    monthlySavings: z.number().nonnegative(),
    recommendation: z.string().min(1).max(800),
  }),
  committedCapacity: z.object({
    eligible: z.boolean(),
    isGuaranteed: z.boolean(),
    discountPct: z.number().min(0).max(100),
    monthlySavings: z.number().nonnegative(),
    caveat: z.string().min(1).max(800),
  }),
});

export const reportOptimizationSectionSchema = z.object({
  documentedOrder: z.array(z.string().min(1).max(200)).min(1).max(10),
  recommendedModels: z
    .array(reportModelRecommendationSummarySchema)
    .min(1)
    .max(MAX_WORKLOAD_LINE_COUNT),
  strategies: z
    .array(reportStrategySummarySchema)
    .min(1)
    .max(MAX_WORKLOAD_LINE_COUNT),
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
  label: z.string().min(1).max(120),
  monthlySavings: z.number().nonnegative(),
  annualSavings: z.number().nonnegative(),
  shareOfSavingsPct: z.number().min(0).max(100),
});

export const reportSavingsSectionSchema = z.object({
  individual: z.array(reportIndividualSavingSchema).max(MAX_WORKLOAD_LINE_COUNT * 5),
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
  providerId: z.string().min(1).max(80),
  providerName: z.string().min(1).max(80),
  modelId: z.string().min(1).max(MAX_WORKLOAD_MODEL_LENGTH),
  displayName: z.string().min(1).max(MAX_WORKLOAD_MODEL_LENGTH),
  inputPricePer1M: z.number().nonnegative(),
  outputPricePer1M: z.number().nonnegative(),
  cachedInputPricePer1M: z.number().nonnegative().nullable(),
  batchInputPricePer1M: z.number().nonnegative().nullable(),
  batchOutputPricePer1M: z.number().nonnegative().nullable(),
  sourceUrl: z.string().min(1).max(2_048),
});

export const reportAssumptionsSectionSchema = z.object({
  optimizationOrder: z.array(z.string().min(1).max(200)).min(1).max(10),
  routingAssumptions: z.array(z.string().min(1).max(500)).max(50),
  committedCapacityCaveat: z.string().min(1).max(1_000),
  notes: z.array(z.string().min(1).max(500)).max(50),
});

export const costOptimizationReportSchema = z
  .object({
    metadata: reportMetadataSchema,
    workload: z
      .array(reportWorkloadEntrySchema)
      .min(1)
      .max(MAX_WORKLOAD_LINE_COUNT),
    usage: reportUsageSectionSchema,
    baseline: reportBaselineSectionSchema,
    optimization: reportOptimizationSectionSchema,
    savings: reportSavingsSectionSchema,
    finalResult: reportFinalResultSectionSchema,
    assumptions: reportAssumptionsSectionSchema,
    pricingReferences: z.array(reportPricingReferenceSchema).max(200),
  })
  .strict();
