import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  FileSpreadsheet,
} from "lucide-react";
import { PublicReportView } from "@/components/reports/PublicReportView";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import type { Metadata } from "next";
import { formatUsd } from "@/features/cost-engine/currency";
import {
  getReportByPublicId,
  PUBLIC_REPORT_ID_PATTERN,
} from "@/features/reports/services/get-report";

interface ReportPageProps {
  params: Promise<{ publicId: string }>;
}

export async function generateMetadata({
  params,
}: ReportPageProps): Promise<Metadata> {
  const { publicId } = await params;
  if (!PUBLIC_REPORT_ID_PATTERN.test(publicId)) {
    notFound();
  }

  const saved = await getReportByPublicId(publicId);
  if (!saved) {
    notFound();
  }

  const monthlySavings = formatUsd(saved.report.finalResult.monthlySavings);
  const currentMonthlyCost = formatUsd(
    saved.report.baseline.currentMonthlyCost
  );
  const optimizedMonthlyCost = formatUsd(
    saved.report.finalResult.optimizedMonthlyCost
  );
  const title = `${monthlySavings} potential monthly savings | Meterline`;
  const description =
    `Your LLM cost optimization report: ${monthlySavings} potential monthly ` +
    `savings, from ${currentMonthlyCost} current monthly cost to ` +
    `${optimizedMonthlyCost} optimized monthly cost. View workload analysis ` +
    `and model recommendations.`;
  const appUrl = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (!appUrl) {
    throw new Error("NEXT_PUBLIC_APP_URL is required for report metadata.");
  }

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      url: new URL(`/report/${publicId}`, appUrl).toString(),
      siteName: "Meterline",
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  };
}

export default function ReportPage({ params }: ReportPageProps) {
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 lg:py-12">
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
            <FileSpreadsheet className="h-5 w-5" />
          </span>
          <div>
            <p className="text-sm font-semibold text-neutral-950">
              Shared InferSafe report
            </p>
            <p className="text-xs text-neutral-500">
              Deterministic cost and optimization analysis
            </p>
          </div>
        </div>

        <Link href="/analyze">
          <Button variant="outline" size="sm">
            <ArrowLeft className="h-3.5 w-3.5" />
            Analyze your own workload
          </Button>
        </Link>
      </div>

      <Suspense fallback={<ReportLoading />}>
        <SavedReport params={params} />
      </Suspense>
    </main>
  );
}

async function SavedReport({ params }: ReportPageProps) {
  const { publicId } = await params;

  if (!PUBLIC_REPORT_ID_PATTERN.test(publicId)) {
    notFound();
  }

  let saved;
  try {
    saved = await getReportByPublicId(publicId);
  } catch (error) {
    console.error("[/report] Failed to load report:", error);
    return <ReportUnavailable />;
  }

  if (!saved) {
    notFound();
  }

  return <PublicReportView report={saved.report} publicId={saved.publicId} />;
}

function ReportLoading() {
  return (
    <div className="space-y-6">
      <div className="h-40 animate-pulse rounded-lg bg-neutral-100" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((item) => (
          <div
            key={item}
            className="h-28 animate-pulse rounded-lg bg-neutral-100"
          />
        ))}
      </div>
      <div className="h-96 animate-pulse rounded-lg bg-neutral-100" />
    </div>
  );
}

function ReportUnavailable() {
  return (
    <Card
      padding="lg"
      role="alert"
      className="mx-auto max-w-2xl space-y-3 border-red-200 bg-red-50 text-center"
    >
      <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-white text-red-700">
        <AlertTriangle className="h-5 w-5" />
      </span>
      <h1 className="text-xl font-bold text-red-950">
        Report temporarily unavailable
      </h1>
      <p className="text-sm text-red-900">
        This report could not be loaded right now. Please try again shortly.
      </p>
      <Link href="/analyze">
        <Button variant="outline" size="sm">
          Analyze your own workload
        </Button>
      </Link>
    </Card>
  );
}
