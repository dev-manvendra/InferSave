import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Cpu,
  DatabaseZap,
  GitFork,
  Layers,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { formatCompactNumber, formatUsd } from "@/features/cost-engine/currency";
import type { WorkloadOptimizationLineSummary } from "@/optimization/types/optimization";

export interface OptimizationRecommendationsSectionProps {
  lines: WorkloadOptimizationLineSummary[];
}

export function OptimizationRecommendationsSection({
  lines,
}: OptimizationRecommendationsSectionProps) {
  if (lines.length === 0) return null;

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-xl font-bold tracking-tight text-neutral-950">
          Optimization Recommendations by Workload
        </h2>
        <p className="mt-1 text-sm text-neutral-600">
          Model comparisons, suitability rationale, and quality or operational
          trade-offs for each workload line.
        </p>
      </div>

      <div className="space-y-6">
        {lines.map((line) => {
          const {
            modelRecommendations,
            caching,
            batch,
            routing,
            capacity,
          } = line;

          if (line.baselineMonthlyCost <= 0) {
            return (
              <Card key={line.lineId} padding="lg" className="border-amber-200 bg-amber-50/40">
                <CardHeader>
                  <CardTitle>{line.lineName}</CardTitle>
                  <CardDescription>{modelRecommendations.message}</CardDescription>
                </CardHeader>
              </Card>
            );
          }

          return (
            <Card key={line.lineId} padding="lg" className="space-y-6">
              <div className="flex flex-col justify-between gap-3 border-b border-neutral-200 pb-4 sm:flex-row sm:items-center">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-lg font-semibold text-neutral-950">
                      {line.lineName}
                    </h3>
                    {line.hasApplicableOptimizations ? (
                      <Badge variant="success" size="sm">
                        Save {formatUsd(line.monthlySavings)}/mo (
                        {line.savingsPct.toFixed(1)}%)
                      </Badge>
                    ) : (
                      <Badge variant="secondary" size="sm">
                        Already Optimized
                      </Badge>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-neutral-500">
                    Current: {formatUsd(line.baselineMonthlyCost)}/mo &rarr;
                    Optimized: {formatUsd(line.optimizedMonthlyCost)}/mo (
                    {formatUsd(line.annualSavings)}/yr savings)
                  </p>
                </div>

                {modelRecommendations.currentModel && (
                  <div className="text-xs text-neutral-600 sm:text-right">
                    <span className="font-medium text-neutral-900">
                      {modelRecommendations.currentModel.providerName} &middot;{" "}
                      {modelRecommendations.currentModel.displayName}
                    </span>
                    <div className="font-mono text-neutral-500">
                      ${modelRecommendations.currentModel.inputPricePer1M}/1M in
                      &middot; $
                      {modelRecommendations.currentModel.outputPricePer1M}/1M
                      out
                    </div>
                  </div>
                )}
              </div>

              {!line.hasApplicableOptimizations ? (
                <div className="flex items-start gap-3 rounded-lg border border-emerald-200 bg-emerald-50/60 p-4 text-sm text-emerald-950">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                  <div>
                    <p className="font-medium">
                      No additional optimizations needed
                    </p>
                    <p className="mt-0.5 text-xs text-emerald-800">
                      {modelRecommendations.message}
                    </p>
                  </div>
                </div>
              ) : (
                <>
                  {/* Current vs Recommended Model Comparison */}
                  <div className="space-y-3">
                    <div className="flex items-center gap-2 text-sm font-semibold text-neutral-900">
                      <GitFork className="h-4 w-4 text-emerald-600" />
                      Current vs. Recommended Model Comparison
                    </div>

                    {modelRecommendations.alternatives.length === 0 ? (
                      <p className="rounded-lg border border-neutral-200 bg-neutral-50 px-4 py-3 text-xs text-neutral-600">
                        {modelRecommendations.message}
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                        {modelRecommendations.alternatives.map((alt, idx) => (
                          <div
                            key={alt.recommendedModel.modelId}
                            className="flex flex-col justify-between rounded-lg border border-neutral-200 bg-neutral-50/50 p-4"
                          >
                            <div className="space-y-3">
                              <div className="flex items-center justify-between gap-2">
                                <Badge
                                  variant={idx === 0 ? "success" : "outline"}
                                  size="sm"
                                >
                                  {idx === 0
                                    ? "Top Alternative"
                                    : `Option ${idx + 1}`}
                                </Badge>
                                <span className="font-mono text-xs font-semibold text-emerald-700">
                                  -{alt.estimatedSavings.percentage.toFixed(1)}%
                                </span>
                              </div>

                              <div className="flex flex-wrap items-center gap-1.5 text-sm">
                                <span className="text-neutral-500 line-through">
                                  {alt.currentModel.displayName}
                                </span>
                                <ArrowRight className="h-3.5 w-3.5 text-neutral-400" />
                                <span className="font-semibold text-neutral-950">
                                  {alt.recommendedModel.displayName}
                                </span>
                              </div>

                              <p className="text-xs text-neutral-500">
                                {alt.recommendedModel.providerName} &middot;{" "}
                                {formatUsd(alt.recommendedModel.monthlyCost)}/mo
                                (saves{" "}
                                <strong className="text-emerald-700">
                                  {formatUsd(alt.estimatedSavings.monthlyUsd)}
                                  /mo
                                </strong>
                                )
                              </p>

                              <div className="rounded bg-white px-2.5 py-1.5 font-mono text-[11px] text-neutral-600 border border-neutral-200/80">
                                Rate: ${alt.recommendedModel.inputPricePer1M} /
                                ${alt.recommendedModel.outputPricePer1M} per 1M
                                tokens
                              </div>

                              <p className="text-xs leading-relaxed text-neutral-700">
                                {alt.suitabilityExplanation}
                              </p>
                            </div>

                            <div className="mt-4 border-t border-neutral-200/80 pt-3">
                              <p className="text-[11px] font-semibold text-neutral-700 uppercase">
                                Trade-offs
                              </p>
                              <ul className="mt-1 list-disc space-y-1 pl-4 text-xs text-neutral-600">
                                {alt.tradeOffs.map((tradeOff) => (
                                  <li key={tradeOff}>{tradeOff}</li>
                                ))}
                              </ul>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Tiered Routing Strategy */}
                  {routing.eligible && (
                    <div className="space-y-3 rounded-lg border border-neutral-200 bg-neutral-50/50 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="text-sm font-semibold text-neutral-900">
                          Tiered Routing Strategy: {routing.proposedStrategy}
                        </div>
                        <Badge variant="success" size="sm">
                          -{formatUsd(routing.estimatedSavings.monthlyUsd)}/mo
                        </Badge>
                      </div>
                      <p className="text-xs text-neutral-600">
                        {routing.recommendation}
                      </p>
                      <div className="overflow-x-auto">
                        <table className="w-full min-w-[480px] text-left text-xs">
                          <thead>
                            <tr className="border-b border-neutral-200 text-neutral-500 uppercase">
                              <th className="py-1.5 pr-3">Task Category</th>
                              <th className="py-1.5 pr-3">Assigned Model</th>
                              <th className="py-1.5 pr-3 text-right">Share</th>
                              <th className="py-1.5 text-right">Est. Cost</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-neutral-200/70">
                            {routing.modelAllocation.map((alloc) => (
                              <tr key={alloc.category}>
                                <td className="py-2 pr-3 font-medium text-neutral-800">
                                  {alloc.category}
                                </td>
                                <td className="py-2 pr-3 text-neutral-600">
                                  {alloc.model.providerName} &middot;{" "}
                                  {alloc.model.displayName}
                                </td>
                                <td className="py-2 pr-3 text-right font-mono">
                                  {alloc.trafficPct}% (
                                  {formatCompactNumber(alloc.monthlyRequests)})
                                </td>
                                <td className="py-2 text-right font-mono font-medium text-neutral-900">
                                  {formatUsd(alloc.model.monthlyCost)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      {routing.qualityConsiderations.length > 0 && (
                        <p className="text-xs text-neutral-600">
                          <strong>Quality note:</strong>{" "}
                          {routing.qualityConsiderations[0]}
                        </p>
                      )}
                    </div>
                  )}

                  {/* Caching, Batch & Committed Capacity Cards */}
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                    <Card padding="md" className="space-y-2.5 bg-neutral-50/40">
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-neutral-900">
                          <DatabaseZap className="h-4 w-4 text-emerald-600" />
                          Prompt Caching
                        </span>
                        <Badge
                          variant={caching.eligible ? "success" : "secondary"}
                          size="sm"
                        >
                          {caching.eligible
                            ? `-${formatUsd(caching.netSavings.monthlyUsd)}/mo`
                            : "Not eligible"}
                        </Badge>
                      </div>
                      <p className="text-xs leading-relaxed text-neutral-600">
                        {caching.recommendation}
                      </p>
                      {caching.eligible && caching.additionalCharges.total > 0 && (
                        <p className="text-[11px] text-neutral-500">
                          Includes {formatUsd(caching.additionalCharges.total)}
                          /mo in cache write/storage charges.
                        </p>
                      )}
                    </Card>

                    <Card padding="md" className="space-y-2.5 bg-neutral-50/40">
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-neutral-900">
                          <Layers className="h-4 w-4 text-emerald-600" />
                          Batch Processing
                        </span>
                        <Badge
                          variant={batch.eligible ? "success" : "secondary"}
                          size="sm"
                        >
                          {batch.eligible
                            ? `-${formatUsd(batch.estimatedSavings.monthlyUsd)}/mo`
                            : "Not eligible"}
                        </Badge>
                      </div>
                      <p className="text-xs leading-relaxed text-neutral-600">
                        {batch.recommendation}
                      </p>
                      {batch.eligible && batch.tradeOffs[0] && (
                        <p className="text-[11px] text-neutral-500">
                          Trade-off: {batch.tradeOffs[0]}
                        </p>
                      )}
                    </Card>

                    <Card padding="md" className="space-y-2.5 bg-neutral-50/40">
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-neutral-900">
                          <Cpu className="h-4 w-4 text-emerald-600" />
                          Committed Capacity
                        </span>
                        <Badge
                          variant={capacity.eligible ? "warning" : "secondary"}
                          size="sm"
                        >
                          {capacity.eligible
                            ? `~-${formatUsd(capacity.estimatedDiscount.monthlyUsd)}/mo`
                            : "Below threshold"}
                        </Badge>
                      </div>
                      <p className="text-xs leading-relaxed text-neutral-600">
                        {capacity.recommendation}
                      </p>
                      {capacity.eligible && (
                        <div className="flex items-start gap-1.5 text-[11px] text-amber-800">
                          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                          <span>{capacity.commitmentCaveat}</span>
                        </div>
                      )}
                    </Card>
                  </div>
                </>
              )}
            </Card>
          );
        })}
      </div>
    </section>
  );
}
