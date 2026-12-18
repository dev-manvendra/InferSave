import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { formatCompactNumber, formatUsd } from "@/features/cost-engine/currency";
import type { PricedWorkloadLineResult } from "@/features/cost-engine/types";

export interface ModelCostTableProps {
  pricedLines: PricedWorkloadLineResult[];
}

interface AggregatedModelRow {
  key: string;
  providerName: string;
  modelName: string;
  inputPricePer1M: number;
  outputPricePer1M: number;
  totalTokens: number;
  inputCost: number;
  outputCost: number;
  totalMonthlyCost: number;
}

export function ModelCostTable({ pricedLines }: ModelCostTableProps) {
  if (pricedLines.length === 0) {
    return null;
  }

  const map = new Map<string, AggregatedModelRow>();
  for (const line of pricedLines) {
    const key = `${line.matchedModel.providerId}:${line.matchedModel.pricing.id}`;
    const current = map.get(key) ?? {
      key,
      providerName: line.matchedModel.providerName,
      modelName: line.matchedModel.pricing.displayName,
      inputPricePer1M: line.matchedModel.pricing.input,
      outputPricePer1M: line.matchedModel.pricing.output,
      totalTokens: 0,
      inputCost: 0,
      outputCost: 0,
      totalMonthlyCost: 0,
    };
    current.totalTokens += line.metrics.totalMonthlyTokens;
    current.inputCost += line.metrics.inputCost;
    current.outputCost += line.metrics.outputCost;
    current.totalMonthlyCost += line.metrics.totalMonthlyCost;
    map.set(key, current);
  }

  const rows = Array.from(map.values()).sort(
    (a, b) => b.totalMonthlyCost - a.totalMonthlyCost
  );

  return (
    <Card padding="lg">
      <CardHeader>
        <CardTitle>Cost by Provider &amp; Model</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-neutral-200 text-xs font-medium text-neutral-500 uppercase">
                <th className="py-2.5 pr-4">Provider</th>
                <th className="py-2.5 pr-4">Model</th>
                <th className="py-2.5 pr-4 text-right">Catalog Rate ($/1M)</th>
                <th className="py-2.5 pr-4 text-right">Total Tokens</th>
                <th className="py-2.5 pr-4 text-right">Input Cost</th>
                <th className="py-2.5 pr-4 text-right">Output Cost</th>
                <th className="py-2.5 text-right">Monthly Spend</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {rows.map((row) => (
                <tr key={row.key}>
                  <td className="py-3 pr-4 font-medium text-neutral-900">
                    {row.providerName}
                  </td>
                  <td className="py-3 pr-4 text-neutral-700">{row.modelName}</td>
                  <td className="py-3 pr-4 text-right font-mono text-xs text-neutral-500">
                    {formatUsd(row.inputPricePer1M)} /{" "}
                    {formatUsd(row.outputPricePer1M)}
                  </td>
                  <td className="py-3 pr-4 text-right font-mono text-neutral-700">
                    {formatCompactNumber(row.totalTokens)}
                  </td>
                  <td className="py-3 pr-4 text-right font-mono text-neutral-700">
                    {formatUsd(row.inputCost)}
                  </td>
                  <td className="py-3 pr-4 text-right font-mono text-neutral-700">
                    {formatUsd(row.outputCost)}
                  </td>
                  <td className="py-3 text-right font-mono font-semibold text-neutral-950">
                    {formatUsd(row.totalMonthlyCost)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}
