import type { ZodType } from "zod";
import { MAX_WORKLOAD_DESCRIPTION_LENGTH } from "@/features/workload/constants";

const DEFAULT_GEMINI_API_BASE =
  "https://generativelanguage.googleapis.com/v1beta/models";
const DEFAULT_MODEL = "gemini-3.5-flash-lite";
export const MAX_INPUT_LENGTH = MAX_WORKLOAD_DESCRIPTION_LENGTH;
export const DEFAULT_TIMEOUT_MS = 15_000;
export const MAX_TIMEOUT_MS = 30_000;

export type LLMErrorCode =
  | "SERVER_ONLY"
  | "MISSING_API_KEY"
  | "INVALID_INPUT"
  | "INPUT_TOO_LONG"
  | "TIMEOUT"
  | "UPSTREAM_ERROR"
  | "EMPTY_RESPONSE"
  | "INVALID_RESPONSE";

export class LLMClientError extends Error {
  readonly code: LLMErrorCode;
  readonly statusCode: number;
  readonly usage?: GenerateTextResult["usage"];

  constructor(
    message: string,
    code: LLMErrorCode,
    statusCode = 500,
    usage?: GenerateTextResult["usage"]
  ) {
    super(message);
    this.name = "LLMClientError";
    this.code = code;
    this.statusCode = statusCode;
    this.usage = usage;
  }
}

export interface GenerateTextOptions {
  prompt: string;
  systemInstruction?: string;
  model?: string;
  temperature?: number;
  maxOutputTokens?: number;
  maxInputLength?: number;
  timeoutMs?: number;
  responseMimeType?: "text/plain" | "application/json";
}

export interface GenerateTextResult {
  text: string;
  model: string;
  usage?: {
    promptTokens?: number;
    candidatesTokens?: number;
    totalTokens?: number;
  };
}

interface GeminiGenerateContentResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>;
    };
    finishReason?: string;
  }>;
  usageMetadata?: {
    promptTokenCount?: number;
    candidatesTokenCount?: number;
    totalTokenCount?: number;
  };
  error?: {
    code?: number;
    message?: string;
    status?: string;
  };
}

interface OpenAIChatCompletionsResponse {
  choices?: Array<{
    message?: {
      content?: string | null;
    };
    finish_reason?: string;
  }>;
  usage?: {
    prompt_tokens?: number;
    completion_tokens?: number;
    total_tokens?: number;
  };
  error?: {
    message?: string;
    type?: string;
    code?: string | number;
  };
}

function getApiKey(): string {
  if (typeof window !== "undefined") {
    throw new LLMClientError(
      "llmClient must only be used on the server.",
      "SERVER_ONLY",
      500
    );
  }

  const rawKey = process.env.LLM_API_KEY?.trim();
  const apiKey = rawKey?.replace(/^["']|["']$/g, "");
  if (!apiKey) {
    throw new LLMClientError(
      "LLM_API_KEY is not configured in environment variables.",
      "MISSING_API_KEY",
      500
    );
  }

  return apiKey;
}

function getApiBaseUrl(): string {
  const configured =
    process.env.LLM_BASE_URL?.trim() || process.env.LLM_BASE_API?.trim();
  const base = configured || DEFAULT_GEMINI_API_BASE;
  return base.replace(/\/+$/, "");
}

function isOpenAICompatibleBase(baseUrl: string): boolean {
  const normalized = baseUrl.toLowerCase();
  return normalized.endsWith("/openai") || normalized.endsWith("/v1");
}

export async function generateText(
  options: GenerateTextOptions
): Promise<GenerateTextResult> {
  const apiKey = getApiKey();
  const maxInputLength = Math.min(
    Math.max(1, options.maxInputLength ?? MAX_INPUT_LENGTH),
    MAX_INPUT_LENGTH
  );

  if (!options.prompt.trim()) {
    throw new LLMClientError(
      "Prompt must not be empty.",
      "INVALID_INPUT",
      400
    );
  }

  if (options.prompt.length > maxInputLength) {
    throw new LLMClientError(
      `Prompt exceeds maximum length of ${maxInputLength} characters.`,
      "INPUT_TOO_LONG",
      400
    );
  }

  const model = options.model ?? (process.env.LLM_MODEL?.trim() || DEFAULT_MODEL);
  const timeoutMs = Math.min(
    Math.max(1_000, options.timeoutMs ?? DEFAULT_TIMEOUT_MS),
    MAX_TIMEOUT_MS
  );
  const baseUrl = getApiBaseUrl();
  const useOpenAICompat = isOpenAICompatibleBase(baseUrl);

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    if (useOpenAICompat) {
      const messages: Array<{ role: "system" | "user"; content: string }> = [];
      if (options.systemInstruction) {
        messages.push({ role: "system", content: options.systemInstruction });
      }
      messages.push({ role: "user", content: options.prompt });

      const response = await fetch(`${baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          messages,
          temperature: options.temperature ?? 0.2,
          ...(options.maxOutputTokens !== undefined
            ? { max_tokens: options.maxOutputTokens }
            : {}),
          ...(options.responseMimeType === "application/json"
            ? { response_format: { type: "json_object" } }
            : {}),
        }),
        signal: controller.signal,
        cache: "no-store",
      });

      const payload = (await response
        .json()
        .catch(() => null)) as OpenAIChatCompletionsResponse | null;

      if (!response.ok) {
        const upstreamMsg =
          payload?.error?.message ??
          `LLM API returned HTTP ${response.status}.`;
        throw new LLMClientError(
          upstreamMsg,
          "UPSTREAM_ERROR",
          response.status >= 400 && response.status < 600
            ? response.status
            : 502
        );
      }

      const text = payload?.choices?.[0]?.message?.content?.trim() ?? "";
      if (!text) {
        throw new LLMClientError(
          "LLM API returned an empty response.",
          "EMPTY_RESPONSE",
          502,
          payload?.usage
            ? {
                promptTokens: payload.usage.prompt_tokens,
                candidatesTokens: payload.usage.completion_tokens,
                totalTokens: payload.usage.total_tokens,
              }
            : undefined
        );
      }

      return {
        text,
        model,
        usage: payload?.usage
          ? {
              promptTokens: payload.usage.prompt_tokens,
              candidatesTokens: payload.usage.completion_tokens,
              totalTokens: payload.usage.total_tokens,
            }
          : undefined,
      };
    }

    const body: Record<string, unknown> = {
      contents: [
        {
          role: "user",
          parts: [{ text: options.prompt }],
        },
      ],
      generationConfig: {
        temperature: options.temperature ?? 0.2,
        ...(options.maxOutputTokens !== undefined
          ? { maxOutputTokens: options.maxOutputTokens }
          : {}),
        ...(options.responseMimeType
          ? { responseMimeType: options.responseMimeType }
          : {}),
      },
    };

    if (options.systemInstruction) {
      body.systemInstruction = {
        parts: [{ text: options.systemInstruction }],
      };
    }

    const response = await fetch(
      `${baseUrl}/${encodeURIComponent(model)}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify(body),
        signal: controller.signal,
        cache: "no-store",
      }
    );

    const payload = (await response
      .json()
      .catch(() => null)) as GeminiGenerateContentResponse | null;

    if (!response.ok) {
      const upstreamMsg =
        payload?.error?.message ??
        `Gemini API returned HTTP ${response.status}.`;
      throw new LLMClientError(
        upstreamMsg,
        "UPSTREAM_ERROR",
        response.status >= 400 && response.status < 600
          ? response.status
          : 502
      );
    }

    const text =
      payload?.candidates?.[0]?.content?.parts
        ?.map((part) => part.text ?? "")
        .join("")
        .trim() ?? "";

    if (!text) {
      throw new LLMClientError(
        "Gemini API returned an empty response.",
        "EMPTY_RESPONSE",
        502,
        payload?.usageMetadata
          ? {
              promptTokens: payload.usageMetadata.promptTokenCount,
              candidatesTokens: payload.usageMetadata.candidatesTokenCount,
              totalTokens: payload.usageMetadata.totalTokenCount,
            }
          : undefined
      );
    }

    return {
      text,
      model,
      usage: payload?.usageMetadata
        ? {
            promptTokens: payload.usageMetadata.promptTokenCount,
            candidatesTokens: payload.usageMetadata.candidatesTokenCount,
            totalTokens: payload.usageMetadata.totalTokenCount,
          }
        : undefined,
    };
  } catch (error) {
    if (error instanceof LLMClientError) {
      throw error;
    }
    if (error instanceof Error && error.name === "AbortError") {
      throw new LLMClientError(
        `LLM API request timed out after ${timeoutMs}ms.`,
        "TIMEOUT",
        504
      );
    }
    throw new LLMClientError(
      error instanceof Error ? error.message : "Unexpected LLM client error.",
      "UPSTREAM_ERROR",
      502
    );
  } finally {
    clearTimeout(timeoutId);
  }
}

export interface GenerateJsonOptions<T>
  extends Omit<GenerateTextOptions, "responseMimeType"> {
  schema?: ZodType<T>;
}

function stripMarkdownCodeFences(raw: string): string {
  const trimmed = raw.trim();
  const match = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return match ? match[1].trim() : trimmed;
}

export async function generateJson<T>(
  options: GenerateJsonOptions<T>
): Promise<{ data: T; model: string; usage?: GenerateTextResult["usage"] }> {
  const result = await generateText({
    ...options,
    temperature: options.temperature ?? 0.1,
    responseMimeType: "application/json",
  });

  let parsed: unknown;
  try {
    parsed = JSON.parse(stripMarkdownCodeFences(result.text));
  } catch {
    throw new LLMClientError(
      "Model response was not valid JSON.",
      "INVALID_RESPONSE",
      502,
      result.usage
    );
  }

  if (options.schema) {
    const validated = options.schema.safeParse(parsed);
    if (!validated.success) {
      throw new LLMClientError(
        "Model JSON response failed schema validation.",
        "INVALID_RESPONSE",
        502,
        result.usage
      );
    }
    return {
      data: validated.data,
      model: result.model,
      usage: result.usage,
    };
  }

  return {
    data: parsed as T,
    model: result.model,
    usage: result.usage,
  };
}
