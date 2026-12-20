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
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { formatUsd } from "@/features/cost-engine/currency";
import type { WorkloadOptimizationSummary } from "@/optimization/types/optimization";

export interface OptimizationChartsProps {
  optimization: WorkloadOptimizationSummary;
}

function truncateLabel(value: string, max = 16): string {
  return value.length > max ? `${value.slice(0, max)}…` : value;
}

export function OptimizationCharts({ optimization }: OptimizationChartsProps) {
  const pricedLines = optimization.lines.filter(
    (line) => line.baselineMonthlyCost > 0
  );

  if (pricedLines.length === 0) {
    return null;
  }

  const currentVsOptimizedData = [
    {
      name: "Total Monthly",
      currentCost: Number(optimization.currentMonthlyCost.toFixed(2)),
      optimizedCost: Number(optimization.optimizedMonthlyCost.toFixed(2)),
    },
    ...pricedLines.map((line) => ({
      name: truncateLabel(line.lineName),
      currentCost: Number(line.baselineMonthlyCost.toFixed(2)),
      optimizedCost: Number(line.optimizedMonthlyCost.toFixed(2)),
    })),
  ];

  const modelComparisonData = pricedLines.map((line) => {
    const topAlt = line.modelRecommendations.alternatives[0];
    return {
      name: truncateLabel(line.lineName),
      currentModel: Number(line.baselineMonthlyCost.toFixed(2)),
      recommendedModel: Number(
        (topAlt
          ? topAlt.recommendedModel.monthlyCost
          : line.baselineMonthlyCost
        ).toFixed(2)
      ),
      currentLabel:
        line.modelRecommendations.currentModel?.displayName ?? "Current",
      recommendedLabel: topAlt
        ? topAlt.recommendedModel.displayName
        : "Already optimal",
    };
  });

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <Card padding="lg">
        <CardHeader>
          <CardTitle>Current Cost vs. Optimized Cost</CardTitle>
          <CardDescription>
            Monthly spend before and after applying compatible optimizations.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-68 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={currentVsOptimizedData}
                margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
              >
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
                  formatter={(value, name) => [
                    formatUsd(Number(value ?? 0)),
                    name === "currentCost" ? "Current Cost" : "Optimized Cost",
                  ]}
                />
                <Legend />
                <Bar
                  dataKey="currentCost"
                  name="Current Cost"
                  fill="#737373"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="optimizedCost"
                  name="Optimized Cost"
                  fill="#059669"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      <Card padding="lg">
        <CardHeader>
          <CardTitle>Model Cost Comparison</CardTitle>
          <CardDescription>
            Current model monthly spend compared with the top recommended
            alternative.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-68 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={modelComparisonData}
                margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
              >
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
                  formatter={(value, name) => [
                    formatUsd(Number(value ?? 0)),
                    name === "currentModel"
                      ? "Current Model"
                      : "Recommended Model",
                  ]}
                />
                <Legend />
                <Bar
                  dataKey="currentModel"
                  name="Current Model"
                  fill="#171717"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="recommendedModel"
                  name="Recommended Model"
                  fill="#0284c7"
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
