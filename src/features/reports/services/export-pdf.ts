import { jsPDF } from "jspdf";
import {
  formatCompactNumber,
  formatCostPerRequest,
  formatUsd,
} from "../../cost-engine/currency.ts";
import { costOptimizationReportSchema } from "../schemas/report-schema.ts";
import type { CostOptimizationReport } from "../types/report.ts";

const PAGE_WIDTH = 210; // A4 mm
const PAGE_HEIGHT = 297;
const MARGIN_X = 14;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN_X * 2;
const TOP_Y = 22;
const BOTTOM_Y = PAGE_HEIGHT - 16;

const COLORS = {
  brand: [5, 150, 105] as const, // emerald-600
  brandSoft: [236, 253, 245] as const, // emerald-50
  ink: [10, 10, 10] as const,
  muted: [82, 82, 82] as const,
  subtle: [115, 115, 115] as const,
  border: [229, 229, 229] as const,
  surface: [249, 250, 251] as const,
  white: [255, 255, 255] as const,
};

class PdfLayoutCursor {
  readonly doc: jsPDF;
  y = TOP_Y;

  constructor(doc: jsPDF) {
    this.doc = doc;
  }

  ensureSpace(heightMm: number): void {
    if (this.y + heightMm > BOTTOM_Y) {
      this.doc.addPage();
      this.y = TOP_Y;
    }
  }

  sectionHeading(numberPrefix: string, title: string, subtitle?: string): void {
    this.ensureSpace(subtitle ? 16 : 12);
    this.doc.setFont("helvetica", "bold");
    this.doc.setFontSize(12);
    this.doc.setTextColor(...COLORS.ink);
    this.doc.text(`${numberPrefix} ${title}`, MARGIN_X, this.y);
    this.y += 4.5;

    if (subtitle) {
      this.doc.setFont("helvetica", "normal");
      this.doc.setFontSize(8.5);
      this.doc.setTextColor(...COLORS.muted);
      const lines = this.doc.splitTextToSize(subtitle, CONTENT_WIDTH) as string[];
      this.doc.text(lines, MARGIN_X, this.y);
      this.y += lines.length * 3.8;
    }

    this.doc.setDrawColor(...COLORS.border);
    this.doc.setLineWidth(0.3);
    this.doc.line(MARGIN_X, this.y, MARGIN_X + CONTENT_WIDTH, this.y);
    this.y += 4.5;
  }

  paragraph(
    text: string,
    fontSize = 8.5,
    color: readonly [number, number, number] = COLORS.muted
  ): void {
    this.doc.setFont("helvetica", "normal");
    this.doc.setFontSize(fontSize);
    this.doc.setTextColor(color[0], color[1], color[2]);
    const lines = this.doc.splitTextToSize(text, CONTENT_WIDTH) as string[];
    const lineHeight = fontSize * 0.44;
    this.ensureSpace(lines.length * lineHeight + 2);
    this.doc.text(lines, MARGIN_X, this.y);
    this.y += lines.length * lineHeight + 2;
  }

  drawTable(
    headers: string[],
    rows: string[][],
    colWidths: number[],
    alignments?: Array<"left" | "right">
  ): void {
    const rowPadding = 2.2;
    const lineHeight = 3.6;

    const renderHeader = () => {
      this.ensureSpace(10);
      this.doc.setFillColor(...COLORS.surface);
      this.doc.rect(MARGIN_X, this.y - 3.2, CONTENT_WIDTH, 6.2, "F");
      this.doc.setDrawColor(...COLORS.border);
      this.doc.line(MARGIN_X, this.y + 3, MARGIN_X + CONTENT_WIDTH, this.y + 3);

      this.doc.setFont("helvetica", "bold");
      this.doc.setFontSize(7.5);
      this.doc.setTextColor(...COLORS.muted);

      let x = MARGIN_X + 1.5;
      headers.forEach((header, idx) => {
        const align = alignments?.[idx] ?? "left";
        const textX =
          align === "right" ? x + colWidths[idx] - 3 : x;
        this.doc.text(header, textX, this.y + 0.5, { align });
        x += colWidths[idx];
      });
      this.y += 6.2;
    };

    renderHeader();

    rows.forEach((row, rowIdx) => {
      this.doc.setFont("helvetica", "normal");
      this.doc.setFontSize(8);
      const wrappedCells = row.map(
        (cell, idx) =>
          this.doc.splitTextToSize(cell, Math.max(8, colWidths[idx] - 3)) as string[]
      );
      const maxLines = Math.max(1, ...wrappedCells.map((c) => c.length));
      const rowHeight = maxLines * lineHeight + rowPadding * 2;

      if (this.y + rowHeight > BOTTOM_Y) {
        this.doc.addPage();
        this.y = TOP_Y;
        renderHeader();
      }

      if (rowIdx % 2 === 1) {
        this.doc.setFillColor(252, 252, 253);
        this.doc.rect(MARGIN_X, this.y - 3, CONTENT_WIDTH, rowHeight, "F");
      }

      this.doc.setTextColor(...COLORS.ink);
      let x = MARGIN_X + 1.5;
      wrappedCells.forEach((lines, idx) => {
        const align = alignments?.[idx] ?? "left";
        const textX =
          align === "right" ? x + colWidths[idx] - 3 : x;
        lines.forEach((lineText, lineIdx) => {
          this.doc.text(lineText, textX, this.y + lineIdx * lineHeight, {
            align,
          });
        });
        x += colWidths[idx];
      });

      this.doc.setDrawColor(240, 240, 240);
      this.doc.line(
        MARGIN_X,
        this.y + rowHeight - 3,
        MARGIN_X + CONTENT_WIDTH,
        this.y + rowHeight - 3
      );
      this.y += rowHeight;
    });

    this.y += 3;
  }

  drawComparisonBarChart(
    title: string,
    items: Array<{ label: string; current: number; optimized: number }>
  ): void {
    const chartHeight = 14 + items.length * 14;
    this.ensureSpace(chartHeight + 6);

    this.doc.setFont("helvetica", "bold");
    this.doc.setFontSize(8.5);
    this.doc.setTextColor(...COLORS.ink);
    this.doc.text(title, MARGIN_X, this.y);

    // Legend
    this.doc.setFillColor(115, 115, 115);
    this.doc.rect(MARGIN_X + 115, this.y - 2.5, 3, 2.5, "F");
    this.doc.setFont("helvetica", "normal");
    this.doc.setFontSize(7.5);
    this.doc.text("Current", MARGIN_X + 120, this.y);

    this.doc.setFillColor(...COLORS.brand);
    this.doc.rect(MARGIN_X + 140, this.y - 2.5, 3, 2.5, "F");
    this.doc.text("Optimized", MARGIN_X + 145, this.y);

    this.y += 6;

    const maxVal = Math.max(
      1,
      ...items.flatMap((i) => [i.current, i.optimized])
    );
    const labelWidth = 48;
    const valueWidth = 28;
    const barMaxWidth = CONTENT_WIDTH - labelWidth - valueWidth;

    items.forEach((item) => {
      this.doc.setFont("helvetica", "normal");
      this.doc.setFontSize(7.8);
      this.doc.setTextColor(...COLORS.ink);
      const label =
        item.label.length > 26 ? `${item.label.slice(0, 26)}…` : item.label;
      this.doc.text(label, MARGIN_X, this.y + 3);

      const currentW = Math.max(1, (item.current / maxVal) * barMaxWidth);
      const optimizedW = Math.max(1, (item.optimized / maxVal) * barMaxWidth);

      this.doc.setFillColor(163, 163, 163);
      this.doc.rect(MARGIN_X + labelWidth, this.y - 0.5, currentW, 3.2, "F");
      this.doc.setFontSize(7);
      this.doc.setTextColor(...COLORS.muted);
      this.doc.text(
        formatUsd(item.current),
        MARGIN_X + labelWidth + currentW + 2,
        this.y + 2
      );

      this.doc.setFillColor(...COLORS.brand);
      this.doc.rect(MARGIN_X + labelWidth, this.y + 3.5, optimizedW, 3.2, "F");
      this.doc.setTextColor(...COLORS.brand);
      this.doc.text(
        formatUsd(item.optimized),
        MARGIN_X + labelWidth + optimizedW + 2,
        this.y + 6
      );

      this.y += 12;
    });

    this.y += 2;
  }

  drawSavingsContributionChart(
    items: Array<{ label: string; monthlySavings: number; sharePct: number }>
  ): void {
    const active = items.filter((i) => i.monthlySavings > 0.01);
    if (active.length === 0) return;

    const chartHeight = 10 + active.length * 9;
    this.ensureSpace(chartHeight + 4);

    const maxVal = Math.max(1, ...active.map((i) => i.monthlySavings));
    const labelWidth = 56;
    const valueWidth = 34;
    const barMaxWidth = CONTENT_WIDTH - labelWidth - valueWidth;

    active.forEach((item) => {
      this.doc.setFont("helvetica", "normal");
      this.doc.setFontSize(7.8);
      this.doc.setTextColor(...COLORS.ink);
      const label = item.label.replace(" (20% assumed)", "");
      this.doc.text(
        label.length > 30 ? `${label.slice(0, 30)}…` : label,
        MARGIN_X,
        this.y + 3
      );

      const barW = Math.max(1, (item.monthlySavings / maxVal) * barMaxWidth);
      this.doc.setFillColor(...COLORS.brand);
      this.doc.rect(MARGIN_X + labelWidth, this.y, barW, 4.2, "F");

      this.doc.setFontSize(7.5);
      this.doc.setTextColor(...COLORS.muted);
      this.doc.text(
        `${formatUsd(item.monthlySavings)} (${item.sharePct.toFixed(1)}%)`,
        MARGIN_X + labelWidth + barW + 2,
        this.y + 3.2
      );

      this.y += 8;
    });

    this.y += 3;
  }
}

function formatCreatedDate(isoDate: string): string {
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toISOString().replace("T", " ").slice(0, 16) + " UTC";
}

function addHeadersAndFooters(doc: jsPDF, report: CostOptimizationReport): void {
  const totalPages = doc.getNumberOfPages();
  for (let page = 1; page <= totalPages; page += 1) {
    doc.setPage(page);

    if (page > 1) {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      doc.setTextColor(...COLORS.muted);
      doc.text("InferSafe — LLM Cost Optimization Report", MARGIN_X, 12);
      doc.setFont("helvetica", "normal");
      doc.text(
        `Report ${report.metadata.reportId}`,
        MARGIN_X + CONTENT_WIDTH,
        12,
        { align: "right" }
      );
      doc.setDrawColor(...COLORS.border);
      doc.line(MARGIN_X, 14.5, MARGIN_X + CONTENT_WIDTH, 14.5);
    }

    doc.setDrawColor(...COLORS.border);
    doc.line(MARGIN_X, PAGE_HEIGHT - 12, MARGIN_X + CONTENT_WIDTH, PAGE_HEIGHT - 12);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(...COLORS.subtle);
    doc.text(
      `Generated ${formatCreatedDate(report.metadata.createdAt)} · Pricing verified ${report.metadata.pricingDataVersion}`,
      MARGIN_X,
      PAGE_HEIGHT - 7.5
    );
    doc.text(
      `Page ${page} of ${totalPages}`,
      MARGIN_X + CONTENT_WIDTH,
      PAGE_HEIGHT - 7.5,
      { align: "right" }
    );
  }
}

export function buildReportPdfDocument(
  rawReport: CostOptimizationReport
): jsPDF {
  const report = costOptimizationReportSchema.parse(rawReport);
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const cursor = new PdfLayoutCursor(doc);

  // 1. Report overview banner
  doc.setFillColor(...COLORS.ink);
  doc.rect(0, 0, PAGE_WIDTH, 32, "F");
  doc.setTextColor(...COLORS.white);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text("InferSafe", MARGIN_X, 13);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(212, 212, 216);
  doc.text("Deterministic LLM Cost Analysis & Optimization Report", MARGIN_X, 20);

  doc.setFontSize(8);
  doc.text(
    `Report ID: ${report.metadata.reportId}`,
    MARGIN_X + CONTENT_WIDTH,
    13,
    { align: "right" }
  );
  doc.text(
    `Created: ${formatCreatedDate(report.metadata.createdAt)}`,
    MARGIN_X + CONTENT_WIDTH,
    18.5,
    { align: "right" }
  );
  doc.text(
    `Pricing Catalog: ${report.metadata.pricingDataVersion}`,
    MARGIN_X + CONTENT_WIDTH,
    24,
    { align: "right" }
  );

  cursor.y = 40;

  // 1. Report Overview
  cursor.sectionHeading(
    "1.",
    "Report Overview",
    `Analyzes ${report.workload.length} ${
      report.workload.length === 1 ? "workload line" : "workload lines"
    } totaling ${report.usage.totalMonthlyRequests.toLocaleString("en-US")} monthly requests and ${formatCompactNumber(report.usage.totalMonthlyTokens)} tokens.`
  );

  // 2 & 3. Current vs Optimized Cost + Monthly & Annual Savings KPI Cards
  cursor.sectionHeading(
    "2.",
    "Current vs. Optimized Cost & Projected Savings"
  );

  const cardWidth = (CONTENT_WIDTH - 9) / 4;
  const kpis = [
    {
      label: "Current Monthly Cost",
      value: formatUsd(report.baseline.currentMonthlyCost),
      sub: `${formatUsd(report.baseline.currentAnnualCost)} / yr`,
      highlight: false,
    },
    {
      label: "Optimized Monthly Cost",
      value: formatUsd(report.finalResult.optimizedMonthlyCost),
      sub: `${formatUsd(report.finalResult.optimizedAnnualCost)} / yr`,
      highlight: true,
    },
    {
      label: "Monthly Savings",
      value: formatUsd(report.finalResult.monthlySavings),
      sub: `${report.finalResult.savingsPct.toFixed(1)}% reduction`,
      highlight: false,
    },
    {
      label: "Annual Savings",
      value: formatUsd(report.finalResult.annualSavings),
      sub: "12-month projection",
      highlight: true,
    },
  ];

  cursor.ensureSpace(24);
  kpis.forEach((kpi, idx) => {
    const x = MARGIN_X + idx * (cardWidth + 3);
    if (kpi.highlight) {
      doc.setFillColor(...COLORS.brandSoft);
      doc.setDrawColor(...COLORS.brand);
    } else {
      doc.setFillColor(...COLORS.surface);
      doc.setDrawColor(...COLORS.border);
    }
    doc.roundedRect(x, cursor.y, cardWidth, 20, 2, 2, "FD");

    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.2);
    doc.setTextColor(...COLORS.muted);
    doc.text(kpi.label, x + 2.5, cursor.y + 5);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    const kpiColor: readonly [number, number, number] = kpi.highlight
      ? COLORS.brand
      : COLORS.ink;
    doc.setTextColor(kpiColor[0], kpiColor[1], kpiColor[2]);
    doc.text(kpi.value, x + 2.5, cursor.y + 12);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(7);
    doc.setTextColor(...COLORS.muted);
    doc.text(kpi.sub, x + 2.5, cursor.y + 17);
  });
  cursor.y += 26;

  // Vector chart comparing Current vs Optimized Cost
  const baselineById = new Map(
    report.baseline.byLine.map((b) => [b.lineId, b.monthlyCost])
  );
  const chartItems = [
    {
      label: "Total Monthly Spend",
      current: report.baseline.currentMonthlyCost,
      optimized: report.finalResult.optimizedMonthlyCost,
    },
    ...report.workload.map((w) => {
      const base = baselineById.get(w.lineId) ?? 0;
      const modelRec = report.optimization.recommendedModels.find(
        (m) => m.lineId === w.lineId
      );
      const optApprox =
        modelRec?.recommendedMonthlyCost !== null &&
        modelRec?.recommendedMonthlyCost !== undefined
          ? modelRec.recommendedMonthlyCost
          : base;
      return {
        label: w.name,
        current: base,
        optimized: optApprox,
      };
    }),
  ];
  cursor.drawComparisonBarChart(
    "3. Monthly Spend Comparison (Current vs. Optimized)",
    chartItems
  );

  // 4. Workload Summary
  cursor.sectionHeading("4.", "Workload Summary");
  cursor.drawTable(
    ["Workload", "Provider / Model", "Task", "Quality", "Requests/mo", "Cache%", "Batch%"],
    report.workload.map((w) => [
      w.name,
      `${w.providerName} · ${w.modelDisplayName}`,
      w.taskType.replace("_", " "),
      w.qualityRequirement.replace("_", " "),
      formatCompactNumber(w.monthlyRequests),
      `${w.repeatedPrefixPct}%`,
      `${w.batchEligiblePct}%`,
    ]),
    [34, 48, 22, 24, 22, 16, 16],
    ["left", "left", "left", "left", "right", "right", "right"]
  );

  // 5. Model Recommendations
  cursor.sectionHeading("5.", "Model Recommendations");
  cursor.drawTable(
    ["Workload", "Current", "Recommended", "Est. Savings/mo", "Suitability & Trade-offs"],
    report.optimization.recommendedModels.map((rec) => [
      rec.lineName,
      rec.currentModel,
      rec.recommendedModel
        ? `${rec.recommendedProvider ?? ""} · ${rec.recommendedModel}`
        : "Already optimal",
      rec.monthlySavings > 0 ? formatUsd(rec.monthlySavings) : "$0.00",
      rec.tradeOffs.length > 0
        ? `${rec.suitabilityExplanation} Trade-off: ${rec.tradeOffs[0]}`
        : rec.suitabilityExplanation,
    ]),
    [28, 26, 36, 24, 68],
    ["left", "left", "left", "right", "left"]
  );

  // 6. Optimization Strategies
  cursor.sectionHeading("6.", "Optimization Strategies");
  report.optimization.strategies.forEach((strat) => {
    cursor.paragraph(
      `${strat.lineName}: Caching ${
        strat.caching.eligible
          ? `(-${formatUsd(strat.caching.monthlySavings)}/mo)`
          : "(not eligible)"
      } · Batch ${
        strat.batch.eligible
          ? `(-${formatUsd(strat.batch.monthlySavings)}/mo at ${strat.batch.batchProcessedPct}%)`
          : "(not eligible)"
      } · Routing ${
        strat.routing.eligible
          ? `(-${formatUsd(strat.routing.monthlySavings)}/mo)`
          : "(not eligible)"
      } · Committed Capacity ${
        strat.committedCapacity.eligible
          ? `(~-${formatUsd(strat.committedCapacity.monthlySavings)}/mo, ${strat.committedCapacity.discountPct}% assumed, non-guaranteed)`
          : "(below threshold)"
      }`,
      8.2,
      COLORS.ink
    );
  });
  cursor.y += 2;

  // 7. Savings Contribution
  cursor.sectionHeading(
    "7.",
    "Savings Contribution by Strategy",
    "Sequential recalculation in documented order prevents double-counting across compatible strategies."
  );
  cursor.drawSavingsContributionChart(
    report.savings.individual.map((s) => ({
      label: s.label,
      monthlySavings: s.monthlySavings,
      sharePct: s.shareOfSavingsPct,
    }))
  );
  cursor.drawTable(
    ["Step", "Optimization Strategy", "Monthly Savings", "Annual Savings", "Share"],
    report.savings.individual.map((s) => [
      String(s.step),
      s.label,
      formatUsd(s.monthlySavings),
      formatUsd(s.annualSavings),
      `${s.shareOfSavingsPct.toFixed(1)}%`,
    ]),
    [14, 78, 34, 34, 22],
    ["left", "left", "right", "right", "right"]
  );

  // 8. Detailed Cost Breakdown
  cursor.sectionHeading("8.", "Detailed Cost & Token Breakdown");
  cursor.drawTable(
    ["Workload", "Avg In/Out", "Monthly Tokens", "Cost / Req", "Monthly Cost", "Annual Cost"],
    report.workload.map((w, idx) => {
      const u = report.usage.byLine[idx];
      const b = report.baseline.byLine[idx];
      return [
        w.name,
        `${u?.avgInputTokens ?? 0} / ${u?.avgOutputTokens ?? 0}`,
        formatCompactNumber(u?.totalMonthlyTokens ?? 0),
        formatCostPerRequest(b?.costPerRequest ?? 0),
        formatUsd(b?.monthlyCost ?? 0),
        formatUsd(b?.annualCost ?? 0),
      ];
    }),
    [40, 28, 30, 24, 30, 30],
    ["left", "right", "right", "right", "right", "right"]
  );

  // 9. Pricing Sources & Assumptions
  cursor.sectionHeading("9.", "Pricing Sources & Assumptions");
  if (report.pricingReferences.length > 0) {
    cursor.drawTable(
      ["Provider & Model", "Input $/1M", "Output $/1M", "Cached $/1M", "Batch In/Out", "Source"],
      report.pricingReferences.map((ref) => [
        `${ref.providerName} · ${ref.displayName}`,
        formatUsd(ref.inputPricePer1M),
        formatUsd(ref.outputPricePer1M),
        ref.cachedInputPricePer1M !== null
          ? formatUsd(ref.cachedInputPricePer1M)
          : "—",
        ref.batchInputPricePer1M !== null && ref.batchOutputPricePer1M !== null
          ? `${formatUsd(ref.batchInputPricePer1M)} / ${formatUsd(ref.batchOutputPricePer1M)}`
          : "—",
        ref.sourceUrl,
      ]),
      [42, 20, 20, 20, 28, 52],
      ["left", "right", "right", "right", "right", "left"]
    );
  }

  report.assumptions.optimizationOrder.forEach((line) => {
    cursor.paragraph(line, 7.8, COLORS.muted);
  });
  cursor.paragraph(
    `Committed Capacity Caveat: ${report.assumptions.committedCapacityCaveat}`,
    7.8,
    COLORS.muted
  );

  addHeadersAndFooters(doc, report);
  return doc;
}

export function generateReportPdfBytes(
  report: CostOptimizationReport
): ArrayBuffer {
  const doc = buildReportPdfDocument(report);
  return doc.output("arraybuffer");
}

export function downloadReportPdf(
  report: CostOptimizationReport,
  filename?: string
): void {
  const doc = buildReportPdfDocument(report);
  const safeName =
    filename ?? `infersafe-report-${report.metadata.reportId}.pdf`;
  doc.save(safeName);
}
