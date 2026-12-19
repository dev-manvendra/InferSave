import assert from "node:assert/strict";
import test from "node:test";
import type { WorkloadLineItem } from "../../src/features/workload/types.ts";
import { analyzeCommittedCapacityForLine } from "../../src/optimization/engine/capacity-optimizer.ts";
import { analyzeTieredRoutingForLine } from "../../src/optimization/engine/routing-optimizer.ts";
import { calculateWorkloadOptimizations } from "../../src/optimization/engine/savings-calculator.ts";

function makeLine(overrides: Partial<WorkloadLineItem> = {}): WorkloadLineItem {
  return {
    id: "line-1",
    name: "Support Copilot",
    provider: "openai",
    model: "gpt-6.3-astra",
    monthlyRequests: 300_000,
    avgInputTokens: 2_000,
    avgOutputTokens: 400,
    taskType: "chat",
    qualityRequirement: "balanced",
    repeatedPrefixPct: 75,
    batchEligiblePct: 30,
    inferredFields: [],
    missingFields: [],
    confidence: "high",
    clarifications: [],
    ...overrides,
  };
}

test("routing optimizer identifies hybrid routing savings for flagship/mid-tier workloads", () => {
  const result = analyzeTieredRoutingForLine(makeLine());

  assert.equal(result.eligible, true);
  assert.equal(result.eligibilityReason, "ELIGIBLE");
  assert.ok(result.proposedStrategy.length > 0);
  assert.ok(result.modelAllocation.length >= 2);
  const totalPct = result.modelAllocation.reduce(
    (sum, item) => sum + item.trafficPct,
    0
  );
  assert.equal(totalPct, 100);
  assert.ok(result.estimatedMonthlyCost < result.baselineMonthlyCost);
  assert.ok(result.assumptions.length > 0);
  assert.ok(result.qualityConsiderations.length > 0);
  assert.ok(result.routedTrafficPct > 0);
  assert.ok(result.routedModel !== null);
  assert.ok(result.estimatedSavings.monthlyUsd > 0);
});

test("routing optimizer skips already economical models", () => {
  const result = analyzeTieredRoutingForLine(
    makeLine({ model: "gpt-6-luna", qualityRequirement: "fast_economical" })
  );

  assert.equal(result.eligible, false);
  assert.equal(result.eligibilityReason, "ALREADY_ECONOMICAL");
});

test("capacity optimizer applies assumed 20% discount with commitment caveat", () => {
  const result = analyzeCommittedCapacityForLine(makeLine());

  assert.equal(result.eligible, true);
  assert.equal(result.isGuaranteed, false);
  assert.equal(result.discountPct, 20);
  assert.ok(result.eligibleSpend > 0);
  assert.equal(
    Number((result.eligibleSpend * 0.2).toFixed(4)),
    Number(result.estimatedDiscount.monthlyUsd.toFixed(4))
  );
  assert.equal(
    Number((result.eligibleSpend - result.estimatedDiscount.monthlyUsd).toFixed(4)),
    Number(result.netCost.toFixed(4))
  );
  assert.ok(result.commitmentCaveat.toLowerCase().includes("not a guaranteed"));
});

test("capacity optimizer marks low-volume workloads below threshold", () => {
  const result = analyzeCommittedCapacityForLine(
    makeLine({ monthlyRequests: 5_000 })
  );

  assert.equal(result.eligible, false);
  assert.equal(result.eligibilityReason, "BELOW_VOLUME_THRESHOLD");
  assert.equal(result.estimatedDiscount.monthlyUsd, 0);
  assert.equal(result.netCost, result.eligibleSpend);
});

test("savings calculator aggregates all levers without exceeding baseline spend", () => {
  const summary = calculateWorkloadOptimizations([makeLine()]);

  assert.ok(summary.currentMonthlyCost > 0);
  assert.ok(summary.optimizedMonthlyCost >= 0);
  assert.ok(summary.optimizedMonthlyCost < summary.currentMonthlyCost);
  assert.equal(
    Number((summary.currentMonthlyCost - summary.optimizedMonthlyCost).toFixed(4)),
    Number(summary.totalMonthlySavings.toFixed(4))
  );
  assert.equal(summary.breakdown.length, 5);
  assert.equal(summary.highSavingsEligible, true);
});
