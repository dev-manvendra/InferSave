import { z } from "zod";
import type { WorkloadDraft, WorkloadLineItem } from "../types";

export const workloadLineSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1, "Workload name is required."),
  provider: z.enum(["openai", "anthropic", "google", "open_weight"]),
  model: z.string().min(1, "Select a model."),
  monthlyRequests: z
    .number()
    .int("Must be a whole number.")
    .min(1, "Must be at least 1."),
  avgInputTokens: z
    .number()
    .int("Must be a whole number.")
    .min(1, "Must be at least 1."),
  avgOutputTokens: z
    .number()
    .int("Must be a whole number.")
    .min(0, "Cannot be negative."),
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
  repeatedPrefixPct: z
    .number()
    .min(0, "Must be 0–100%.")
    .max(100, "Must be 0–100%."),
  batchEligiblePct: z
    .number()
    .min(0, "Must be 0–100%.")
    .max(100, "Must be 0–100%."),
});

export const workloadDraftSchema = z.object({
  description: z.string(),
  lines: z
    .array(workloadLineSchema)
    .min(1, "Add at least one workload line before calculating."),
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
