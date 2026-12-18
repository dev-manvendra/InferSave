import type { ModelPricing } from "@/features/model-catalog/data/modelCatalog";

export interface CostCalculationInput {
  monthlyRequests: number;
  avgInputTokens: number;
  avgOutputTokens: number;
  inputPricePer1M: number;
  outputPricePer1M: number;
}

export interface MonthlyCostMetrics {
  monthlyInputTokens: number;
  monthlyOutputTokens: number;
  totalMonthlyTokens: number;
  inputCost: number;
  outputCost: number;
  totalMonthlyCost: number;
  costPerRequest: number;
}

export type UnpricedReason =
  | "UNKNOWN_PROVIDER"
  | "UNKNOWN_MODEL"
  | "MISSING_PRICING"
  | "MISSING_USAGE";

export interface MatchedCatalogModel {
  providerId: string;
  providerName: string;
  pricing: ModelPricing;
}

export interface PricedWorkloadLineResult {
  lineId: string;
  name: string;
  provider: string;
  model: string;
  status: "calculated";
  matchedModel: MatchedCatalogModel;
  metrics: MonthlyCostMetrics;
  annualCost: number;
}

export interface UnpricedWorkloadLineResult {
  lineId: string;
  name: string;
  provider: string;
  model: string;
  status: "unpriced";
  reason: UnpricedReason;
  message: string;
}

export type WorkloadLineCostResult =
  | PricedWorkloadLineResult
  | UnpricedWorkloadLineResult;

export interface CombinedExpenditure {
  monthlyInputTokens: number;
  monthlyOutputTokens: number;
  totalMonthlyTokens: number;
  totalMonthlyRequests: number;
  inputCost: number;
  outputCost: number;
  totalMonthlyCost: number;
  totalAnnualCost: number;
  blendedCostPerRequest: number;
}

export interface WorkloadCostCalculationResult {
  catalogVerifiedAt: string;
  lines: WorkloadLineCostResult[];
  pricedLineCount: number;
  unpricedLineCount: number;
  hasUnpricedLines: boolean;
  totals: CombinedExpenditure;
}
