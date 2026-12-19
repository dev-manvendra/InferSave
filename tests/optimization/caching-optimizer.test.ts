import assert from "node:assert/strict";
import test from "node:test";
import type { WorkloadLineItem } from "../../src/features/workload/types.ts";
import { analyzePromptCachingForLine } from "../../src/optimization/engine/caching-optimizer.ts";

function makeLine(overrides: Partial<WorkloadLineItem> = {}): WorkloadLineItem {
  return {
    id: "line-1",
    name: "RAG Copilot",
    provider: "openai",
    model: "gpt-6.2-sol",
    monthlyRequests: 200_000,
    avgInputTokens: 2_000,
    avgOutputTokens: 300,
    taskType: "rag",
    qualityRequirement: "balanced",
    repeatedPrefixPct: 75,
    batchEligiblePct: 0,
    inferredFields: [],
    missingFields: [],
    confidence: "high",
    clarifications: [],
    ...overrides,
  };
}

test("calculates net caching savings including cache write charges", () => {
  // 2,000 * 75% = 1,500 repeated tokens (>= 1,024 min)
  // 200,000 * 1,500 = 300M repeated tokens/mo
  // GPT-6.2 Sol: input $2.00, cachedInput $0.10, cacheWrite5m $2.50
  const result = analyzePromptCachingForLine(makeLine());

  assert.equal(result.eligible, true);
  assert.equal(result.eligibilityReason, "ELIGIBLE");
  assert.equal(result.repeatedPrefixTokensPerRequest, 1_500);
  assert.equal(result.estimatedCachedTokensMonthly, 285_000_000);
  assert.ok(result.additionalCharges.cacheWriteCost > 0);
  assert.equal(result.additionalCharges.cacheStorageCost, 0);
  assert.ok(result.netSavings.monthlyUsd > 500);
  assert.ok(result.recommendation.includes("GPT-6.2 Sol"));
});

test("rejects workloads below minimum cacheable token threshold", () => {
  // 800 * 50% = 400 tokens < 1,024 min
  const result = analyzePromptCachingForLine(
    makeLine({ avgInputTokens: 800, repeatedPrefixPct: 50 })
  );

  assert.equal(result.eligible, false);
  assert.equal(result.eligibilityReason, "BELOW_MIN_TOKENS");
  assert.equal(result.netSavings.monthlyUsd, 0);
});

test("rejects models without cachedInput pricing support", () => {
  const result = analyzePromptCachingForLine(
    makeLine({ provider: "open_weight", model: "mistral-small-2603" })
  );

  assert.equal(result.eligible, false);
  assert.equal(result.eligibilityReason, "UNSUPPORTED_BY_MODEL");
  assert.equal(result.netSavings.monthlyUsd, 0);
});

test("accounts for Gemini context cache storage charges", () => {
  const result = analyzePromptCachingForLine(
    makeLine({
      provider: "google",
      model: "gemini-3.5-flash-lite",
      monthlyRequests: 500_000,
      avgInputTokens: 3_000,
      repeatedPrefixPct: 80,
    })
  );

  assert.equal(result.eligible, true);
  assert.ok(result.additionalCharges.cacheStorageCost > 0);
  assert.equal(result.additionalCharges.cacheWriteCost, 0);
  assert.ok(result.netSavings.monthlyUsd > 0);
});
