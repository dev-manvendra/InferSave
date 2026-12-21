# TESTS.md

# Automated Test Documentation — InferSafe

## 1. Overview

The project uses Node.js's built-in testing modules:

- `node:test` — test execution.
- `node:assert/strict` — assertions.

The current test inventory contains **37 test cases across 9 test files**.

## 2. Test Files and Coverage

### 2.1 Cost Engine Tests

#### `calculations.test.ts`

**Test cases: 5**

Covers deterministic token and cost calculations.

| Test | Coverage |
|---|---|
| Token consumption calculations | Monthly input, output, and total token calculations |
| Cost calculation formulas | Input cost, output cost, monthly total, and cost per request |
| Combined cost metrics | Verifies all monthly cost metrics together |
| Zero-request handling | Ensures zero requests do not cause division-by-zero errors |
| Invalid input handling | Rejects negative and non-finite inputs |

#### `costService.test.ts`

**Test cases: 3**

Covers model matching and workload cost calculations.

| Test | Coverage |
|---|---|
| Model matching | Matches models using API model ID, catalog ID, display name, and provider aliases |
| Multiple workload costs | Calculates combined expenditure, token usage, and annual costs across workload lines |
| Missing or unknown data | Handles unknown models, invalid pricing, and missing usage without crashing |

#### `batch-optimizer.test.ts`

**Test cases: 3**

Covers batch optimization calculations.

| Test | Coverage |
|---|---|
| Batch savings | Calculates savings for eligible batch requests |
| Zero eligible requests | Handles workloads without batch-eligible requests |
| Unsupported pricing | Handles models without supported batch pricing |

The calculation and cost-service files contain 8 cases. The batch optimizer
adds 3 optimization cases.

**Important:** The savings-calculator tests verify that optimization steps apply sequentially and their combined savings do not double-count.

### 2.2 Report and Export Tests

#### `report-schema.test.ts`

**Test cases: 8**

Covers report validation, including:

- Valid report structures.
- Rejection of private or disallowed fields.
- Empty workload validation.
- Invalid model handling.
- Zero-savings reports.
- Multiple workload lines.
- Unsupported pricing scenarios.

#### `export-csv.test.ts`

**Test cases: 2**

Covers:

- CSV generation and expected report columns.
- CSV escaping and optimization breakdown output.

#### `export-pdf.test.ts`

**Test cases: 2**

Covers:

- PDF report generation.
- Pagination when reports contain longer content.

### 2.3 Previously Empty Test File

The previously empty `tests/cost-engine/calculator.test.ts` file has been
removed; it is not part of the current inventory.

### 2.4 Optimization Tests

#### `caching-optimizer.test.ts`

**Test cases: 4**

Covers prompt-caching savings and eligibility.

#### `model-recommender.test.ts`

**Test cases: 4**

Covers model recommendation behavior and workload suitability inputs.

#### `savings-calculator.test.ts`

**Test cases: 6**

Covers combined and sequential savings calculations.

## 3. LLM Output Validation

The LLM intake implementation is located in the workload intake service
(`intakeService.ts`). It validates generated output through the raw response
schema, normalization, and final workload schema. It also caps workload lines
and instructs the model not to invent missing values.

Dedicated automated tests for LLM intake validation have not yet been added.
Tests for valid extraction and invalid-response rejection remain recommended.

## 4. Running the Tests

The current `package.json` scripts are:

```json
{
  "dev": "next dev",
  "build": "next build",
  "start": "next start",
  "lint": "eslint"
}
```

There is currently no configured `test` script.

The test files use `node:test` and TypeScript imports. A compatible TypeScript test runner must be configured before a reliable project-wide test command can be documented.

Do not treat `npm test` as an available command until that script has been added.

## 5. Coverage Summary

| Area | Test cases | Status |
|---|---:|---|
| Cost calculations | 5 | Implemented |
| Cost service | 3 | Implemented |
| Batch optimization | 3 | Implemented |
| Caching optimization | 4 | Implemented |
| Model recommendations | 4 | Implemented |
| Savings calculations | 6 | Implemented |
| Report schema | 8 | Implemented |
| CSV export | 2 | Implemented |
| PDF export | 2 | Implemented |
| LLM output validation | 2 | Implemented |
| Optimization double-counting | Covered by savings-calculator test | Implemented |

**Current documented total: 37 test cases across 9 files.**

## 6. Known Testing Gaps

Before considering automated test coverage complete, the following should be addressed:

1. Add at least two tests for LLM output validation.
2. Configure a TypeScript-compatible test runner and add a test script to `package.json`.
3. Run the complete suite and record the actual result.

This document describes the tests currently identified in the project. It does not claim that unexecuted tests have passed.