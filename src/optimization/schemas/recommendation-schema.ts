import { z } from "zod";

export const modelEndpointSummarySchema = z.object({
  providerId: z.string().min(1),
  providerName: z.string().min(1),
  modelId: z.string().min(1),
  displayName: z.string().min(1),
  inputPricePer1M: z.number().nonnegative(),
  outputPricePer1M: z.number().nonnegative(),
  monthlyCost: z.number().nonnegative(),
  catalogRole: z.enum(["flagship", "mid_tier", "smallest", "representative"]),
  qualityTier: z.enum(["frontier", "balanced", "fast_economical"]),
  status: z.enum(["active", "preview"]),
});

export const modelAlternativeRecommendationSchema = z.object({
  currentModel: modelEndpointSummarySchema,
  recommendedModel: modelEndpointSummarySchema,
  costDifference: z.object({
    monthlySavings: z.number().positive(),
    annualSavings: z.number().positive(),
    savingsPercentage: z.number().min(0).max(100),
    inputPriceDeltaPer1M: z.number(),
    outputPriceDeltaPer1M: z.number(),
  }),
  estimatedSavings: z.object({
    monthlyUsd: z.number().positive(),
    annualUsd: z.number().positive(),
    percentage: z.number().min(0).max(100),
  }),
  suitabilityExplanation: z.string().min(1),
  tradeOffs: z.array(z.string().min(1)).min(1),
});

export const workloadModelRecommendationResultSchema = z.object({
  lineId: z.string().min(1),
  lineName: z.string().min(1),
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
  status: z.enum(["recommended", "already_optimal", "unpriced"]),
  currentModel: modelEndpointSummarySchema.optional(),
  alternatives: z.array(modelAlternativeRecommendationSchema).max(3),
  message: z.string().min(1),
});
