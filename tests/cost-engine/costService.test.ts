import assert from "node:assert/strict";
import test from "node:test";
import type { ProviderCatalog } from "../../src/features/model-catalog/data/modelCatalog.ts";
import type { WorkloadLineItem } from "../../src/features/workload/types.ts";
import {
    calculateWorkloadCosts,
    matchCatalogModel,
} from "../../src/features/cost-engine/costService.ts";

function makeLine(overrides: Partial<WorkloadLineItem> = {}): WorkloadLineItem {
    return {
        id: "line-1",
        name: "Support Copilot",
        provider: "openai",
        model: "gpt-6.2-sol",
        monthlyRequests: 100_000,
        avgInputTokens: 1_000,
        avgOutputTokens: 500,
        taskType: "chat",
        qualityRequirement: "balanced",
        repeatedPrefixPct: 40,
        batchEligiblePct: 0,
        inferredFields: [],
        missingFields: [],
        confidence: "high",
        clarifications: [],
        ...overrides,
    };
}

test("matchCatalogModel matches by apiModelId, id, displayName, and provider alias", () => {
    const openai = matchCatalogModel("openai", "gpt-6.2-sol");
    assert.equal(openai.match?.pricing.id, "openai-gpt-6.2-sol");
    assert.equal(openai.match?.pricing.input, 2.0);

    const googleAlias = matchCatalogModel("google", "Gemini 3.5 Flash-Lite");
    assert.equal(googleAlias.match?.providerId, "google-gemini");
    assert.equal(googleAlias.match?.pricing.apiModelId, "gemini-3.5-flash-lite");

    const openWeightAlias = matchCatalogModel("open_weight", "deepseek-flash");
    assert.equal(openWeightAlias.match?.providerId, "deepseek");
});

test("calculateWorkloadCosts calculates single and combined expenditure across lines", () => {
    const result = calculateWorkloadCosts([

        makeLine({
            id: "l1",
            name: "Chat",
            provider: "openai",
            model: "gpt-6.2-sol",
            monthlyRequests: 100_000,
            avgInputTokens: 1_000,
            avgOutputTokens: 500,
        }),

        makeLine({
            id: "l2",
            name: "Classifier",
            provider: "google",
            model: "gemini-3.5-flash-lite",
            monthlyRequests: 200_000,
            avgInputTokens: 2_000,
            avgOutputTokens: 200,
        }),
    ]);

    assert.equal(result.pricedLineCount, 2);
    assert.equal(result.unpricedLineCount, 0);
    assert.equal(result.hasUnpricedLines, false);

    assert.equal(result.totals.inputCost, 320);
    assert.equal(result.totals.outputCost, 600);
    assert.equal(result.totals.totalMonthlyCost, 920);
    assert.equal(result.totals.totalAnnualCost, 11_040);
    assert.equal(result.totals.totalMonthlyRequests, 300_000);
    assert.equal(result.totals.monthlyInputTokens, 500_000_000);
    assert.equal(result.totals.monthlyOutputTokens, 90_000_000);
    assert.equal(result.totals.totalMonthlyTokens, 590_000_000);
});

test("handles unknown models, missing pricing, and missing usage without crashing", () => {
    const customCatalog: ProviderCatalog[] = [
        {
            id: "openai",
            name: "OpenAI",
            sourceUrl: "https://example.com",
            models: [
                {
                    id: "broken-model",
                    displayName: "Broken Model",
                    apiModelId: "broken-model",
                    input: Number.NaN,
                    output: 10,
                    cachedInput: null,
                    cacheWrite5m: null,
                    cacheWrite1h: null,
                    batchInput: null,
                    batchOutput: null,
                    status: "active",
                    notes: "",
                    catalogRole: "representative",
                    catalogRoleBasis: "",
                    catalogRoleSourceUrl: "",
                },
            ],
        },
    ];

    const result = calculateWorkloadCosts(
        [
            makeLine({ id: "unknown-1", model: "nonexistent-model" }),
            makeLine({ id: "missing-price", model: "broken-model" }),
            makeLine({
                id: "missing-tokens",
                avgInputTokens: null,
                missingFields: ["avgInputTokens"],
            }),
        ],
        customCatalog
    );

    assert.equal(result.pricedLineCount, 0);
    assert.equal(result.unpricedLineCount, 3);
    assert.equal(result.hasUnpricedLines, true);
    assert.equal(result.totals.totalMonthlyCost, 0);

    assert.equal(result.lines[0].status, "unpriced");
    if (result.lines[0].status === "unpriced") {
        assert.equal(result.lines[0].reason, "UNKNOWN_MODEL");
    }
    if (result.lines[1].status === "unpriced") {
        assert.equal(result.lines[1].reason, "MISSING_PRICING");
    }
    if (result.lines[2].status === "unpriced") {
        assert.equal(result.lines[2].reason, "MISSING_USAGE");
    }
});
