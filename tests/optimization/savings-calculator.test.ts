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

test("savings calculator aggregates all levers in documented order without double-counting", () => {
  const summary = calculateWorkloadOptimizations([makeLine()]);

  assert.equal(summary.documentedOrder.length, 4);
  assert.ok(summary.currentMonthlyCost > 0);
  assert.ok(summary.optimizedMonthlyCost >= 0);
  assert.ok(summary.optimizedMonthlyCost < summary.currentMonthlyCost);
  assert.equal(
    Number((summary.currentMonthlyCost - summary.optimizedMonthlyCost).toFixed(6)),
    Number(summary.totalMonthlySavings.toFixed(6))
  );
  assert.equal(summary.breakdown.length, 5);
  assert.equal(summary.highSavingsEligible, true);

  const lineSummary = summary.lines[0];
  assert.equal(lineSummary.hasApplicableOptimizations, true);
  assert.equal(lineSummary.steps.length, 4);
  for (let i = 1; i < lineSummary.steps.length; i += 1) {
    assert.equal(
      Number(lineSummary.steps[i].costBefore.toFixed(8)),
      Number(lineSummary.steps[i - 1].costAfter.toFixed(8))
    );
  }
  const sumOfSteps = lineSummary.steps.reduce(
    (sum, s) => sum + s.monthlySavings,
    0
  );
  assert.equal(
    Number(sumOfSteps.toFixed(8)),
    Number(lineSummary.monthlySavings.toFixed(8))
  );
});

test("savings calculator supports workloads with no applicable optimizations", () => {
  const noOptLine = makeLine({
    provider: "open_weight",
    model: "mistral-5-nano",
    monthlyRequests: 5_000,
    avgInputTokens: 200,
    avgOutputTokens: 50,
    qualityRequirement: "fast_economical",
    repeatedPrefixPct: 0,
    batchEligiblePct: 0,
  });

  const summary = calculateWorkloadOptimizations([noOptLine]);
  assert.equal(summary.totalMonthlySavings, 0);
  assert.equal(summary.optimizedMonthlyCost, summary.currentMonthlyCost);
  assert.equal(summary.lines[0].hasApplicableOptimizations, false);
  assert.equal(summary.highSavingsEligible, false);
});
