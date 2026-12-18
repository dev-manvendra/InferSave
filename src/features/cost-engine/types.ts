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
