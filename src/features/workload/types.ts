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
    { value: "gpt-6.3-astra", label: "GPT-6.3 Astra" },
    { value: "gpt-6.2-sol", label: "GPT-6.2 Sol" },
    { value: "gpt-6.1-terra", label: "GPT-6.1 Terra" },
    { value: "gpt-6-luna", label: "GPT-6 Luna" },
  ],
  anthropic: [
    { value: "claude-fable-5-2", label: "Claude Fable 5.2" },
    { value: "claude-opus-5-5", label: "Claude Opus 5.5" },
    { value: "claude-sonnet-5-5", label: "Claude Sonnet 5.5" },
    { value: "claude-haiku-5-5", label: "Claude Haiku 5.5" },
  ],
  google: [
    { value: "gemini-4-hydrogen", label: "Gemini 4 Hydrogen" },
    { value: "gemini-3.8-flash", label: "Gemini 3.8 Flash" },
    { value: "gemini-3.5-flash-lite", label: "Gemini 3.5 Flash-Lite" },
  ],
  open_weight: [
    { value: "mistral-large-4", label: "Mistral Large 4" },
    { value: "mistral-small-2603", label: "Mistral Small 4" },
    { value: "deepseek-v4-pro", label: "DeepSeek V4 Pro" },
    { value: "deepseek-flash", label: "DeepSeek V4.1 Flash 1214" },
    { value: "openai/gpt-oss-120b", label: "GPT-OSS 120B (Groq)" },
    { value: "openai/gpt-oss-20b", label: "GPT-OSS 20B (Groq)" },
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
