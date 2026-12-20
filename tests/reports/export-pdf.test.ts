import assert from "node:assert/strict";
import test from "node:test";
import { calculateWorkloadCosts } from "../../src/features/cost-engine/costService.ts";
import {
  buildCostOptimizationReport,
  buildReportPdfDocument,
  generateReportPdfBytes,
} from "../../src/features/reports/index.ts";
import type { WorkloadLineItem } from "../../src/features/workload/types.ts";
import { calculateWorkloadOptimizations } from "../../src/optimization/engine/savings-calculator.ts";

function makeLine(index: number): WorkloadLineItem {
  return {
    id: `line-${index}`,
    name: `Workload Service ${index}`,
    provider: index % 2 === 0 ? "openai" : "anthropic",
    model: index % 2 === 0 ? "gpt-6.3-astra" : "claude-sonnet-5-5",
    monthlyRequests: 150_000,
    avgInputTokens: 1_800,
    avgOutputTokens: 350,
    taskType: "chat",
    qualityRequirement: "balanced",
    repeatedPrefixPct: 70,
    batchEligiblePct: 25,
    inferredFields: [],
    missingFields: [],
    confidence: "high",
    clarifications: [],
  };
}

test("generateReportPdfBytes generates valid PDF bytes from a CostOptimizationReport", () => {
  const lines = [makeLine(1), makeLine(2)];
  const costResult = calculateWorkloadCosts(lines);
  const optimization = calculateWorkloadOptimizations(lines);

  const report = buildCostOptimizationReport({
    reportId: "rpt_pdf_01",
    createdAt: "2026-12-20T18:00:00.000Z",
    lines,
    costResult,
    optimization,
  });

  const bytes = generateReportPdfBytes(report);
  assert.ok(bytes.byteLength > 1000);
  const header = new TextDecoder().decode(bytes.slice(0, 5));
  assert.equal(header, "%PDF-");
});

test("buildReportPdfDocument automatically paginates long multi-workload reports", () => {
  const lines = Array.from({ length: 12 }, (_, idx) => makeLine(idx + 1));
  const costResult = calculateWorkloadCosts(lines);
  const optimization = calculateWorkloadOptimizations(lines);

  const report = buildCostOptimizationReport({
    reportId: "rpt_pdf_long",
    createdAt: "2026-12-20T18:00:00.000Z",
    lines,
    costResult,
    optimization,
  });

  const doc = buildReportPdfDocument(report);
  assert.ok(doc.getNumberOfPages() >= 2);
});
