import {
  MODELS_BY_PROVIDER,
  type ExtractionConfidence,
  type ProviderId,
  type QualityRequirement,
  type TaskType,
  type WorkloadLineField,
  type WorkloadLineItem,
} from "../types";

const VALID_PROVIDERS = new Set<ProviderId>([
  "openai",
  "anthropic",
  "google",
  "open_weight",
]);

const VALID_TASK_TYPES = new Set<TaskType>([
  "chat",
  "rag",
  "summarization",
  "classification",
  "extraction",
  "code_generation",
  "evaluation",
]);

const VALID_QUALITIES = new Set<QualityRequirement>([
  "frontier",
  "balanced",
  "fast_economical",
]);

const VALID_FIELDS = new Set<WorkloadLineField>([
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

function normalizeProvider(raw: unknown): ProviderId {
  if (typeof raw !== "string") return "openai";
  const cleaned = raw.trim().toLowerCase().replace(/[\s-]+/g, "_");
  if (VALID_PROVIDERS.has(cleaned as ProviderId)) {
    return cleaned as ProviderId;
  }
  if (cleaned.includes("anthropic") || cleaned.includes("claude")) {
    return "anthropic";
  }
  if (cleaned.includes("google") || cleaned.includes("gemini")) {
    return "google";
  }
  if (
    cleaned.includes("open") ||
    cleaned.includes("llama") ||
    cleaned.includes("deepseek") ||
    cleaned.includes("mistral")
  ) {
    return "open_weight";
  }
  return "openai";
}

function normalizeModel(raw: unknown, provider: ProviderId): string {
  const catalog = MODELS_BY_PROVIDER[provider];
  if (typeof raw !== "string" || !raw.trim()) {
    return catalog[0].value;
  }
  const cleaned = raw.trim().toLowerCase();
  const exact = catalog.find(
    (m) =>
      m.value.toLowerCase() === cleaned || m.label.toLowerCase() === cleaned
  );
  if (exact) return exact.value;

  const partial = catalog.find(
    (m) =>
      cleaned.includes(m.value.toLowerCase()) ||
      m.label.toLowerCase().includes(cleaned)
  );
  return partial ? partial.value : raw.trim();
}

function normalizeWholeNumber(
  raw: unknown,
  minValue: number
): number | null {
  if (raw === null || raw === undefined || raw === "") return null;
  const num = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isFinite(num)) return null;
  const rounded = Math.trunc(num);
  return rounded >= minValue ? rounded : null;
}

function normalizePercentage(raw: unknown): number | null {
  if (raw === null || raw === undefined || raw === "") return null;
  const num = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isFinite(num)) return null;
  return Math.max(0, Math.min(100, Math.round(num)));
}

function normalizeTaskType(raw: unknown): TaskType {
  if (typeof raw !== "string") return "chat";
  const cleaned = raw.trim().toLowerCase().replace(/[\s-]+/g, "_");
  return VALID_TASK_TYPES.has(cleaned as TaskType)
    ? (cleaned as TaskType)
    : "chat";
}

function normalizeQuality(raw: unknown): QualityRequirement {
  if (typeof raw !== "string") return "balanced";
  const cleaned = raw.trim().toLowerCase().replace(/[\s-]+/g, "_");
  return VALID_QUALITIES.has(cleaned as QualityRequirement)
    ? (cleaned as QualityRequirement)
    : "balanced";
}

function normalizeConfidence(raw: unknown): ExtractionConfidence {
  if (raw === "high" || raw === "medium" || raw === "low") return raw;
  return "medium";
}

function normalizeFieldList(raw: unknown): WorkloadLineField[] {
  if (!Array.isArray(raw)) return [];
  const unique = new Set<WorkloadLineField>();
  for (const item of raw) {
    if (typeof item === "string" && VALID_FIELDS.has(item as WorkloadLineField)) {
      unique.add(item as WorkloadLineField);
    }
  }
  return Array.from(unique);
}

export function normalizeWorkloadLine(
  raw: Record<string, unknown>,
  index: number
): WorkloadLineItem {
  const provider = normalizeProvider(raw.provider);
  const model = normalizeModel(raw.model, provider);

  const monthlyRequests = normalizeWholeNumber(raw.monthlyRequests, 1);
  const avgInputTokens = normalizeWholeNumber(raw.avgInputTokens, 1);
  const avgOutputTokens = normalizeWholeNumber(raw.avgOutputTokens, 0);
  const repeatedPrefixPct = normalizePercentage(raw.repeatedPrefixPct);
  const batchEligiblePct = normalizePercentage(raw.batchEligiblePct);

  const missingSet = new Set<WorkloadLineField>(
    normalizeFieldList(raw.missingFields)
  );
  const nullableFields: Array<[WorkloadLineField, number | null]> = [
    ["monthlyRequests", monthlyRequests],
    ["avgInputTokens", avgInputTokens],
    ["avgOutputTokens", avgOutputTokens],
    ["repeatedPrefixPct", repeatedPrefixPct],
    ["batchEligiblePct", batchEligiblePct],
  ];

  for (const [field, value] of nullableFields) {
    if (value === null) {
      missingSet.add(field);
    } else {
      missingSet.delete(field);
    }
  }

  const inferredFields = normalizeFieldList(raw.inferredFields).filter(
    (field) => !missingSet.has(field)
  );

  const clarifications = Array.isArray(raw.clarifications)
    ? raw.clarifications
        .filter((item): item is string => typeof item === "string")
        .map((item) => item.trim())
        .filter(Boolean)
    : [];

  const name =
    typeof raw.name === "string" && raw.name.trim()
      ? raw.name.trim()
      : `Workload ${index + 1}`;

  const id =
    typeof raw.id === "string" && raw.id.trim()
      ? raw.id.trim()
      : `extracted-${index + 1}`;

  return {
    id,
    name,
    provider,
    model,
    monthlyRequests,
    avgInputTokens,
    avgOutputTokens,
    taskType: normalizeTaskType(raw.taskType),
    qualityRequirement: normalizeQuality(raw.qualityRequirement),
    repeatedPrefixPct,
    batchEligiblePct,
    inferredFields,
    missingFields: Array.from(missingSet),
    confidence: normalizeConfidence(raw.confidence),
    clarifications,
  };
}

export function normalizeWorkloadLines(
  rawLines: Array<Record<string, unknown>>
): WorkloadLineItem[] {
  return rawLines.map((line, index) => normalizeWorkloadLine(line, index));
}
