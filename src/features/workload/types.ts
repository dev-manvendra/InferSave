export type ProviderId = "openai" | "anthropic" | "google" | "open_weight";

export type TaskType =
  | "chat"
  | "rag"
  | "summarization"
  | "classification"
  | "extraction"
  | "code_generation"
  | "evaluation";

export type QualityRequirement = "frontier" | "balanced" | "fast_economical";

export type WorkloadLineField =
  | "provider"
  | "model"
  | "monthlyRequests"
  | "avgInputTokens"
  | "avgOutputTokens"
  | "taskType"
  | "qualityRequirement"
  | "repeatedPrefixPct"
  | "batchEligiblePct";

export type ExtractionConfidence = "high" | "medium" | "low";

export interface WorkloadLineItem {
  id: string;
  name: string;
  provider: ProviderId;
  model: string;
  monthlyRequests: number | null;
  avgInputTokens: number | null;
  avgOutputTokens: number | null;
  taskType: TaskType;
  qualityRequirement: QualityRequirement;
  repeatedPrefixPct: number | null;
  batchEligiblePct: number | null;
  inferredFields: WorkloadLineField[];
  missingFields: WorkloadLineField[];
  confidence: ExtractionConfidence;
  clarifications: string[];
}

export interface WorkloadDraft {
  description: string;
  lines: WorkloadLineItem[];
}

export const PROVIDER_OPTIONS: Array<{ value: ProviderId; label: string }> = [
  { value: "openai", label: "OpenAI" },
  { value: "anthropic", label: "Anthropic" },
  { value: "google", label: "Google Gemini" },
  { value: "open_weight", label: "Open-Weight / Cloud" },
];

export const MODELS_BY_PROVIDER: Record<
  ProviderId,
  Array<{ value: string; label: string }>
> = {
  openai: [
    { value: "gpt-4o", label: "GPT-4o" },
    { value: "gpt-4o-mini", label: "GPT-4o mini" },
    { value: "o3-mini", label: "o3-mini" },
  ],
  anthropic: [
    { value: "claude-3-7-sonnet", label: "Claude 3.7 Sonnet" },
    { value: "claude-3-5-haiku", label: "Claude 3.5 Haiku" },
  ],
  google: [
    { value: "gemini-2.5-pro", label: "Gemini 2.5 Pro" },
    { value: "gemini-2.5-flash", label: "Gemini 2.5 Flash" },
  ],
  open_weight: [
    { value: "llama-3.3-70b", label: "Llama 3.3 70B" },
    { value: "deepseek-v3", label: "DeepSeek V3" },
    { value: "mistral-large", label: "Mistral Large" },
  ],
};

export const TASK_TYPE_OPTIONS: Array<{ value: TaskType; label: string }> = [
  { value: "chat", label: "Customer Chat / Assistant" },
  { value: "rag", label: "RAG / Document Q&A" },
  { value: "summarization", label: "Summarization" },
  { value: "classification", label: "Classification / Routing" },
  { value: "extraction", label: "Structured Extraction" },
  { value: "code_generation", label: "Code Generation" },
  { value: "evaluation", label: "Offline Evals / Batch" },
];

export const QUALITY_REQUIREMENT_OPTIONS: Array<{
  value: QualityRequirement;
  label: string;
}> = [
  { value: "frontier", label: "High (Frontier Reasoning)" },
  { value: "balanced", label: "Balanced (Quality & Cost)" },
  { value: "fast_economical", label: "Fast & Economical" },
];
