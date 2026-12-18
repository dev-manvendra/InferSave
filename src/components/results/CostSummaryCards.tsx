import { Activity, Coins, DollarSign, Layers } from "lucide-react";
import { Card } from "@/components/ui/Card";
import {
  formatCompactNumber,
  formatCostPerRequest,
  formatUsd,
} from "@/features/cost-engine/currency";
import type { CombinedExpenditure } from "@/features/cost-engine/types";

export interface CostSummaryCardsProps {
  totals: CombinedExpenditure;
}

export function CostSummaryCards({ totals }: CostSummaryCardsProps) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <Card padding="md" className="space-y-2">
        <div className="flex items-center justify-between text-xs font-medium text-neutral-500">
          <span>Current Monthly Spend</span>
          <DollarSign className="h-4 w-4 text-emerald-600" />
        </div>
        <p className="text-2xl font-bold tracking-tight text-neutral-950">
          {formatUsd(totals.totalMonthlyCost)}
        </p>
        <p className="text-xs text-neutral-500">
          {formatUsd(totals.totalAnnualCost)} annualized
        </p>
      </Card>

      <Card padding="md" className="space-y-2">
        <div className="flex items-center justify-between text-xs font-medium text-neutral-500">
          <span>Total Monthly Requests</span>
          <Activity className="h-4 w-4 text-neutral-600" />
        </div>
        <p className="text-2xl font-bold tracking-tight text-neutral-950">
          {totals.totalMonthlyRequests.toLocaleString("en-US")}
        </p>
        <p className="text-xs text-neutral-500">
          {formatCompactNumber(totals.totalMonthlyRequests)} requests/mo
        </p>
      </Card>

      <Card padding="md" className="space-y-2">
        <div className="flex items-center justify-between text-xs font-medium text-neutral-500">
          <span>Token Consumption (Monthly)</span>
          <Layers className="h-4 w-4 text-neutral-600" />
        </div>
        <p className="text-2xl font-bold tracking-tight text-neutral-950">
          {formatCompactNumber(totals.totalMonthlyTokens)}
        </p>
        <p className="text-xs text-neutral-500">
          In: {formatCompactNumber(totals.monthlyInputTokens)} &middot; Out:{" "}
          {formatCompactNumber(totals.monthlyOutputTokens)}
        </p>
      </Card>

      <Card padding="md" className="space-y-2">
        <div className="flex items-center justify-between text-xs font-medium text-neutral-500">
          <span>Blended Cost per Request</span>
          <Coins className="h-4 w-4 text-neutral-600" />
        </div>
        <p className="text-2xl font-bold tracking-tight text-neutral-950">
          {formatCostPerRequest(totals.blendedCostPerRequest)}
        </p>
        <p className="text-xs text-neutral-500">
          In: {formatUsd(totals.inputCost)} &middot; Out:{" "}
          {formatUsd(totals.outputCost)}
        </p>
      </Card>
    </div>
  );
}
