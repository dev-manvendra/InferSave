import { z } from "zod";
import {
  MAX_MONTHLY_REQUESTS,
  MAX_TOKENS_PER_REQUEST,
  MAX_WORKLOAD_CLARIFICATION_LENGTH,
  MAX_WORKLOAD_CLARIFICATIONS,
  MAX_WORKLOAD_DESCRIPTION_LENGTH,
  MAX_WORKLOAD_ID_LENGTH,
  MAX_WORKLOAD_LINE_COUNT,
  MAX_WORKLOAD_MODEL_LENGTH,
  MAX_WORKLOAD_NAME_LENGTH,
} from "../constants";
import type { WorkloadDraft, WorkloadLineField, WorkloadLineItem } from "../types";

export const workloadLineFieldSchema = z.enum([
  "provider",
  "model",
  "monthlyRequests",
  "avgInputTokens",
  "avgOutputTokens",
  "taskType",
  "qualityRequirement",
  "repeatedPrefixPct",
  "batchEligiblePct",
]);

export const extractionConfidenceSchema = z.enum(["high", "medium", "low"]);

const nullableWholeNumber = (
  minValue: number,
  maxValue: number,
  label: string
) =>
  z
    .number()
    .int(`${label} must be a whole number.`)
    .min(minValue, `${label} must be at least ${minValue}.`)
    .max(maxValue, `${label} must be ${maxValue.toLocaleString()} or fewer.`)
    .nullable();

const nullablePercentage = (label: string) =>
  z
    .number()
    .min(0, `${label} must be 0–100%.`)
    .max(100, `${label} must be 0–100%.`)
    .nullable();

/**
 * Schema for an extracted or in-progress workload line.
 * Missing numeric values (such as token counts) remain `null` and are tracked
 * in `missingFields` until the user explicitly supplies or confirms them.
 */
export const workloadLineSchema = z
  .object({
    id: z.string().min(1).max(MAX_WORKLOAD_ID_LENGTH),
    name: z
      .string()
      .trim()
      .min(1, "Workload name is required.")
      .max(MAX_WORKLOAD_NAME_LENGTH),
    provider: z.enum(["openai", "anthropic", "google", "open_weight"]),
    model: z
      .string()
      .min(1, "Select a model.")
      .max(MAX_WORKLOAD_MODEL_LENGTH),
    monthlyRequests: nullableWholeNumber(
      1,
      MAX_MONTHLY_REQUESTS,
      "Requests per month"
    ),
    avgInputTokens: nullableWholeNumber(
      1,
      MAX_TOKENS_PER_REQUEST,
      "Average input tokens"
    ),
    avgOutputTokens: nullableWholeNumber(
      0,
      MAX_TOKENS_PER_REQUEST,
      "Average output tokens"
    ),
    taskType: z.enum([
      "chat",
      "rag",
      "summarization",
      "classification",
      "extraction",
      "code_generation",
      "evaluation",
    ]),
    qualityRequirement: z.enum(["frontier", "balanced", "fast_economical"]),
    repeatedPrefixPct: nullablePercentage("Repeated input prefix"),
    batchEligiblePct: nullablePercentage("Batch-eligible requests"),
    inferredFields: z.array(workloadLineFieldSchema).max(9).default([]),
    missingFields: z.array(workloadLineFieldSchema).max(9).default([]),
    confidence: extractionConfidenceSchema.default("high"),
    clarifications: z
      .array(
        z
          .string()
          .trim()
          .min(1)
          .max(MAX_WORKLOAD_CLARIFICATION_LENGTH)
      )
      .max(MAX_WORKLOAD_CLARIFICATIONS)
      .default([]),
  })
  .superRefine((line, ctx) => {
    const nullableNumericFields: Array<{
      key: WorkloadLineField;
      value: number | null;
    }> = [
      { key: "monthlyRequests", value: line.monthlyRequests },
      { key: "avgInputTokens", value: line.avgInputTokens },
      { key: "avgOutputTokens", value: line.avgOutputTokens },
      { key: "repeatedPrefixPct", value: line.repeatedPrefixPct },
      { key: "batchEligiblePct", value: line.batchEligiblePct },
    ];

    for (const { key, value } of nullableNumericFields) {
      if (value === null && !line.missingFields.includes(key)) {
        ctx.addIssue({
          code: "custom",
          path: ["missingFields"],
          message: `Missing field "${key}" must be recorded in missingFields.`,
        });
      }
      if (value === null && line.inferredFields.includes(key)) {
        ctx.addIssue({
          code: "custom",
          path: ["inferredFields"],
          message: `Missing field "${key}" cannot also be marked as inferred.`,
        });
      }
    }
  });

/**
 * Strict schema required before running the deterministic cost engine.
 * Rejects any line with missing token counts, request volume, or percentages.
 */
export const confirmedWorkloadLineSchema = workloadLineSchema.safeExtend({
  monthlyRequests: z
    .number({ error: "Monthly request volume is required." })
    .int("Must be a whole number.")
    .min(1, "Must be at least 1.")
    .max(MAX_MONTHLY_REQUESTS),
  avgInputTokens: z
    .number({ error: "Average input tokens are required." })
    .int("Must be a whole number.")
    .min(1, "Must be at least 1.")
    .max(MAX_TOKENS_PER_REQUEST),
  avgOutputTokens: z
    .number({ error: "Average output tokens are required." })
    .int("Must be a whole number.")
    .min(0, "Cannot be negative.")
    .max(MAX_TOKENS_PER_REQUEST),
  repeatedPrefixPct: z
    .number({ error: "Repeated input prefix percentage is required." })
    .min(0, "Must be 0–100%.")
    .max(100, "Must be 0–100%."),
  batchEligiblePct: z
    .number({ error: "Batch-eligible request percentage is required." })
    .min(0, "Must be 0–100%.")
    .max(100, "Must be 0–100%."),
});

export const workloadDraftSchema = z.object({
  description: z.string().max(MAX_WORKLOAD_DESCRIPTION_LENGTH),
  lines: z
    .array(confirmedWorkloadLineSchema)
    .min(1, "Add at least one workload line before calculating.")
    .max(MAX_WORKLOAD_LINE_COUNT, `A maximum of ${MAX_WORKLOAD_LINE_COUNT} workload lines is allowed.`),
});

export type LineFieldErrors = Partial<Record<keyof WorkloadLineItem, string>>;

export interface WorkloadValidationResult {
  valid: boolean;
  errors: string[];
  lineErrors: Record<string, LineFieldErrors>;
}

export function validateWorkloadDraft(
  draft: WorkloadDraft
): WorkloadValidationResult {
  const parsed = workloadDraftSchema.safeParse(draft);
  if (parsed.success) {
    return { valid: true, errors: [], lineErrors: {} };
  }

  const errors: string[] = [];
  const lineErrors: Record<string, LineFieldErrors> = {};

  for (const issue of parsed.error.issues) {
    if (issue.path[0] === "lines" && typeof issue.path[1] === "number") {
      const lineIndex = issue.path[1];
      const line = draft.lines[lineIndex];
      const field = issue.path[2] as keyof WorkloadLineItem | undefined;

      if (line && field) {
        lineErrors[line.id] = {
          ...lineErrors[line.id],
          [field]: issue.message,
        };
      }
      errors.push(`Line ${lineIndex + 1}: ${issue.message}`);
    } else {
      errors.push(issue.message);
    }
  }

  return { valid: false, errors, lineErrors };
}
