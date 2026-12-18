"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { formatUsd } from "@/features/cost-engine/currency";
import type { PricedWorkloadLineResult } from "@/features/cost-engine/types";

export interface CostBreakdownChartsProps {
  pricedLines: PricedWorkloadLineResult[];
}

export function CostBreakdownCharts({ pricedLines }: CostBreakdownChartsProps) {
  if (pricedLines.length === 0) {
    return null;
  }

  const workloadChartData = pricedLines.map((line) => ({
    name: line.name.length > 18 ? `${line.name.slice(0, 18)}…` : line.name,
    inputCost: Number(line.metrics.inputCost.toFixed(2)),
    outputCost: Number(line.metrics.outputCost.toFixed(2)),
  }));

  const byModelMap = new Map<
    string,
    { label: string; inputCost: number; outputCost: number }
  >();
  for (const line of pricedLines) {
    const key = `${line.matchedModel.providerName} · ${line.matchedModel.pricing.displayName}`;
    const existing = byModelMap.get(key) ?? {
      label:
        line.matchedModel.pricing.displayName.length > 18
          ? `${line.matchedModel.pricing.displayName.slice(0, 18)}…`
          : line.matchedModel.pricing.displayName,
      inputCost: 0,
      outputCost: 0,
    };
    existing.inputCost += line.metrics.inputCost;
    existing.outputCost += line.metrics.outputCost;
    byModelMap.set(key, existing);
  }

  const modelChartData = Array.from(byModelMap.values()).map((entry) => ({
    name: entry.label,
    inputCost: Number(entry.inputCost.toFixed(2)),
    outputCost: Number(entry.outputCost.toFixed(2)),
  }));

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <Card padding="lg">
        <CardHeader>
          <CardTitle>Monthly Spend by Workload</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={workloadChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e5e5" />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 12, fill: "#525252" }}
                />
                <YAxis
                  tick={{ fontSize: 12, fill: "#525252" }}
                  tickFormatter={(value: number) => `$${value}`}
                />
                <Tooltip
                  formatter={(value) => formatUsd(Number(value ?? 0))}
                />
                <Legend />
                <Bar
                  dataKey="inputCost"
                  name="Input Cost"
                  stackId="a"
                  fill="#059669"
                  radius={[0, 0, 0, 0]}
                />
                <Bar
                  dataKey="outputCost"
                  name="Output Cost"
                  stackId="a"
                  fill="#171717"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      <Card padding="lg">
        <CardHeader>
          <CardTitle>Monthly Spend by Model</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={modelChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e5e5" />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 12, fill: "#525252" }}
                />
                <YAxis
                  tick={{ fontSize: 12, fill: "#525252" }}
                  tickFormatter={(value: number) => `$${value}`}
                />
                <Tooltip
                  formatter={(value) => formatUsd(Number(value ?? 0))}
                />
                <Legend />
                <Bar
                  dataKey="inputCost"
                  name="Input Cost"
                  stackId="a"
                  fill="#059669"
                  radius={[0, 0, 0, 0]}
                />
                <Bar
                  dataKey="outputCost"
                  name="Output Cost"
                  stackId="a"
                  fill="#171717"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
