import { costOptimizationReportSchema } from "../schemas/report-schema.ts";
import type { CostOptimizationReport } from "../types/report.ts";

function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "number") {
    return Number.isFinite(value) ? String(value) : "";
  }
  if (typeof value === "boolean") {
    return value ? "true" : "false";
  }

  let text = String(value);
  // Guard against spreadsheet formula injection on string cells
  if (/^[=+\-@\t\r]/.test(text)) {
    text = `'${text}`;
  }

  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

function toCsvString(headers: string[], rows: Array<Array<string | number | boolean | null | undefined>>): string {
  const lines = [
    headers.map(escapeCsvCell).join(","),
    ...rows.map((row) => row.map(escapeCsvCell).join(",")),
  ];
  return lines.join("\r\n");
}

function formatMoneyNumber(value: number): string {
  return value.toFixed(2);
}

/**
 * Generates a workload-level CSV containing provider, model, task type,
 * request volume, token usage, current cost, recommended model,
 * optimized cost, and monthly/annual savings.
 */
export function generateWorkloadCsv(rawReport: CostOptimizationReport): string {
  const report = costOptimizationReportSchema.parse(rawReport);

  const headers = [
    "Report ID",
    "Created At",
    "Workload Name",
    "Provider",
    "Model",
    "Task Type",
    "Quality Requirement",
    "Monthly Requests",
    "Avg Input Tokens",
    "Avg Output Tokens",
    "Input Tokens",
    "Output Tokens",
    "Current Cost",
    "Recommended Model",
    "Optimized Cost",
    "Monthly Savings",
    "Annual Savings",
  ];

  const usageById = new Map(report.usage.byLine.map((u) => [u.lineId, u]));
  const baselineById = new Map(report.baseline.byLine.map((b) => [b.lineId, b]));
  const recById = new Map(
    report.optimization.recommendedModels.map((r) => [r.lineId, r])
  );

  const rows = report.workload.map((w) => {
    const usage = usageById.get(w.lineId);
    const base = baselineById.get(w.lineId);
    const rec = recById.get(w.lineId);

    const currentCost = base?.monthlyCost ?? 0;
    const optimizedCost =
      rec?.recommendedMonthlyCost !== null &&
      rec?.recommendedMonthlyCost !== undefined
        ? rec.recommendedMonthlyCost
        : currentCost;
    const monthlySavings = rec?.monthlySavings ?? 0;
    const annualSavings = rec?.annualSavings ?? 0;

    return [
      report.metadata.reportId,
      report.metadata.createdAt,
      w.name,
      w.providerName,
      w.modelDisplayName,
      w.taskType,
      w.qualityRequirement,
      w.monthlyRequests,
      usage?.avgInputTokens ?? 0,
      usage?.avgOutputTokens ?? 0,
      usage?.monthlyInputTokens ?? 0,
      usage?.monthlyOutputTokens ?? 0,
      formatMoneyNumber(currentCost),
      rec?.recommendedModel ?? "Already optimal",
      formatMoneyNumber(optimizedCost),
      formatMoneyNumber(monthlySavings),
      formatMoneyNumber(annualSavings),
    ];
  });

  rows.push([
    report.metadata.reportId,
    report.metadata.createdAt,
    "TOTAL (All Strategies Combined)",
    "",
    "",
    "",
    "",
    report.usage.totalMonthlyRequests,
    "",
    "",
    report.usage.totalMonthlyInputTokens,
    report.usage.totalMonthlyOutputTokens,
    formatMoneyNumber(report.baseline.currentMonthlyCost),
    "",
    formatMoneyNumber(report.finalResult.optimizedMonthlyCost),
    formatMoneyNumber(report.finalResult.monthlySavings),
    formatMoneyNumber(report.finalResult.annualSavings),
  ]);

  return toCsvString(headers, rows);
}

/**
 * Generates an optimization-level CSV detailing strategy contributions
 * and per-workload eligibility across caching, batch, routing, and capacity.
 */
export function generateOptimizationCsv(
  rawReport: CostOptimizationReport
): string {
  const report = costOptimizationReportSchema.parse(rawReport);

  const headers = [
    "Scope",
    "Workload / Strategy",
    "Step",
    "Eligible",
    "Monthly Savings",
    "Annual Savings",
    "Share of Savings (%)",
    "Details",
  ];

  const rows: Array<Array<string | number | boolean>> = [];

  for (const item of report.savings.individual) {
    rows.push([
      "Combined Strategy Breakdown",
      item.label,
      item.step,
      item.monthlySavings > 0,
      formatMoneyNumber(item.monthlySavings),
      formatMoneyNumber(item.annualSavings),
      item.shareOfSavingsPct.toFixed(1),
      "Sequential recalculation in documented order",
    ]);
  }

  for (const strat of report.optimization.strategies) {
    rows.push([
      "Workload Strategy",
      `${strat.lineName} - Prompt Caching`,
      2,
      strat.caching.eligible,
      formatMoneyNumber(strat.caching.monthlySavings),
      formatMoneyNumber(strat.caching.monthlySavings * 12),
      "",
      strat.caching.recommendation,
    ]);
    rows.push([
      "Workload Strategy",
      `${strat.lineName} - Batch Processing`,
      3,
      strat.batch.eligible,
      formatMoneyNumber(strat.batch.monthlySavings),
      formatMoneyNumber(strat.batch.monthlySavings * 12),
      "",
      `${strat.batch.batchProcessedPct}% batch-eligible. ${strat.batch.recommendation}`,
    ]);
    rows.push([
      "Workload Strategy",
      `${strat.lineName} - Tiered Routing`,
      1,
      strat.routing.eligible,
      formatMoneyNumber(strat.routing.monthlySavings),
      formatMoneyNumber(strat.routing.monthlySavings * 12),
      "",
      `${strat.routing.proposedStrategy}. ${strat.routing.recommendation}`,
    ]);
    rows.push([
      "Workload Strategy",
      `${strat.lineName} - Committed Capacity`,
      4,
      strat.committedCapacity.eligible,
      formatMoneyNumber(strat.committedCapacity.monthlySavings),
      formatMoneyNumber(strat.committedCapacity.monthlySavings * 12),
      "",
      `${strat.committedCapacity.discountPct}% assumed (non-guaranteed). ${strat.committedCapacity.caveat}`,
    ]);
  }

  return toCsvString(headers, rows);
}

function triggerCsvDownload(csvContent: string, filename: string): void {
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function downloadWorkloadCsv(
  report: CostOptimizationReport,
  filename?: string
): void {
  const csv = generateWorkloadCsv(report);
  triggerCsvDownload(
    csv,
    filename ?? `infersafe-workload-${report.metadata.reportId}.csv`
  );
}

export function downloadOptimizationCsv(
  report: CostOptimizationReport,
  filename?: string
): void {
  const csv = generateOptimizationCsv(report);
  triggerCsvDownload(
    csv,
    filename ?? `infersafe-optimizations-${report.metadata.reportId}.csv`
  );
}
