import assert from "node:assert/strict";
import test from "node:test";
import { ZodError } from "zod";
import { calculateWorkloadCosts } from "../../src/features/cost-engine/costService.ts";
import type { ProviderCatalog } from "../../src/features/model-catalog/data/modelCatalog.ts";
import {
  buildCostOptimizationReport,
  costOptimizationReportSchema,
} from "../../src/features/reports/index.ts";
import type { WorkloadLineItem } from "../../src/features/workload/types.ts";
import { calculateWorkloadOptimizations } from "../../src/optimization/engine/savings-calculator.ts";

function makeLine(overrides: Partial<WorkloadLineItem> = {}): WorkloadLineItem {
  return {
    id: "line-1",
    name: "Support Copilot",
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

test("buildCostOptimizationReport reuses Day 3 and Day 4 outputs without recalculating", () => {
  const lines = [makeLine()];
  const costResult = calculateWorkloadCosts(lines);
  const optimization = calculateWorkloadOptimizations(lines);

  const report = buildCostOptimizationReport({
    reportId: "rpt_test_123",
    createdAt: "2026-12-20T17:00:00.000Z",
    lines,
    costResult,
    optimization,
  });

  const parsed = costOptimizationReportSchema.safeParse(report);
  assert.equal(parsed.success, true);

  assert.equal(
    report.baseline.currentMonthlyCost,
    costResult.totals.totalMonthlyCost
  );
  assert.equal(
    report.finalResult.optimizedMonthlyCost,
    optimization.optimizedMonthlyCost
  );
  assert.equal(
    report.savings.combined.monthlySavings,
    optimization.totalMonthlySavings
  );
  assert.equal(report.workload[0].repeatedPrefixPct, 75);
  assert.equal(report.workload[0].batchEligiblePct, 20);
  assert.ok(report.pricingReferences.length >= 1);
  assert.ok(report.pricingReferences[0].sourceUrl.startsWith("https://"));
});

test("costOptimizationReportSchema rejects private lead fields", () => {
  const lines = [makeLine()];
  const costResult = calculateWorkloadCosts(lines);
  const optimization = calculateWorkloadOptimizations(lines);

  const report = buildCostOptimizationReport({
    reportId: "rpt_test_privacy",
    createdAt: "2026-12-20T17:00:00.000Z",
    lines,
    costResult,
    optimization,
  });

  const parsed = costOptimizationReportSchema.safeParse({
    ...report,
    leadEmail: "founder@example.com",
  });
  assert.equal(parsed.success, false);
});

test("rejects missing workload data (empty lines)", () => {
  const emptyLines: WorkloadLineItem[] = [];
  const costResult = calculateWorkloadCosts(emptyLines);
  const optimization = calculateWorkloadOptimizations(emptyLines);

  assert.throws(
    () =>
      buildCostOptimizationReport({
        reportId: "rpt_empty",
        createdAt: "2026-12-20T17:00:00.000Z",
        lines: emptyLines,
        costResult,
        optimization,
      }),
    ZodError
  );
});

test("produces a valid report for invalid model identifiers", () => {
  const lines = [makeLine({ model: "nonexistent-model-id" })];
  const costResult = calculateWorkloadCosts(lines);
  const optimization = calculateWorkloadOptimizations(lines);

  const report = buildCostOptimizationReport({
    reportId: "rpt_invalid_model",
    createdAt: "2026-12-20T17:00:00.000Z",
    lines,
    costResult,
    optimization,
  });

  const parsed = costOptimizationReportSchema.safeParse(report);
  assert.equal(parsed.success, true);
  assert.equal(report.baseline.currentMonthlyCost, 0);
  assert.equal(report.optimization.recommendedModels[0].recommendedModel, null);
  assert.equal(report.pricingReferences.length, 0);
});

test("rejects missing optimization results", () => {
  const lines = [makeLine()];
  const costResult = calculateWorkloadCosts(lines);
  const optimization = calculateWorkloadOptimizations(lines);

  assert.throws(
    () =>
      buildCostOptimizationReport({
        reportId: "rpt_missing_opt",
        createdAt: "2026-12-20T17:00:00.000Z",
        lines,
        costResult,
        optimization: {
          ...optimization,
          lines: [],
        },
      }),
    ZodError
  );
});

test("validates zero-savings workloads cleanly", () => {
  const lines = [
    makeLine({
      provider: "open_weight",
      model: "mistral-5-nano",
      monthlyRequests: 5_000,
      avgInputTokens: 200,
      avgOutputTokens: 50,
      qualityRequirement: "fast_economical",
      repeatedPrefixPct: 0,
      batchEligiblePct: 0,
    }),
  ];
  const costResult = calculateWorkloadCosts(lines);
  const optimization = calculateWorkloadOptimizations(lines);

  const report = buildCostOptimizationReport({
    reportId: "rpt_zero_savings",
    createdAt: "2026-12-20T17:00:00.000Z",
    lines,
    costResult,
    optimization,
  });

  const parsed = costOptimizationReportSchema.safeParse(report);
  assert.equal(parsed.success, true);
  assert.equal(report.savings.combined.monthlySavings, 0);
  assert.equal(
    report.finalResult.optimizedMonthlyCost,
    report.baseline.currentMonthlyCost
  );
  assert.equal(report.finalResult.highSavingsEligible, false);
});

test("validates multiple workload lines across providers", () => {
  const lines = [
    makeLine({ id: "line-1", name: "Chat", provider: "openai", model: "gpt-6.2-sol" }),
    makeLine({
      id: "line-2",
      name: "Nightly Summarizer",
      provider: "anthropic",
      model: "claude-sonnet-5-5",
      taskType: "summarization",
      batchEligiblePct: 100,
    }),
  ];
  const costResult = calculateWorkloadCosts(lines);
  const optimization = calculateWorkloadOptimizations(lines);

  const report = buildCostOptimizationReport({
    reportId: "rpt_multi",
    createdAt: "2026-12-20T17:00:00.000Z",
    lines,
    costResult,
    optimization,
  });

  const parsed = costOptimizationReportSchema.safeParse(report);
  assert.equal(parsed.success, true);
  assert.equal(report.workload.length, 2);
  assert.equal(report.usage.byLine.length, 2);
  assert.equal(report.baseline.byLine.length, 2);
  assert.equal(report.optimization.recommendedModels.length, 2);
  assert.equal(report.optimization.strategies.length, 2);
});

test("handles unsupported pricing information (NaN or null cache/batch rates) cleanly", () => {
  const customCatalog: ProviderCatalog[] = [
    {
      id: "openai",
      name: "OpenAI",
      sourceUrl: "https://example.com/pricing",
      models: [
        {
          id: "unpriced-model",
          displayName: "Unpriced Model",
          apiModelId: "unpriced-model",
          input: Number.NaN,
          output: 10,
          cachedInput: null,
          cacheWrite5m: null,
          cacheWrite1h: null,
          batchInput: null,
          batchOutput: null,
          status: "active",
          notes: "",
          catalogRole: "representative",
          catalogRoleBasis: "",
          catalogRoleSourceUrl: "",
        },
      ],
    },
  ];

  const lines = [makeLine({ provider: "openai", model: "unpriced-model" })];
  const costResult = calculateWorkloadCosts(lines, customCatalog);
  const optimization = calculateWorkloadOptimizations(lines, customCatalog);

  const report = buildCostOptimizationReport({
    reportId: "rpt_unsupported_pricing",
    createdAt: "2026-12-20T17:00:00.000Z",
    lines,
    costResult,
    optimization,
    catalog: customCatalog,
  });

  const parsed = costOptimizationReportSchema.safeParse(report);
  assert.equal(parsed.success, true);
  assert.equal(report.baseline.currentMonthlyCost, 0);
  assert.equal(report.pricingReferences.length, 0);
});
