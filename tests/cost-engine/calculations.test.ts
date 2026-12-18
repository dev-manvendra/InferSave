import assert from "node:assert/strict";
import test from "node:test";
import {
    calculateCostPerRequest,
    calculateInputTokenCost,
    calculateMonthlyCostMetrics,
    calculateMonthlyInputTokens,
    calculateMonthlyOutputTokens,
    calculateOutputTokenCost,
    calculateTotalMonthlyCost,
    calculateTotalMonthlyTokens,
} from "../../src/features/cost-engine/calculations.ts";

test("token consumption calculations are deterministic", () => {
    assert.equal(calculateMonthlyInputTokens(100_000, 1_500), 150_000_000);
    assert.equal(calculateMonthlyOutputTokens(100_000, 400), 40_000_000);
    assert.equal(calculateTotalMonthlyTokens(100_000, 1_500, 400), 190_000_000);
});

test("input, output, total monthly cost, and cost per request follow exact formula", () => {
    // 100,000 requests * 1,500 input tokens * $2.50 / 1M = $375.00
    const inputCost = calculateInputTokenCost(100_000, 1_500, 2.5);
    assert.equal(inputCost, 375);

    // 100,000 requests * 400 output tokens * $10.00 / 1M = $400.00
    const outputCost = calculateOutputTokenCost(100_000, 400, 10);
    assert.equal(outputCost, 400);

    const totalCost = calculateTotalMonthlyCost(inputCost, outputCost);
    assert.equal(totalCost, 775);

    const perRequest = calculateCostPerRequest(totalCost, 100_000);
    assert.equal(perRequest, 0.00775);
});

test("calculateMonthlyCostMetrics returns all metrics together", () => {
    const metrics = calculateMonthlyCostMetrics({
        monthlyRequests: 250_000,
        avgInputTokens: 2_000,
        avgOutputTokens: 500,
        inputPricePer1M: 3,
        outputPricePer1M: 15,
    });

    assert.deepEqual(metrics, {
        monthlyInputTokens: 500_000_000,
        monthlyOutputTokens: 125_000_000,
        totalMonthlyTokens: 625_000_000,
        inputCost: 1_500,
        outputCost: 1_875,
        totalMonthlyCost: 3_375,
        costPerRequest: 0.0135,
    });
});

test("handles zero requests without dividing by zero", () => {
    assert.equal(calculateCostPerRequest(0, 0), 0);
    assert.deepEqual(
        calculateMonthlyCostMetrics({
            monthlyRequests: 0,
            avgInputTokens: 1_000,
            avgOutputTokens: 500,
            inputPricePer1M: 2.5,
            outputPricePer1M: 10,
        }),
        {
            monthlyInputTokens: 0,
            monthlyOutputTokens: 0,
            totalMonthlyTokens: 0,
            inputCost: 0,
            outputCost: 0,
            totalMonthlyCost: 0,
            costPerRequest: 0,
        }
    );
});

test("rejects negative or non-finite inputs", () => {
    assert.throws(() => calculateMonthlyInputTokens(-1, 100), RangeError);
    assert.throws(() => calculateOutputTokenCost(100, 50, -0.5), RangeError);
    assert.throws(() => calculateInputTokenCost(Number.NaN, 100, 1), RangeError);
});
