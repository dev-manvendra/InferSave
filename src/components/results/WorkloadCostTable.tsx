import { Badge } from "@/components/ui/Badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import {
  formatCompactNumber,
  formatCostPerRequest,
  formatUsd,
} from "@/features/cost-engine/currency";
import type { WorkloadLineCostResult } from "@/features/cost-engine/types";

export interface WorkloadCostTableProps {
  lines: WorkloadLineCostResult[];
}

export function WorkloadCostTable({ lines }: WorkloadCostTableProps) {
  return (
    <Card padding="lg">
      <CardHeader>
        <CardTitle>Cost by Workload</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-neutral-200 text-xs font-medium text-neutral-500 uppercase">
                <th className="py-2.5 pr-4">Workload</th>
                <th className="py-2.5 pr-4">Provider / Model</th>
                <th className="py-2.5 pr-4 text-right">Requests / mo</th>
                <th className="py-2.5 pr-4 text-right">Input Tokens</th>
                <th className="py-2.5 pr-4 text-right">Output Tokens</th>
                <th className="py-2.5 pr-4 text-right">Cost / Req</th>
                <th className="py-2.5 text-right">Monthly Spend</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {lines.map((line) => {
                if (line.status === "unpriced") {
                  return (
                    <tr key={line.lineId} className="bg-amber-50/40">
                      <td className="py-3 pr-4 font-medium text-neutral-900">
                        {line.name}
                      </td>
                      <td className="py-3 pr-4 text-neutral-600">
                        {line.provider} / {line.model}
                      </td>
                      <td colSpan={4} className="py-3 pr-4 text-xs text-amber-800">
                        {line.message}
                      </td>
                      <td className="py-3 text-right">
                        <Badge variant="warning" size="sm">
                          Unpriced
                        </Badge>
                      </td>
                    </tr>
                  );
                }

                return (
                  <tr key={line.lineId}>
                    <td className="py-3 pr-4 font-medium text-neutral-900">
                      {line.name}
                    </td>
                    <td className="py-3 pr-4 text-neutral-600">
                      <span className="font-medium text-neutral-800">
                        {line.matchedModel.providerName}
                      </span>{" "}
                      &middot; {line.matchedModel.pricing.displayName}
                    </td>
                    <td className="py-3 pr-4 text-right font-mono text-neutral-700">
                      {formatCompactNumber(
                        Math.round(
                          line.metrics.totalMonthlyCost > 0 &&
                            line.metrics.costPerRequest > 0
                            ? line.metrics.totalMonthlyCost /
                                line.metrics.costPerRequest
                            : 0
                        )
                      )}
                    </td>
                    <td className="py-3 pr-4 text-right font-mono text-neutral-700">
                      {formatCompactNumber(line.metrics.monthlyInputTokens)}
                    </td>
                    <td className="py-3 pr-4 text-right font-mono text-neutral-700">
                      {formatCompactNumber(line.metrics.monthlyOutputTokens)}
                    </td>
                    <td className="py-3 pr-4 text-right font-mono text-neutral-700">
                      {formatCostPerRequest(line.metrics.costPerRequest)}
                    </td>
                    <td className="py-3 text-right font-mono font-semibold text-neutral-950">
                      {formatUsd(line.metrics.totalMonthlyCost)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}
