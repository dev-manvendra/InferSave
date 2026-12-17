import type { ZodType } from "zod";

const GEMINI_API_BASE = process.env.LLM_BASE_API;
const DEFAULT_MODEL = process.env.LLM_MODEL || "gemini-3.5-flash-lite";
export const MAX_INPUT_LENGTH = 8_000;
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

    constructor(message: string, code: LLMErrorCode, statusCode = 500) {
        super(message);
        this.name = "LLMClientError";
        this.code = code;
        this.statusCode = statusCode;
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

function getApiKey(): string {
    if (typeof window !== "undefined") {
        throw new LLMClientError(
            "llmClient must only be used on the server.",
            "SERVER_ONLY",
            500
        );
    }

    const apiKey = process.env.LLM_API_KEY?.trim();
    if (!apiKey) {
        throw new LLMClientError(
            "LLM_API_KEY is not configured in environment variables.",
            "MISSING_API_KEY",
            500
        );
    }

    return apiKey;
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

    const model = options.model ?? process.env.LLM_MODEL?.trim() ?? DEFAULT_MODEL;
    const timeoutMs = Math.min(
        Math.max(1_000, options.timeoutMs ?? DEFAULT_TIMEOUT_MS),
        MAX_TIMEOUT_MS
    );

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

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

    try {
        const response = await fetch(
            `${GEMINI_API_BASE}/${encodeURIComponent(model)}:generateContent`,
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
                payload?.error?.message ?? `Gemini API returned HTTP ${response.status}.`;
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
                502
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
                `Gemini API request timed out after ${timeoutMs}ms.`,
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
            502
        );
    }

    if (options.schema) {
        const validated = options.schema.safeParse(parsed);
        if (!validated.success) {
            throw new LLMClientError(
                "Model JSON response failed schema validation.",
                "INVALID_RESPONSE",
                502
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
