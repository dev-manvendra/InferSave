import { z } from "zod";
import { generateJson, LLMClientError } from "@/lib/ai/llmClient";
import { recordIntakeSpend } from "@/lib/rate-limit/limiter";
import { workloadLineSchema } from "../schemas/workloadSchema";
import type { WorkloadLineItem } from "../types";
import { normalizeWorkloadLines } from "../utils/normalizeWorkload";

const WORKLOAD_EXTRACTION_SYSTEM_PROMPT = `You are InferSave's workload extraction assistant. Your job is to convert a user's plain-English description of their LLM usage into a strict JSON object containing an array of structured workload lines.

Rules:
1. Never invent or fabricate missing numbers.
   - If the user does not state or clearly imply monthlyRequests, avgInputTokens, avgOutputTokens, repeatedPrefixPct, or batchEligiblePct, set that field to null and include its exact field name in missingFields.
   - Missing token counts MUST remain null until the user supplies or confirms them.
   - A field set to null MUST be listed in missingFields and MUST NOT be listed in inferredFields.
2. Handle multiple workloads separately.
   - If the description mentions multiple distinct features, endpoints, model tiers, or background jobs, create a separate object in lines for each workload.
3. Track provenance and confidence.
   - inferredFields: list fields whose value was reasonably inferred from context rather than stated literally.
   - missingFields: list fields left null.
   - confidence: "high", "medium", or "low".
   - clarifications: short actionable questions for any missing or ambiguous fields.
4. Allowed enum values:
   - provider: "openai" | "anthropic" | "google" | "open_weight"
   - taskType: "chat" | "rag" | "summarization" | "classification" | "extraction" | "code_generation" | "evaluation"
   - qualityRequirement: "frontier" | "balanced" | "fast_economical"
5. Output ONLY valid JSON matching:
{
  "lines": [
    {
      "id": "line-1",
      "name": "Short descriptive workload name",
      "provider": "openai | anthropic | google | open_weight",
      "model": "canonical model id",
      "monthlyRequests": number | null,
      "avgInputTokens": number | null,
      "avgOutputTokens": number | null,
      "taskType": "chat | rag | summarization | classification | extraction | code_generation | evaluation",
      "qualityRequirement": "frontier | balanced | fast_economical",
      "repeatedPrefixPct": number | null,
      "batchEligiblePct": number | null,
      "inferredFields": string[],
      "missingFields": string[],
      "confidence": "high" | "medium" | "low",
      "clarifications": string[]
    }
  ]
}`;

const rawIntakeResponseSchema = z.object({
  lines: z.array(z.record(z.string(), z.unknown())).min(1),
});

const validatedIntakeResponseSchema = z.object({
  lines: z.array(workloadLineSchema).min(1),
});

export interface ExtractWorkloadResult {
  lines: WorkloadLineItem[];
  model: string;
}

export async function extractWorkloadFromDescription(
  description: string
): Promise<ExtractWorkloadResult> {
  const { data, model, usage } = await generateJson({
    systemInstruction: WORKLOAD_EXTRACTION_SYSTEM_PROMPT,
    prompt: `Extract structured LLM workload lines from this description:\n\n${description}`,
    temperature: 0.1,
    maxOutputTokens: 2048,
    schema: rawIntakeResponseSchema,
  });

  recordIntakeSpend(usage);

  const normalized = normalizeWorkloadLines(data.lines);
  const validated = validatedIntakeResponseSchema.safeParse({
    lines: normalized,
  });

  if (!validated.success) {
    throw new LLMClientError(
      "Extracted workload data failed schema validation.",
      "INVALID_RESPONSE",
      502
    );
  }

  return {
    lines: validated.data.lines,
    model,
  };
}
