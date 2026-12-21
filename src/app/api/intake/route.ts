import { NextResponse } from "next/server";
import { z } from "zod";
import { extractWorkloadFromDescription } from "@/features/workload/services/intakeService";
import { MAX_WORKLOAD_DESCRIPTION_LENGTH } from "@/features/workload/constants";
import { LLMClientError } from "@/lib/ai/llmClient";
import {
  DailyLlmBudgetExceededError,
  LlmBudgetServiceUnavailableError,
} from "@/lib/rate-limit/dailyLlmBudget";
import {
  checkIpRateLimit,
  type RateLimitDecision,
} from "@/lib/rate-limit/limiter";
import {
  InvalidJsonBodyError,
  readJsonBody,
  RequestBodyTooLargeError,
} from "@/lib/security/request-body";

const MIN_DESCRIPTION_LENGTH = 10;
const MAX_INTAKE_BODY_BYTES = 40 * 1_024;

const intakeRequestSchema = z.object({
  description: z
    .string({ error: "Workload description must be a string." })
    .trim()
    .min(
      MIN_DESCRIPTION_LENGTH,
      `Please provide at least ${MIN_DESCRIPTION_LENGTH} characters describing your LLM workload.`
    )
    .max(
      MAX_WORKLOAD_DESCRIPTION_LENGTH,
      `Description must be ${MAX_WORKLOAD_DESCRIPTION_LENGTH.toLocaleString()} characters or fewer.`
    ),
});

export async function POST(request: Request) {
  let allowance: RateLimitDecision;
  try {
    allowance = await checkIpRateLimit(request, "intake");
  } catch (error) {
    console.error("[/api/intake] IP rate limiting unavailable:", error);
    return NextResponse.json(
      {
        error:
          "AI intake protection is temporarily unavailable. Please use manual entry.",
        code: "RATE_LIMITING_UNAVAILABLE",
        manualEntryAvailable: true,
      },
      { status: 503 }
    );
  }

  if (!allowance.allowed) {
    const retryAfterSeconds = allowance.retryAfterSeconds ?? 60;
    return NextResponse.json(
      {
        error: `Too many AI extraction requests. Try again in ${retryAfterSeconds} seconds, or use manual entry.`,
        code: "RATE_LIMITED",
        manualEntryAvailable: true,
        retryAfterSeconds,
      },
      {
        status: 429,
        headers: { "Retry-After": String(retryAfterSeconds) },
      }
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await readJsonBody(request, MAX_INTAKE_BODY_BYTES);
  } catch (error) {
    if (error instanceof RequestBodyTooLargeError) {
      return NextResponse.json(
        {
          error: "Request body must be 40 KB or smaller.",
          code: "REQUEST_TOO_LARGE",
          manualEntryAvailable: true,
        },
        { status: 413 }
      );
    }

    return NextResponse.json(
      {
        error:
          error instanceof InvalidJsonBodyError
            ? error.message
            : "Request body could not be read.",
        code: "INVALID_JSON",
        manualEntryAvailable: true,
      },
      { status: 400 }
    );
  }

  const parsedBody = intakeRequestSchema.safeParse(rawBody);
  if (!parsedBody.success) {
    const firstIssue =
      parsedBody.error.issues[0]?.message ?? "Invalid workload description.";
    return NextResponse.json(
      {
        error: firstIssue,
        code: "INVALID_INPUT",
        manualEntryAvailable: true,
      },
      { status: 400 }
    );
  }

  try {
    const result = await extractWorkloadFromDescription(
      parsedBody.data.description
    );

    return NextResponse.json(
      {
        lines: result.lines,
        model: result.model,
        remainingRequests: allowance.remaining,
      },
      { status: 200 }
    );
  } catch (error) {
    if (error instanceof DailyLlmBudgetExceededError) {
      const message = `The daily AI budget of $${error.dailyCapUsd.toFixed(2)} has been reached. AI intake resets at 00:00 UTC; you can continue with manual entry.`;
      return NextResponse.json(
        {
          error: message,
          code: "DAILY_CAP_REACHED",
          manualEntryAvailable: true,
          retryAfterSeconds: error.retryAfterSeconds,
        },
        {
          status: 429,
          headers: { "Retry-After": String(error.retryAfterSeconds) },
        }
      );
    }

    if (error instanceof LlmBudgetServiceUnavailableError) {
      console.error("[/api/intake] AI budget service unavailable:", error);
      return NextResponse.json(
        {
          error:
            "AI intake is temporarily unavailable. Please use manual entry.",
          code: "BUDGET_SERVICE_UNAVAILABLE",
          manualEntryAvailable: true,
        },
        { status: 503 }
      );
    }

    if (error instanceof LLMClientError) {
      console.error("[/api/intake] Extraction failed:", error);
      const status =
        error.code === "MISSING_API_KEY"
          ? 503
          : error.code === "TIMEOUT"
            ? 504
            : error.statusCode;

      const userMessage =
        error.code === "MISSING_API_KEY"
          ? "AI workload extraction is currently unavailable. Please use Option B (manual entry)."
          : error.code === "TIMEOUT"
            ? "AI extraction timed out. Please try again or use Option B (manual entry)."
            : error.code === "INVALID_RESPONSE" || error.code === "EMPTY_RESPONSE"
              ? "The AI response could not be structured reliably. Please refine your description or use Option B (manual entry)."
              : "AI extraction is temporarily unavailable. Please try again or use Option B (manual entry).";

      return NextResponse.json(
        {
          error: userMessage,
          code: error.code,
          manualEntryAvailable: true,
        },
        { status }
      );
    }

    console.error("[/api/intake] Unexpected extraction failure:", error);
    return NextResponse.json(
      {
        error:
          "An unexpected error occurred during AI extraction. Please use Option B (manual entry).",
        code: "INTERNAL_ERROR",
        manualEntryAvailable: true,
      },
      { status: 500 }
    );
  }
}
