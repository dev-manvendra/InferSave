"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Info } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { formatUsd } from "@/features/cost-engine/currency";
import type { WorkloadOptimizationSummary } from "@/optimization/types/optimization";

export interface OptimizationBreakdownSectionProps {
  optimization: WorkloadOptimizationSummary;
}

export function OptimizationBreakdownSection({
  optimization,
}: OptimizationBreakdownSectionProps) {
  const activeItems = optimization.breakdown.filter(
    (item) => item.monthlySavings > 0.01
  );

  const chartData = activeItems.map((item) => ({
    name: item.label.replace(" (20% assumed)", ""),
    monthlySavings: Number(item.monthlySavings.toFixed(2)),
  }));

  return (
    <Card padding="lg">
      <CardHeader>
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <div>
            <CardTitle>Individual Optimization Breakdown</CardTitle>
            <CardDescription>
              Savings are recalculated sequentially in documented order to avoid
              double-counting.
            </CardDescription>
          </div>
          <Badge variant="outline" size="sm">
            4-step deterministic pipeline
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-6">
        {activeItems.length === 0 ? (
          <div className="rounded-lg border border-dashed border-neutral-200 bg-neutral-50/70 px-4 py-8 text-center text-sm text-neutral-600">
            No optimization levers produced additional savings for this
            workload.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="h-64 lg:col-span-5">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} layout="vertical" margin={{ left: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e5e5" />
                  <XAxis
                    type="number"
                    tick={{ fontSize: 12, fill: "#525252" }}
                    tickFormatter={(value: number) => `$${value}`}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={130}
                    tick={{ fontSize: 12, fill: "#262626" }}
                  />
                  <Tooltip
                    formatter={(value) => formatUsd(Number(value ?? 0))}
                  />
                  <Bar
                    dataKey="monthlySavings"
                    name="Monthly Savings"
                    fill="#059669"
                    radius={[0, 4, 4, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="overflow-x-auto lg:col-span-7">
              <table className="w-full min-w-[520px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-neutral-200 text-xs font-medium text-neutral-500 uppercase">
                    <th className="py-2.5 pr-3">Step &amp; Lever</th>
                    <th className="py-2.5 pr-3 text-right">Monthly Savings</th>
                    <th className="py-2.5 pr-3 text-right">Annual Savings</th>
                    <th className="py-2.5 text-right">Share</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {optimization.breakdown.map((item) => (
                    <tr key={item.strategy}>
                      <td className="py-2.5 pr-3">
                        <div className="flex items-center gap-2">
                          <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-[11px] font-semibold text-neutral-700">
                            {item.step}
                          </span>
                          <span className="font-medium text-neutral-900">
                            {item.label}
                          </span>
                        </div>
                      </td>
                      <td className="py-2.5 pr-3 text-right font-mono font-medium text-emerald-700">
                        {item.monthlySavings > 0.01
                          ? `-${formatUsd(item.monthlySavings)}`
                          : "$0.00"}
                      </td>
                      <td className="py-2.5 pr-3 text-right font-mono text-neutral-700">
                        {item.annualSavings > 0.01
                          ? `-${formatUsd(item.annualSavings)}`
                          : "$0.00"}
                      </td>
                      <td className="py-2.5 text-right font-mono text-xs text-neutral-500">
                        {item.shareOfSavingsPct.toFixed(1)}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <div className="rounded-lg border border-neutral-200 bg-neutral-50/70 p-3.5 text-xs text-neutral-600">
          <div className="flex items-center gap-1.5 font-semibold text-neutral-800">
            <Info className="h-3.5 w-3.5 text-neutral-500" />
            Calculation Order
          </div>
          <ul className="mt-1.5 space-y-1 pl-5 list-disc">
            {optimization.documentedOrder.map((stepText) => (
              <li key={stepText}>{stepText}</li>
            ))}
          </ul>
        </div>
      </CardContent>
    </Card>
  );
}
