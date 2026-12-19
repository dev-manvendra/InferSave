import assert from "node:assert/strict";
import test from "node:test";
import type { WorkloadLineItem } from "../../src/features/workload/types.ts";
import { analyzeBatchProcessingForLine } from "../../src/optimization/engine/batch-optimizer.ts";

function makeLine(overrides: Partial<WorkloadLineItem> = {}): WorkloadLineItem {
  return {
    id: "line-1",
    name: "Nightly Summarizer",
    provider: "anthropic",
    model: "claude-sonnet-5-5",
    monthlyRequests: 100_000,
    avgInputTokens: 2_000,
    avgOutputTokens: 500,
    taskType: "summarization",
    qualityRequirement: "balanced",
    repeatedPrefixPct: 0,
    batchEligiblePct: 60,
    inferredFields: [],
    missingFields: [],
    confidence: "high",
    clarifications: [],
    ...overrides,
  };
}

test("calculates net batch savings for partial batch-eligible workloads", () => {
  // Claude Sonnet 5.5: $2.00/$10.00 standard, $1.00/$5.00 batch (50% off)
  // Baseline: 100k * (2000*2 + 500*10)/1M = $900/mo
  // 60% batch-eligible => 50% off 60% of spend = $270/mo savings (30% total)
  const result = analyzeBatchProcessingForLine(makeLine());

  assert.equal(result.eligible, true);
  assert.equal(result.eligibilityReason, "ELIGIBLE");
  assert.equal(result.batchProcessedPct, 60);
  assert.equal(result.batchRequestsMonthly, 60_000);
  assert.equal(result.realtimeRequestsMonthly, 40_000);
  assert.equal(result.estimatedSavings.monthlyUsd, 270);
  assert.equal(result.estimatedSavings.annualUsd, 3_240);
  assert.equal(result.estimatedSavings.percentage, 30);
  assert.ok(result.tradeOffs.length >= 2);
});

test("returns ineligible when batchEligiblePct is 0", () => {
  const result = analyzeBatchProcessingForLine(
    makeLine({ batchEligiblePct: 0 })
  );

  assert.equal(result.eligible, false);
  assert.equal(result.eligibilityReason, "NO_BATCH_ELIGIBLE_REQUESTS");
  assert.equal(result.estimatedSavings.monthlyUsd, 0);
});

test("returns unsupported when model has no batch pricing", () => {
  const result = analyzeBatchProcessingForLine(
    makeLine({
      provider: "open_weight",
      model: "deepseek-v4-pro",
      batchEligiblePct: 100,
    })
  );

  assert.equal(result.eligible, false);
  assert.equal(result.eligibilityReason, "UNSUPPORTED_BY_MODEL");
  assert.equal(result.estimatedSavings.monthlyUsd, 0);
});
