import type { CostCalculationInput, MonthlyCostMetrics } from "./types";

const TOKENS_PER_MILLION = 1_000_000;

function assertNonNegativeFinite(value: number, name: string): void {
  if (!Number.isFinite(value) || value < 0) {
    throw new RangeError(`${name} must be a non-negative finite number.`);
  }
}

export function calculateMonthlyInputTokens(
  monthlyRequests: number,
  avgInputTokens: number
): number {
  assertNonNegativeFinite(monthlyRequests, "monthlyRequests");
  assertNonNegativeFinite(avgInputTokens, "avgInputTokens");
  return monthlyRequests * avgInputTokens;
}

export function calculateMonthlyOutputTokens(
  monthlyRequests: number,
  avgOutputTokens: number
): number {
  assertNonNegativeFinite(monthlyRequests, "monthlyRequests");
  assertNonNegativeFinite(avgOutputTokens, "avgOutputTokens");
  return monthlyRequests * avgOutputTokens;
}

export function calculateTotalMonthlyTokens(
  monthlyRequests: number,
  avgInputTokens: number,
  avgOutputTokens: number
): number {
  return (
    calculateMonthlyInputTokens(monthlyRequests, avgInputTokens) +
    calculateMonthlyOutputTokens(monthlyRequests, avgOutputTokens)
  );
}

export function calculateInputTokenCost(
  monthlyRequests: number,
  avgInputTokens: number,
  inputPricePer1M: number
): number {
  assertNonNegativeFinite(inputPricePer1M, "inputPricePer1M");
  const monthlyInputTokens = calculateMonthlyInputTokens(
    monthlyRequests,
    avgInputTokens
  );
  return (monthlyInputTokens * inputPricePer1M) / TOKENS_PER_MILLION;
}

export function calculateOutputTokenCost(
  monthlyRequests: number,
  avgOutputTokens: number,
  outputPricePer1M: number
): number {
  assertNonNegativeFinite(outputPricePer1M, "outputPricePer1M");
  const monthlyOutputTokens = calculateMonthlyOutputTokens(
    monthlyRequests,
    avgOutputTokens
  );
  return (monthlyOutputTokens * outputPricePer1M) / TOKENS_PER_MILLION;
}

export function calculateTotalMonthlyCost(
  inputCost: number,
  outputCost: number
): number {
  assertNonNegativeFinite(inputCost, "inputCost");
  assertNonNegativeFinite(outputCost, "outputCost");
  return inputCost + outputCost;
}

export function calculateCostPerRequest(
  totalMonthlyCost: number,
  monthlyRequests: number
): number {
  assertNonNegativeFinite(totalMonthlyCost, "totalMonthlyCost");
  assertNonNegativeFinite(monthlyRequests, "monthlyRequests");
  if (monthlyRequests === 0) return 0;
  return totalMonthlyCost / monthlyRequests;
}

export function calculateMonthlyCostMetrics(
  input: CostCalculationInput
): MonthlyCostMetrics {
  const monthlyInputTokens = calculateMonthlyInputTokens(
    input.monthlyRequests,
    input.avgInputTokens
  );
  const monthlyOutputTokens = calculateMonthlyOutputTokens(
    input.monthlyRequests,
    input.avgOutputTokens
  );
  const totalMonthlyTokens = monthlyInputTokens + monthlyOutputTokens;

  const inputCost = calculateInputTokenCost(
    input.monthlyRequests,
    input.avgInputTokens,
    input.inputPricePer1M
  );
  const outputCost = calculateOutputTokenCost(
    input.monthlyRequests,
    input.avgOutputTokens,
    input.outputPricePer1M
  );
  const totalMonthlyCost = calculateTotalMonthlyCost(inputCost, outputCost);
  const costPerRequest = calculateCostPerRequest(
    totalMonthlyCost,
    input.monthlyRequests
  );

  return {
    monthlyInputTokens,
    monthlyOutputTokens,
    totalMonthlyTokens,
    inputCost,
    outputCost,
    totalMonthlyCost,
    costPerRequest,
  };
}
