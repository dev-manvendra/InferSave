import { NextResponse } from "next/server";
import { z, ZodError } from "zod";
import { costOptimizationReportSchema } from "@/features/reports/schemas/report-schema";
import {
  SaveReportError,
  saveReport,
} from "@/features/reports/services/save-report";
import {
  InvalidJsonBodyError,
  readJsonBody,
  RequestBodyTooLargeError,
} from "@/lib/security/request-body";

const MAX_REPORT_BODY_BYTES = 256 * 1_024;

const saveReportRequestSchema = z.object({
  submissionId: z
    .string({ error: "Submission ID is required." })
    .trim()
    .min(1, "Submission ID must not be empty.")
    .max(128, "Submission ID is too long."),
  report: costOptimizationReportSchema,
});

export async function POST(request: Request) {
  let rawBody: unknown;
  try {
    rawBody = await readJsonBody(request, MAX_REPORT_BODY_BYTES);
  } catch (error) {
    if (error instanceof RequestBodyTooLargeError) {
      return NextResponse.json(
        {
          error: "Request body must be 256 KB or smaller.",
          code: "REQUEST_TOO_LARGE",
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
      },
      { status: 400 }
    );
  }

  const parsed = saveReportRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid report payload.",
        code: "VALIDATION_ERROR",
        issues: parsed.error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        })),
      },
      { status: 400 }
    );
  }

  try {
    const fallbackBaseUrl = new URL(request.url).origin;
    const saved = await saveReport({
      reportInput: parsed.data.report,
      submissionId: parsed.data.submissionId,
      fallbackBaseUrl,
    });

    return NextResponse.json(
      {
        id: saved.id,
        publicId: saved.publicId,
        publicUrl: saved.publicUrl,
        alreadyExisted: saved.alreadyExisted,
      },
      { status: saved.alreadyExisted ? 200 : 201 }
    );
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        {
          error: "Report failed schema validation.",
          code: "VALIDATION_ERROR",
        },
        { status: 400 }
      );
    }

    if (error instanceof SaveReportError) {
      const status =
        error.code === "REPORT_SCHEMA_UNAVAILABLE" ? 503 : 500;
      return NextResponse.json(
        {
          error: error.message,
          code: error.code,
        },
        { status }
      );
    }

    const message =
      error instanceof Error ? error.message : "Unable to save report.";

    if (message.includes("Missing Supabase environment variables")) {
      return NextResponse.json(
        {
          error: "Report storage is currently unavailable.",
          code: "STORAGE_UNAVAILABLE",
        },
        { status: 503 }
      );
    }

    console.error("[/api/reports] Failed to save report:", error);

    return NextResponse.json(
      {
        error: "Unable to save report. Please try again.",
        code: "SAVE_FAILED",
      },
      { status: 500 }
    );
  }
}
