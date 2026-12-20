import assert from "node:assert/strict";
import test from "node:test";
import { calculateWorkloadCosts } from "../../src/features/cost-engine/costService.ts";
import {
  buildCostOptimizationReport,
  generateOptimizationCsv,
  generateWorkloadCsv,
} from "../../src/features/reports/index.ts";
import type { WorkloadLineItem } from "../../src/features/workload/types.ts";
import { calculateWorkloadOptimizations } from "../../src/optimization/engine/savings-calculator.ts";

function makeLine(overrides: Partial<WorkloadLineItem> = {}): WorkloadLineItem {
  return {
    id: "line-1",
    name: "Support, Copilot",
    provider: "openai",
    model: "gpt-6.3-astra",
    monthlyRequests: 200_000,
    avgInputTokens: 1_800,
    avgOutputTokens: 400,
    taskType: "chat",
    qualityRequirement: "balanced",
    repeatedPrefixPct: 75,
    batchEligiblePct: 20,
    inferredFields: [],
    missingFields: [],
    confidence: "high",
    clarifications: [],
    ...overrides,
  };
}

test("generateWorkloadCsv includes required columns, escapes commas, and adds TOTAL row", () => {
  const lines = [makeLine()];
  const costResult = calculateWorkloadCosts(lines);
  const optimization = calculateWorkloadOptimizations(lines);
  const report = buildCostOptimizationReport({
    reportId: "rpt_csv_01",
    createdAt: "2026-12-20T18:10:00.000Z",
    lines,
    costResult,
    optimization,
  });

  const csv = generateWorkloadCsv(report);
  const rows = csv.split("\r\n");

  assert.equal(rows.length, 3); // header + 1 workload + TOTAL
  assert.ok(rows[0].includes("Provider,Model,Task Type"));
  assert.ok(rows[0].includes("Monthly Requests"));
  assert.ok(rows[0].includes("Input Tokens,Output Tokens,Current Cost"));
  assert.ok(rows[0].includes("Recommended Model,Optimized Cost,Monthly Savings"));
  assert.ok(rows[1].includes('"Support, Copilot"'));
  assert.ok(rows[2].includes("TOTAL (All Strategies Combined)"));
});

test("generateOptimizationCsv outputs strategy breakdown and per-workload strategies", () => {
  const lines = [makeLine()];
  const costResult = calculateWorkloadCosts(lines);
  const optimization = calculateWorkloadOptimizations(lines);
  const report = buildCostOptimizationReport({
    reportId: "rpt_csv_02",
    createdAt: "2026-12-20T18:10:00.000Z",
    lines,
    costResult,
    optimization,
  });

  const csv = generateOptimizationCsv(report);
  const rows = csv.split("\r\n");

  assert.equal(rows.length, 1 + 5 + 4); // header + 5 breakdown + 4 line strategies
  assert.ok(csv.includes("Combined Strategy Breakdown"));
  assert.ok(csv.includes("Workload Strategy"));
  assert.ok(csv.includes("Prompt Caching"));
  assert.ok(csv.includes("Committed Capacity"));
});
