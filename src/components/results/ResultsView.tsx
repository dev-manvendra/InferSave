"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  Calculator,
  ChevronDown,
  Download,
  FileSpreadsheet,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { calculateWorkloadCosts } from "@/features/cost-engine/costService";
import type { PricedWorkloadLineResult } from "@/features/cost-engine/types";
import {
  buildCostOptimizationReport,
  downloadOptimizationCsv,
  downloadReportPdf,
  downloadWorkloadCsv,
} from "@/features/reports";
import {
  clearSubmittedWorkload,
  EXAMPLE_WORKLOAD_LINES,
  loadSubmittedWorkload,
  type SubmittedWorkloadRecord,
} from "@/features/workload/utils/submittedWorkloadStorage";
import { calculateWorkloadOptimizations } from "@/optimization";
import { CostBreakdownCharts } from "./CostBreakdownCharts";
import { CostSummaryCards } from "./CostSummaryCards";
import { ModelCostTable } from "./ModelCostTable";
import { OptimizationBreakdownSection } from "./OptimizationBreakdownSection";
import { OptimizationCharts } from "./OptimizationCharts";
import { OptimizationHeroCards } from "./OptimizationHeroCards";
import { OptimizationRecommendationsSection } from "./OptimizationRecommendationsSection";
import { WorkloadCostTable } from "./WorkloadCostTable";

const emptySubscribe = () => () => {};

let cachedSubmittedRaw: string | null = null;
let cachedSubmittedParsed: SubmittedWorkloadRecord | null = null;

function getSubmittedSnapshot(): SubmittedWorkloadRecord | null {
  try {
    const raw = window.localStorage.getItem("infersafe:submitted-workload:v1");
    if (raw === null) {
      cachedSubmittedRaw = null;
      cachedSubmittedParsed = null;
      return null;
    }
    if (raw !== cachedSubmittedRaw) {
      cachedSubmittedRaw = raw;
      cachedSubmittedParsed = loadSubmittedWorkload();
    }
    return cachedSubmittedParsed;
  } catch {
    return null;
  }
}

export function ResultsView() {
  const isHydrated = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  const submitted = useSyncExternalStore(
    emptySubscribe,
    getSubmittedSnapshot,
    () => null
  );

  const [showExample, setShowExample] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  if (!isHydrated) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-64 animate-pulse rounded bg-neutral-200" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-28 animate-pulse rounded-lg bg-neutral-100"
            />
          ))}
        </div>
      </div>
    );
  }

  const hasSubmitted = Boolean(submitted && submitted.lines.length > 0);
  const isExampleReport = !hasSubmitted && showExample;

  if (!hasSubmitted && !isExampleReport) {
    return (
      <Card padding="lg" className="mx-auto max-w-2xl text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-neutral-100 text-neutral-700">
          <FileSpreadsheet className="h-6 w-6" />
        </div>
        <h1 className="mt-4 text-2xl font-bold tracking-tight text-neutral-950">
          No workload submitted yet
        </h1>
        <p className="mx-auto mt-2 max-w-md text-sm text-neutral-600">
          Submit your LLM workload on the analyzer page to see exact monthly
          spend, token consumption, and model cost breakdowns from the
          deterministic cost engine.
        </p>
        <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
          <Link href="/analyze">
            <Button size="lg" className="w-full sm:w-auto">
              <Calculator className="h-4 w-4" />
              Analyze your LLM costs
            </Button>
          </Link>
          <Button
            type="button"
            variant="outline"
            size="lg"
            onClick={() => setShowExample(true)}
            className="w-full sm:w-auto"
          >
            View example report
          </Button>
        </div>
      </Card>
    );
  }

  const activeLines = hasSubmitted
    ? submitted!.lines
    : EXAMPLE_WORKLOAD_LINES;
  const calculation = calculateWorkloadCosts(activeLines);
  const optimization = calculateWorkloadOptimizations(activeLines);
  const pricedLines = calculation.lines.filter(
    (line): line is PricedWorkloadLineResult => line.status === "calculated"
  );

  const buildCurrentReport = () =>
    buildCostOptimizationReport({
      reportId: hasSubmitted
        ? `rpt_${submitted!.submittedAt.slice(0, 10).replace(/-/g, "")}`
        : "rpt_example",
      createdAt: hasSubmitted
        ? submitted!.submittedAt
        : "2026-12-20T00:00:00.000Z",
      lines: activeLines,
      costResult: calculation,
      optimization,
    });

  const handleDownloadPdf = () => {
    setIsExportingPdf(true);
    try {
      downloadReportPdf(buildCurrentReport());
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleDownloadWorkloadCsv = () => {
    downloadWorkloadCsv(buildCurrentReport());
  };

  const handleDownloadOptimizationCsv = () => {
    downloadOptimizationCsv(buildCurrentReport());
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge
              variant={isExampleReport ? "warning" : "success"}
              size="sm"
            >
              {isExampleReport
                ? "Example Report (Illustrative Sample)"
                : "Calculated from Submitted Workload"}
            </Badge>
            <Badge variant="outline" size="sm">
              Catalog verified {calculation.catalogVerifiedAt}
            </Badge>
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-neutral-950">
            LLM Cost Breakdown
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="primary"
            size="sm"
            isLoading={isExportingPdf}
            onClick={handleDownloadPdf}
          >
            <Download className="h-3.5 w-3.5" />
            Download PDF
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleDownloadWorkloadCsv}
          >
            <Download className="h-3.5 w-3.5" />
            Workload CSV
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleDownloadOptimizationCsv}
          >
            <Download className="h-3.5 w-3.5" />
            Optimizations CSV
          </Button>
          <Link href="/analyze">
            <Button variant="outline" size="sm">
              <ArrowLeft className="h-3.5 w-3.5" />
              Edit workload
            </Button>
          </Link>
          {hasSubmitted ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                clearSubmittedWorkload();
                window.location.reload();
              }}
            >
              Clear report
            </Button>
          ) : (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setShowExample(false)}
            >
              Close example
            </Button>
          )}
        </div>
      </div>

      {isExampleReport && (
        <div className="flex flex-col justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50/70 px-4 py-3 text-sm text-amber-950 sm:flex-row sm:items-center">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <p className="text-xs leading-relaxed sm:text-sm">
              You are viewing an <strong>illustrative example workload</strong>{" "}
              priced with our catalog. Submit your own workload to generate
              shareable reports and personalized savings.
            </p>
          </div>
          <Link href="/analyze" className="shrink-0">
            <Button size="sm">Analyze your workload</Button>
          </Link>
        </div>
      )}

      {calculation.hasUnpricedLines && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900 sm:text-sm"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <p>
            {calculation.unpricedLineCount}{" "}
            {calculation.unpricedLineCount === 1 ? "line" : "lines"} could not
            be priced from the catalog and{" "}
            {calculation.unpricedLineCount === 1 ? "is" : "are"} excluded from
            totals below. Select a supported catalog model in the analyzer to
            include {calculation.unpricedLineCount === 1 ? "it" : "them"}.
          </p>
        </div>
      )}

      <OptimizationHeroCards optimization={optimization} />

      <OptimizationCharts optimization={optimization} />

      <OptimizationBreakdownSection optimization={optimization} />

      <OptimizationRecommendationsSection lines={optimization.lines} />

      <div className="rounded-lg border border-neutral-200 bg-white">
        <button
          type="button"
          onClick={() => setShowDetails((prev) => !prev)}
          aria-expanded={showDetails}
          className="flex w-full cursor-pointer items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-neutral-50"
        >
          <div>
            <h2 className="text-base font-semibold text-neutral-950">
              Detailed Cost &amp; Token Calculations
            </h2>
            <p className="mt-0.5 text-xs text-neutral-500">
              Expand to inspect raw request volume, input/output token
              consumption, cost per request, and per-provider rate tables.
            </p>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1.5 text-xs font-medium text-neutral-700">
            {showDetails ? "Hide details" : "Show details"}
            <ChevronDown
              className={`h-4 w-4 transition-transform duration-200 ${
                showDetails ? "rotate-180" : ""
              }`}
            />
          </span>
        </button>

        {showDetails && (
          <div className="space-y-6 border-t border-neutral-200 p-5">
            <CostSummaryCards totals={calculation.totals} />
            <CostBreakdownCharts pricedLines={pricedLines} />
            <WorkloadCostTable lines={calculation.lines} />
            <ModelCostTable pricedLines={pricedLines} />
          </div>
        )}
      </div>
    </div>
  );
}
