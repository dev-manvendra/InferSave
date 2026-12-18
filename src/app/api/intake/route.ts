import { NextResponse } from "next/server";
import { z } from "zod";
import { extractWorkloadFromDescription } from "@/features/workload/services/intakeService";
import { LLMClientError, MAX_INPUT_LENGTH } from "@/lib/ai/llmClient";
import {
  checkIntakeAllowance,
  getClientIdentifier,
} from "@/lib/rate-limit/limiter";

const MIN_DESCRIPTION_LENGTH = 10;

const intakeRequestSchema = z.object({
  description: z
    .string({ error: "Workload description must be a string." })
    .trim()
    .min(
      MIN_DESCRIPTION_LENGTH,
      `Please provide at least ${MIN_DESCRIPTION_LENGTH} characters describing your LLM workload.`
    )
    .max(
      MAX_INPUT_LENGTH,
      `Description must be ${MAX_INPUT_LENGTH.toLocaleString()} characters or fewer.`
    ),
});

export async function POST(request: Request) {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      {
        error: "Request body must be valid JSON.",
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

  const clientId = getClientIdentifier(request.headers);
  const allowance = checkIntakeAllowance(clientId);

  if (!allowance.allowed) {
    const isCapReached = allowance.reason === "DAILY_CAP_REACHED";
    const message = isCapReached
      ? "The daily AI extraction budget has been reached. You can continue using Option B (manual entry) at any time."
      : "Too many AI extraction requests. Please wait a moment or switch to Option B (manual entry).";

    return NextResponse.json(
      {
        error: message,
        code: allowance.reason,
        manualEntryAvailable: true,
        retryAfterSeconds: allowance.retryAfterSeconds,
      },
      {
        status: 429,
        headers: allowance.retryAfterSeconds
          ? { "Retry-After": String(allowance.retryAfterSeconds) }
          : undefined,
      }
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
        remainingRequests: allowance.remainingRequests,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("[/api/intake] Extraction failed:", error);

    if (error instanceof LLMClientError) {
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
