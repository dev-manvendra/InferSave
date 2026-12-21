import type { WorkloadLineItem } from "../types";

const SUBMITTED_STORAGE_KEY = "infersafe:submitted-workload:v1";

export interface SubmittedWorkloadRecord {
  submissionId: string;
  submittedAt: string;
  lines: WorkloadLineItem[];
}

export const EXAMPLE_WORKLOAD_LINES: WorkloadLineItem[] = [
  {
    id: "example-support-copilot",
    name: "Customer Support Copilot",
    provider: "openai",
    model: "gpt-6.2-sol",
    monthlyRequests: 450_000,
    avgInputTokens: 1_800,
    avgOutputTokens: 400,
    taskType: "chat",
    qualityRequirement: "balanced",
    repeatedPrefixPct: 75,
    batchEligiblePct: 0,
    inferredFields: [],
    missingFields: [],
    confidence: "high",
    clarifications: [],
  },
  {
    id: "example-ticket-tagging",
    name: "Nightly Ticket Tagging & Summary",
    provider: "anthropic",
    model: "claude-sonnet-5-5",
    monthlyRequests: 120_000,
    avgInputTokens: 2_000,
    avgOutputTokens: 250,
    taskType: "summarization",
    qualityRequirement: "balanced",
    repeatedPrefixPct: 30,
    batchEligiblePct: 100,
    inferredFields: [],
    missingFields: [],
    confidence: "high",
    clarifications: [],
  },
  {
    id: "example-rag-classifier",
    name: "Intent & Routing Classifier",
    provider: "google",
    model: "gemini-3.5-flash-lite",
    monthlyRequests: 800_000,
    avgInputTokens: 600,
    avgOutputTokens: 80,
    taskType: "classification",
    qualityRequirement: "fast_economical",
    repeatedPrefixPct: 50,
    batchEligiblePct: 20,
    inferredFields: [],
    missingFields: [],
    confidence: "high",
    clarifications: [],
  },
];

export function saveSubmittedWorkload(lines: WorkloadLineItem[]): void {
  if (typeof window === "undefined") return;

  const record: SubmittedWorkloadRecord = {
    submissionId: crypto.randomUUID(),
    submittedAt: new Date().toISOString(),
    lines,
  };

  try {
    window.localStorage.setItem(
      SUBMITTED_STORAGE_KEY,
      JSON.stringify(record)
    );
  } catch {
    // Ignore storage quota/availability errors.
  }
}

export function loadSubmittedWorkload(): SubmittedWorkloadRecord | null {
  if (typeof window === "undefined") return null;

  try {
    const raw = window.localStorage.getItem(SUBMITTED_STORAGE_KEY);
    if (!raw) return null;

    const parsed: unknown = JSON.parse(raw);

    if (!parsed || typeof parsed !== "object") {
      return null;
    }

    const existing = parsed as Partial<SubmittedWorkloadRecord>;

    if (!Array.isArray(existing.lines)) {
      return null;
    }

    const record: SubmittedWorkloadRecord = {
      submissionId:
        typeof existing.submissionId === "string"
          ? existing.submissionId
          : crypto.randomUUID(),
      submittedAt:
        typeof existing.submittedAt === "string"
          ? existing.submittedAt
          : new Date().toISOString(),
      lines: existing.lines,
    };

    // Migrate older records that don't have a submission ID.
    window.localStorage.setItem(
      SUBMITTED_STORAGE_KEY,
      JSON.stringify(record)
    );

    return record;
  } catch {
    return null;
  }
}

export function clearSubmittedWorkload(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(SUBMITTED_STORAGE_KEY);
  } catch {
    // Ignore storage errors.
  }
}
