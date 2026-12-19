import assert from "node:assert/strict";
import test from "node:test";
import type { WorkloadLineItem } from "../../src/features/workload/types.ts";
import { recommendModelAlternativesForLine } from "../../src/optimization/engine/model-recommender.ts";
import { workloadModelRecommendationResultSchema } from "../../src/optimization/schemas/recommendation-schema.ts";

function makeLine(overrides: Partial<WorkloadLineItem> = {}): WorkloadLineItem {
  return {
    id: "line-1",
    name: "Support Copilot",
    provider: "openai",
    model: "gpt-6.3-astra",
    monthlyRequests: 100_000,
    avgInputTokens: 1_500,
    avgOutputTokens: 400,
    taskType: "chat",
    qualityRequirement: "frontier",
    repeatedPrefixPct: 40,
    batchEligiblePct: 0,
    inferredFields: [],
    missingFields: [],
    confidence: "high",
    clarifications: [],
    ...overrides,
  };
}

test("excludes models below the required frontier quality tier and returns top 3 cheaper frontier alternatives", () => {
  const result = recommendModelAlternativesForLine(
    makeLine({
      provider: "openai",
      model: "gpt-6.3-astra",
      qualityRequirement: "frontier",
    })
  );

  assert.equal(result.status, "recommended");
  assert.ok(result.alternatives.length > 0 && result.alternatives.length <= 3);

  for (const alt of result.alternatives) {
    assert.equal(alt.recommendedModel.qualityTier, "frontier");
    assert.ok(alt.costDifference.monthlySavings > 0);
    assert.ok(alt.estimatedSavings.annualUsd > 0);
    assert.ok(alt.suitabilityExplanation.length > 0);
    assert.ok(alt.tradeOffs.length > 0);
  }

  // Must validate cleanly against Zod schema
  const parsed = workloadModelRecommendationResultSchema.safeParse(result);
  assert.equal(parsed.success, true);
});

test("balanced quality requirement includes mid_tier and frontier but excludes smallest", () => {
  const result = recommendModelAlternativesForLine(
    makeLine({
      provider: "openai",
      model: "gpt-6.2-sol",
      qualityRequirement: "balanced",
      taskType: "rag",
    })
  );

  assert.equal(result.status, "recommended");
  assert.ok(result.alternatives.length <= 3);
  for (const alt of result.alternatives) {
    assert.notEqual(alt.recommendedModel.qualityTier, "fast_economical");
    assert.ok(
      alt.recommendedModel.monthlyCost < alt.currentModel.monthlyCost
    );
  }
});

test("returns already_optimal when no cheaper model meets the quality requirement", () => {
  // GPT-OSS 120B (Groq-hosted) ($0.33/$0.71) is the lowest-cost flagship in the catalog
  const result = recommendModelAlternativesForLine(
    makeLine({
      provider: "open_weight",
      model: "openai/gpt-oss-120b",
      qualityRequirement: "frontier",
      taskType: "code_generation",
    })
  );

  assert.equal(result.status, "already_optimal");
  assert.equal(result.alternatives.length, 0);
});

test("returns unpriced when current model is unknown", () => {
  const result = recommendModelAlternativesForLine(
    makeLine({
      model: "unknown-model-xyz",
    })
  );

  assert.equal(result.status, "unpriced");
  assert.equal(result.alternatives.length, 0);
});
