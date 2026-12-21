import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import {
  formatCompactNumber,
  formatCostPerRequest,
  formatUsd,
} from "@/features/cost-engine/currency";
import { LeadCaptureForm } from "@/components/reports/LeadCaptureForm";
import { ReportShareActions } from "@/components/reports/ReportShareActions";
import { SavingsConsultationCta } from "@/components/reports/SavingsConsultationCta";
import type {
  CostOptimizationReport,
  ReportIndividualSaving,
} from "@/features/reports";

const STRATEGY_LABELS: Record<ReportIndividualSaving["strategy"], string> = {
  model_alternatives: "Model alternatives",
  tiered_routing: "Tiered routing",
  prompt_caching: "Prompt caching",
  batch_processing: "Batch processing",
  committed_capacity: "Committed capacity",
};

function formatDate(value: string): string {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleString("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function formatLabel(value: string): string {
  return value
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function formatNullableUsd(value: number | null): string {
  return value === null ? "—" : formatUsd(value);
}

function SectionHeading({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="space-y-1">
      <h2 className="text-xl font-bold tracking-tight text-neutral-950">
        {title}
      </h2>
      <p className="text-sm text-neutral-600">{description}</p>
    </div>
  );
}

export function PublicReportView({
  report,
  publicId,
}: {
  report: CostOptimizationReport;
  publicId: string;
}) {
  const usageByLine = new Map(
    report.usage.byLine.map((entry) => [entry.lineId, entry])
  );
  const baselineByLine = new Map(
    report.baseline.byLine.map((entry) => [entry.lineId, entry])
  );

  return (
    <div className="space-y-8">
      <Card
        padding="lg"
        className="border-emerald-200 bg-emerald-50/30 space-y-4"
      >
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-start">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="success">Shared report</Badge>
              <Badge variant="outline">
                Pricing data {report.metadata.pricingDataVersion}
              </Badge>
              {report.finalResult.highSavingsEligible && (
                <Badge variant="warning">High savings potential</Badge>
              )}
            </div>

            <h1 className="text-3xl font-bold tracking-tight text-neutral-950">
              LLM Cost Optimization Report
            </h1>

            <p className="text-sm text-neutral-600">
              Generated {formatDate(report.metadata.createdAt)} ·{" "}
              {report.metadata.reportId}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:min-w-[320px]">
            <div className="rounded-lg border border-neutral-200 bg-white p-3">
              <p className="text-xs text-neutral-500">Current monthly</p>
              <p className="mt-1 text-lg font-semibold text-neutral-950">
                {formatUsd(report.baseline.currentMonthlyCost)}
              </p>
            </div>
            <div className="rounded-lg border border-emerald-200 bg-white p-3">
              <p className="text-xs text-emerald-800">Optimized monthly</p>
              <p className="mt-1 text-lg font-semibold text-emerald-700">
                {formatUsd(report.finalResult.optimizedMonthlyCost)}
              </p>
            </div>
            <div className="rounded-lg border border-neutral-200 bg-white p-3">
              <p className="text-xs text-neutral-500">Monthly savings</p>
              <p className="mt-1 text-lg font-semibold text-emerald-700">
                {formatUsd(report.finalResult.monthlySavings)}
              </p>
            </div>
            <div className="rounded-lg border border-neutral-200 bg-white p-3">
              <p className="text-xs text-neutral-500">Savings rate</p>
              <p className="mt-1 text-lg font-semibold text-neutral-950">
                {report.finalResult.savingsPct.toFixed(1)}%
              </p>
            </div>
          </div>
        </div>
      </Card>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card padding="md" className="space-y-2">
          <p className="text-xs font-medium text-neutral-500">
            Current Annual Spend
          </p>
          <p className="text-2xl font-bold tracking-tight text-neutral-950">
            {formatUsd(report.baseline.currentAnnualCost)}
          </p>
          <p className="text-xs text-neutral-500">
            {formatCostPerRequest(report.baseline.blendedCostPerRequest)} per
            request
          </p>
        </Card>

        <Card padding="md" className="space-y-2">
          <p className="text-xs font-medium text-neutral-500">
            Optimized Annual Cost
          </p>
          <p className="text-2xl font-bold tracking-tight text-emerald-700">
            {formatUsd(report.finalResult.optimizedAnnualCost)}
          </p>
          <p className="text-xs text-neutral-500">12-month projection</p>
        </Card>

        <Card padding="md" className="space-y-2">
          <p className="text-xs font-medium text-neutral-500">
            Annual Savings
          </p>
          <p className="text-2xl font-bold tracking-tight text-emerald-700">
            {formatUsd(report.finalResult.annualSavings)}
          </p>
          <p className="text-xs text-neutral-500">
            Combined compatible levers
          </p>
        </Card>

        <Card padding="md" className="space-y-2">
          <p className="text-xs font-medium text-neutral-500">
            Monthly Tokens
          </p>
          <p className="text-2xl font-bold tracking-tight text-neutral-950">
            {formatCompactNumber(report.usage.totalMonthlyTokens)}
          </p>
          <p className="text-xs text-neutral-500">
            In: {formatCompactNumber(report.usage.totalMonthlyInputTokens)} ·
            Out:{" "}
            {formatCompactNumber(report.usage.totalMonthlyOutputTokens)}
          </p>
        </Card>
      </section>

      <SavingsConsultationCta
        monthlySavings={report.finalResult.monthlySavings}
      />

      <LeadCaptureForm reportPublicId={publicId} />

      <Card padding="lg" className="space-y-4">
        <SectionHeading
          title="Workload & baseline"
          description="Submitted workload lines with their measured usage and current list-rate costs."
        />

        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-neutral-200 text-xs font-medium text-neutral-500 uppercase">
                <th className="py-2.5 pr-4">Workload</th>
                <th className="py-2.5 pr-4">Task / quality</th>
                <th className="py-2.5 pr-4 text-right">Requests / mo</th>
                <th className="py-2.5 pr-4 text-right">Tokens / mo</th>
                <th className="py-2.5 pr-4 text-right">Current cost</th>
                <th className="py-2.5 text-right">Cost / request</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {report.workload.map((line) => {
                const usage = usageByLine.get(line.lineId);
                const baseline = baselineByLine.get(line.lineId);

                return (
                  <tr key={line.lineId}>
                    <td className="py-3 pr-4">
                      <p className="font-medium text-neutral-900">
                        {line.name}
                      </p>
                      <p className="text-xs text-neutral-500">
                        {line.providerName} · {line.modelDisplayName}
                      </p>
                    </td>
                    <td className="py-3 pr-4 text-neutral-700">
                      <p>{formatLabel(line.taskType)}</p>
                      <p className="text-xs text-neutral-500">
                        {formatLabel(line.qualityRequirement)}
                      </p>
                    </td>
                    <td className="py-3 pr-4 text-right font-mono text-neutral-700">
                      {line.monthlyRequests.toLocaleString("en-US")}
                    </td>
                    <td className="py-3 pr-4 text-right font-mono text-neutral-700">
                      {formatCompactNumber(usage?.totalMonthlyTokens ?? 0)}
                    </td>
                    <td className="py-3 pr-4 text-right font-mono font-semibold text-neutral-950">
                      {formatUsd(baseline?.monthlyCost ?? 0)}
                    </td>
                    <td className="py-3 text-right font-mono text-neutral-700">
                      {formatCostPerRequest(baseline?.costPerRequest ?? 0)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <Card padding="lg" className="space-y-4">
        <SectionHeading
          title="Savings breakdown"
          description="Contribution of each optimization lever to the combined monthly and annual savings."
        />

        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-neutral-200 text-xs font-medium text-neutral-500 uppercase">
                <th className="py-2.5 pr-4">Step</th>
                <th className="py-2.5 pr-4">Lever</th>
                <th className="py-2.5 pr-4 text-right">Monthly savings</th>
                <th className="py-2.5 pr-4 text-right">Annual savings</th>
                <th className="py-2.5 text-right">Share</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {report.savings.individual.map((saving) => (
                <tr key={`${saving.step}-${saving.strategy}`}>
                  <td className="py-3 pr-4 font-mono text-neutral-500">
                    {saving.step}
                  </td>
                  <td className="py-3 pr-4">
                    <p className="font-medium text-neutral-900">
                      {saving.label}
                    </p>
                    <p className="text-xs text-neutral-500">
                      {STRATEGY_LABELS[saving.strategy]}
                    </p>
                  </td>
                  <td className="py-3 pr-4 text-right font-mono font-semibold text-emerald-700">
                    {formatUsd(saving.monthlySavings)}
                  </td>
                  <td className="py-3 pr-4 text-right font-mono text-emerald-700">
                    {formatUsd(saving.annualSavings)}
                  </td>
                  <td className="py-3 text-right font-mono text-neutral-700">
                    {saving.shareOfSavingsPct.toFixed(1)}%
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t border-neutral-200 font-semibold">
                <td className="py-3 pr-4" colSpan={2}>
                  Combined
                </td>
                <td className="py-3 pr-4 text-right font-mono text-emerald-700">
                  {formatUsd(report.savings.combined.monthlySavings)}
                </td>
                <td className="py-3 pr-4 text-right font-mono text-emerald-700">
                  {formatUsd(report.savings.combined.annualSavings)}
                </td>
                <td className="py-3 text-right font-mono">
                  {report.savings.combined.savingsPct.toFixed(1)}%
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </Card>

      <Card padding="lg" className="space-y-4">
        <SectionHeading
          title="Recommended models"
          description="Model alternatives evaluated against each workload line's quality requirements."
        />

        <div className="overflow-x-auto">
          <table className="w-full min-w-[880px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-neutral-200 text-xs font-medium text-neutral-500 uppercase">
                <th className="py-2.5 pr-4">Workload</th>
                <th className="py-2.5 pr-4">Model change</th>
                <th className="py-2.5 pr-4 text-right">Monthly savings</th>
                <th className="py-2.5 pr-4 text-right">Annual savings</th>
                <th className="py-2.5">Rationale &amp; trade-offs</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {report.optimization.recommendedModels.map((recommendation) => (
                <tr key={recommendation.lineId}>
                  <td className="py-3 pr-4 font-medium text-neutral-900">
                    {recommendation.lineName}
                  </td>
                  <td className="py-3 pr-4">
                    <p className="text-neutral-700">
                      {recommendation.currentModel}
                    </p>
                    <p className="text-xs text-emerald-700">
                      → {recommendation.recommendedModel ?? "No change"}
                      {recommendation.recommendedProvider
                        ? ` (${recommendation.recommendedProvider})`
                        : ""}
                    </p>
                    <p className="text-xs text-neutral-500">
                      {formatNullableUsd(recommendation.recommendedMonthlyCost)}
                      /mo
                    </p>
                  </td>
                  <td className="py-3 pr-4 text-right font-mono font-semibold text-emerald-700">
                    {formatUsd(recommendation.monthlySavings)}
                  </td>
                  <td className="py-3 pr-4 text-right font-mono text-emerald-700">
                    {formatUsd(recommendation.annualSavings)}
                  </td>
                  <td className="py-3 text-neutral-700">
                    <p>{recommendation.suitabilityExplanation}</p>
                    {recommendation.tradeOffs.length > 0 && (
                      <p className="mt-1 text-xs text-neutral-500">
                        {recommendation.tradeOffs.join("; ")}
                      </p>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card padding="lg" className="space-y-4">
        <SectionHeading
          title="Optimization strategies"
          description="Eligibility and estimated savings for caching, batching, routing, and committed capacity."
        />

        <div className="overflow-x-auto">
          <table className="w-full min-w-[880px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-neutral-200 text-xs font-medium text-neutral-500 uppercase">
                <th className="py-2.5 pr-4">Workload</th>
                <th className="py-2.5 pr-4">Caching</th>
                <th className="py-2.5 pr-4">Batch</th>
                <th className="py-2.5 pr-4">Routing</th>
                <th className="py-2.5">Committed capacity</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {report.optimization.strategies.map((strategy) => (
                <tr key={strategy.lineId}>
                  <td className="py-3 pr-4 font-medium text-neutral-900">
                    {strategy.lineName}
                  </td>
                  <td className="py-3 pr-4 text-neutral-700">
                    <p>
                      {strategy.caching.eligible ? "Eligible" : "Not eligible"}
                    </p>
                    <p className="text-xs text-emerald-700">
                      {formatUsd(strategy.caching.monthlySavings)}/mo
                    </p>
                    <p className="text-xs text-neutral-500">
                      {strategy.caching.recommendation}
                    </p>
                  </td>
                  <td className="py-3 pr-4 text-neutral-700">
                    <p>
                      {strategy.batch.eligible ? "Eligible" : "Not eligible"}
                    </p>
                    <p className="text-xs text-emerald-700">
                      {formatUsd(strategy.batch.monthlySavings)}/mo
                    </p>
                    <p className="text-xs text-neutral-500">
                      {strategy.batch.batchProcessedPct.toFixed(0)}% batched
                    </p>
                    <p className="text-xs text-neutral-500">
                      {strategy.batch.recommendation}
                    </p>
                  </td>
                  <td className="py-3 pr-4 text-neutral-700">
                    <p>
                      {strategy.routing.eligible ? "Eligible" : "Not eligible"}
                    </p>
                    <p className="text-xs text-emerald-700">
                      {formatUsd(strategy.routing.monthlySavings)}/mo
                    </p>
                    <p className="text-xs text-neutral-500">
                      {strategy.routing.proposedStrategy}
                    </p>
                    <p className="text-xs text-neutral-500">
                      {strategy.routing.recommendation}
                    </p>
                  </td>
                  <td className="py-3 text-neutral-700">
                    <p>
                      {strategy.committedCapacity.eligible
                        ? "Eligible"
                        : "Not eligible"}
                    </p>
                    <p className="text-xs text-emerald-700">
                      {formatUsd(strategy.committedCapacity.monthlySavings)}/mo
                    </p>
                    <p className="text-xs text-neutral-500">
                      {strategy.committedCapacity.discountPct.toFixed(0)}%{" "}
                      discount ·{" "}
                      {strategy.committedCapacity.isGuaranteed
                        ? "guaranteed"
                        : "not guaranteed"}
                    </p>
                    <p className="text-xs text-neutral-500">
                      {strategy.committedCapacity.caveat}
                    </p>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card padding="lg" className="space-y-5">
        <SectionHeading
          title="Assumptions & methodology"
          description="The constraints and caveats behind the estimates above."
        />

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-neutral-900">
              Optimization order
            </h3>
            <ol className="list-decimal space-y-1 pl-5 text-sm text-neutral-700">
              {report.assumptions.optimizationOrder.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          </div>

          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-neutral-900">
              Routing assumptions
            </h3>
            <ul className="list-disc space-y-1 pl-5 text-sm text-neutral-700">
              {report.assumptions.routingAssumptions.map((assumption) => (
                <li key={assumption}>{assumption}</li>
              ))}
            </ul>
          </div>
        </div>

        <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-4 text-sm text-amber-950">
          <p className="font-semibold">Committed capacity caveat</p>
          <p className="mt-1 text-xs leading-relaxed">
            {report.assumptions.committedCapacityCaveat}
          </p>
        </div>

        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-neutral-900">
            Additional notes
          </h3>
          <ul className="list-disc space-y-1 pl-5 text-sm text-neutral-700">
            {report.assumptions.notes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        </div>
      </Card>

      <details className="rounded-lg border border-neutral-200 bg-white p-5 shadow-xs">
        <summary className="cursor-pointer text-sm font-semibold text-neutral-900">
          Pricing references ({report.pricingReferences.length})
        </summary>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-neutral-200 text-xs font-medium text-neutral-500 uppercase">
                <th className="py-2.5 pr-4">Provider / model</th>
                <th className="py-2.5 pr-4 text-right">Input / 1M</th>
                <th className="py-2.5 pr-4 text-right">Output / 1M</th>
                <th className="py-2.5 pr-4 text-right">Cached / 1M</th>
                <th className="py-2.5 pr-4 text-right">Batch in / 1M</th>
                <th className="py-2.5">Source</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {report.pricingReferences.map((reference, index) => (
                <tr key={`${reference.providerId}-${reference.modelId}-${index}`}>
                  <td className="py-3 pr-4">
                    <p className="font-medium text-neutral-900">
                      {reference.displayName}
                    </p>
                    <p className="text-xs text-neutral-500">
                      {reference.providerName} · {reference.modelId}
                    </p>
                  </td>
                  <td className="py-3 pr-4 text-right font-mono text-neutral-700">
                    {formatUsd(reference.inputPricePer1M)}
                  </td>
                  <td className="py-3 pr-4 text-right font-mono text-neutral-700">
                    {formatUsd(reference.outputPricePer1M)}
                  </td>
                  <td className="py-3 pr-4 text-right font-mono text-neutral-700">
                    {formatNullableUsd(reference.cachedInputPricePer1M)}
                  </td>
                  <td className="py-3 pr-4 text-right font-mono text-neutral-700">
                    {formatNullableUsd(reference.batchInputPricePer1M)}
                  </td>
                  <td className="py-3">
                    <a
                      href={reference.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs text-emerald-700 hover:underline"
                    >
                      View source
                      <ArrowUpRight className="h-3 w-3" />
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>

      <Card padding="lg" className="space-y-3">
        <h2 className="text-lg font-bold text-neutral-950">
          Share this report
        </h2>
        <p className="text-sm text-neutral-600">
          The savings preview appears on LinkedIn, X, and other platforms when
          you share this link; it is not shown inline in the report.
        </p>
        <ReportShareActions
          url={`/report/${publicId}`}
          title="LLM cost optimization report"
          text="See this LLM workload analysis and potential savings."
        />
        <a
          href={`/report/${publicId}/opengraph-image`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-block text-xs font-medium text-emerald-700 hover:underline"
        >
          Preview social card
        </a>
      </Card>

      <Card
        padding="lg"
        className="flex flex-col items-start justify-between gap-4 border-emerald-200 bg-emerald-50/50 sm:flex-row sm:items-center"
      >
        <h2 className="max-w-2xl text-lg font-bold tracking-tight text-neutral-950">
          Want to discover how much you could save on your own LLM workloads?
        </h2>
        <Link href="/analyze" className="shrink-0">
          <Button size="lg">Analyze your LLM costs</Button>
        </Link>
      </Card>
    </div>
  );
}
