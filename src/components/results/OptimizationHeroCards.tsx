import {
  AlertTriangle,
  ArrowDownRight,
  Calendar,
  CheckCircle2,
  DollarSign,
  Sparkles,
  TrendingDown,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { formatUsd } from "@/features/cost-engine/currency";
import type { WorkloadOptimizationSummary } from "@/optimization/types/optimization";
import { SavingsConsultationCta } from "@/components/reports/SavingsConsultationCta";

export interface OptimizationHeroCardsProps {
  optimization: WorkloadOptimizationSummary;
}

export function OptimizationHeroCards({
  optimization,
}: OptimizationHeroCardsProps) {
  const hasSavings = optimization.totalMonthlySavings > 0.01;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card padding="md" className="space-y-2">
          <div className="flex items-center justify-between text-xs font-medium text-neutral-500">
            <span>Total Current Monthly Cost</span>
            <DollarSign className="h-4 w-4 text-neutral-500" />
          </div>
          <p className="text-2xl font-bold tracking-tight text-neutral-950">
            {formatUsd(optimization.currentMonthlyCost)}
          </p>
          <p className="text-xs text-neutral-500">
            {formatUsd(optimization.currentMonthlyCost * 12)} / year at list
            rates
          </p>
        </Card>

        <Card padding="md" className="space-y-2 border-emerald-200/80 bg-emerald-50/30">
          <div className="flex items-center justify-between text-xs font-medium text-emerald-800">
            <span>Optimized Monthly Cost</span>
            <Sparkles className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-bold tracking-tight text-emerald-700">
            {formatUsd(optimization.optimizedMonthlyCost)}
          </p>
          <p className="text-xs text-emerald-800/80">
            {formatUsd(optimization.optimizedMonthlyCost * 12)} / year projected
          </p>
        </Card>

        <Card padding="md" className="space-y-2">
          <div className="flex items-center justify-between text-xs font-medium text-neutral-500">
            <span>Monthly Savings</span>
            <TrendingDown className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="flex items-baseline gap-2">
            <p className="text-2xl font-bold tracking-tight text-neutral-950">
              {formatUsd(optimization.totalMonthlySavings)}
            </p>
            {hasSavings && (
              <Badge variant="success" size="sm" className="gap-0.5">
                <ArrowDownRight className="h-3 w-3" />
                {optimization.totalSavingsPct.toFixed(1)}%
              </Badge>
            )}
          </div>
          <p className="text-xs text-neutral-500">
            Combined across compatible levers
          </p>
        </Card>

        <Card padding="md" className="space-y-2">
          <div className="flex items-center justify-between text-xs font-medium text-neutral-500">
            <span>Annual Savings</span>
            <Calendar className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-bold tracking-tight text-emerald-700">
            {formatUsd(optimization.totalAnnualSavings)}
          </p>
          <p className="text-xs text-neutral-500">
            12-month projected reduction
          </p>
        </Card>
      </div>

      <SavingsConsultationCta
        monthlySavings={optimization.totalMonthlySavings}
      />

      {hasSavings && optimization.totalSavingsPct >= 65 && (
        <Card
          padding="md"
          className="flex items-start gap-3 border-amber-200 bg-amber-50/60"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <p className="text-xs leading-relaxed text-amber-950">
            <strong>Large savings projected ({optimization.totalSavingsPct.toFixed(1)}%):</strong>{" "}
            This combines model changes with caching, batching, or capacity
            discounts. Review the recommended model tiers and trade-offs below
            and run an offline eval before shifting production traffic.
          </p>
        </Card>
      )}

      {!hasSavings && optimization.currentMonthlyCost > 0 && (
        <Card
          padding="md"
          className="flex items-start gap-3 border-emerald-200 bg-emerald-50/60"
        >
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
          <div>
            <p className="text-sm font-semibold text-emerald-950">
              Your workload is already cost-optimized
            </p>
            <p className="mt-0.5 text-xs leading-relaxed text-emerald-900/90">
              Based on your current models, quality requirements, and token
              patterns, no additional model switches, caching, batching, or
              capacity discounts produced further net savings.
            </p>
          </div>
        </Card>
      )}
    </div>
  );
}
