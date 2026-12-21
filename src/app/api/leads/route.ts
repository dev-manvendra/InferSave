import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import {
  createReportEmailIdempotencyKey,
  ResendConfigurationError,
  ResendDeliveryError,
  sendReportEmail,
} from "@/features/leads/services/send-report-email";
import { costOptimizationReportSchema } from "@/features/reports/schemas/report-schema";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import {
  checkIpRateLimit,
  RateLimitServiceUnavailableError,
} from "@/lib/rate-limit/limiter";
import {
  InvalidJsonBodyError,
  readJsonBody,
  RequestBodyTooLargeError,
} from "@/lib/security/request-body";

const MAX_LEAD_BODY_BYTES = 4 * 1_024;
const DATABASE_SCHEMA_ERROR_CODES = new Set([
  "42P01",
  "42703",
  "PGRST204",
  "PGRST205",
]);

const leadRequestSchema = z.object({
  email: z
    .string()
    .trim()
    .max(254, "Email address is too long.")
    .email("Enter a valid email address.")
    .transform((email) => email.toLowerCase()),
  company: z
    .string()
    .trim()
    .max(150, "Company name must be 150 characters or fewer.")
    .nullish()
    .transform((value) => value || null),
  role: z
    .string()
    .trim()
    .max(100, "Role must be 100 characters or fewer.")
    .nullish()
    .transform((value) => value || null),
  monthlySpendBand: z
    .enum(["under_100", "100_999", "1000_4999", "5000_19999", "20000_plus"])
    .nullable()
    .optional(),
  reportPublicId: z.string().uuid("A valid report ID is required."),
  emailReportRequested: z.boolean().default(false),
});

function getReportUrl(request: Request, reportPublicId: string): string {
  const baseUrl =
    process.env.NEXT_PUBLIC_APP_URL?.trim() || new URL(request.url).origin;
  return new URL(`/report/${reportPublicId}`, baseUrl).toString();
}

function getRateLimitFailure(error: unknown): { error: string; code: string } {
  if (!(error instanceof RateLimitServiceUnavailableError)) {
    return {
      error: "Lead submission is temporarily unavailable. Please try again later.",
      code: "RATE_LIMITING_UNAVAILABLE",
    };
  }

  const messages = {
    RATE_LIMITING_NOT_CONFIGURED:
      "Lead submission is disabled until Upstash Redis is configured. Add UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN, then restart the server.",
    RATE_LIMITING_AUTH_FAILED:
      "Upstash rejected the Redis credentials. Verify the REST URL and token belong to the same database.",
    RATE_LIMITING_UNAVAILABLE:
      "Lead submission is temporarily unavailable because the rate-limit service could not be reached. Please try again later.",
    TRUSTED_IP_UNAVAILABLE:
      "Lead submission is unavailable because the hosting platform's trusted client IP is not configured.",
  } satisfies Record<RateLimitServiceUnavailableError["code"], string>;

  return { error: messages[error.code], code: error.code };
}

function isDatabaseSchemaError(error: { code?: string }): boolean {
  return DATABASE_SCHEMA_ERROR_CODES.has(error.code ?? "");
}

function leadSchemaUnavailableResponse() {
  return NextResponse.json(
    {
      error:
        "Lead storage is not initialized. Apply all SQL migrations in supabase/migrations/ to your Supabase project, then retry.",
      code: "LEAD_SCHEMA_NOT_READY",
    },
    { status: 503 }
  );
}

type LeadDatabaseOperation =
  | "REPORT_LOOKUP"
  | "LEAD_LOOKUP"
  | "LEAD_INSERT"
  | "LEAD_DUPLICATE_LOOKUP"
  | "LEAD_UPDATE"
  | "EMAIL_STATUS_UPDATE";

function leadDatabaseFailureResponse(
  operation: LeadDatabaseOperation,
  error: { code?: string },
  message = "Unable to save your details. Please try again."
) {
  console.error("[/api/leads] Database operation failed:", {
    operation,
    code: error.code ?? "UNKNOWN",
  });

  if (isDatabaseSchemaError(error)) {
    return leadSchemaUnavailableResponse();
  }

  if (error.code === "42501") {
    return NextResponse.json(
      {
        error:
          "Lead storage permissions are not configured for server writes. Verify the Supabase migrations and server key.",
        code: "LEAD_STORAGE_PERMISSION_DENIED",
      },
      { status: 503 }
    );
  }

  if (error.code === "23505") {
    return NextResponse.json(
      {
        error:
          "An existing lead record conflicts with this submission. Try again with the same report and email, or use another email address.",
        code: "LEAD_DUPLICATE_CONFLICT",
        databaseCode: error.code,
      },
      { status: 409 }
    );
  }

  return NextResponse.json(
    {
      error: message,
      code: `LEAD_${operation}_FAILED`,
      databaseCode: error.code ?? "UNKNOWN",
    },
    { status: 500 }
  );
}

export async function POST(request: Request) {
  let allowance;
  try {
    allowance = await checkIpRateLimit(request, "leads");
  } catch (error) {
    if (error instanceof RateLimitServiceUnavailableError) {
      if (error.code === "RATE_LIMITING_NOT_CONFIGURED") {
        console.error("[/api/leads] Upstash rate limiting is not configured.");
      } else if (error.code === "RATE_LIMITING_AUTH_FAILED") {
        console.error("[/api/leads] Upstash rejected the REST credentials.");
      } else if (error.code === "TRUSTED_IP_UNAVAILABLE") {
        console.error("[/api/leads] Trusted client IP is unavailable.");
      } else {
        console.error("[/api/leads] IP rate limiting unavailable:", error);
      }
    } else {
      console.error("[/api/leads] Unexpected rate limiting failure:", error);
    }
    return NextResponse.json(getRateLimitFailure(error), { status: 503 });
  }

  if (!allowance.allowed) {
    const retryAfterSeconds = allowance.retryAfterSeconds ?? 3_600;
    return NextResponse.json(
      {
        error: `Too many submissions. Try again in ${retryAfterSeconds} seconds.`,
        code: "RATE_LIMITED",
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
    rawBody = await readJsonBody(request, MAX_LEAD_BODY_BYTES);
  } catch (error) {
    if (error instanceof RequestBodyTooLargeError) {
      return NextResponse.json(
        { error: "Request body must be 4 KB or smaller.", code: "REQUEST_TOO_LARGE" },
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

  const parsed = leadRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? "Invalid lead details.",
        code: "VALIDATION_ERROR",
      },
      { status: 400 }
    );
  }

  try {
    const supabase = getSupabaseServerClient();
    const { data: report, error: reportError } = await supabase
      .from("reports")
      .select("id, report_data")
      .eq("public_id", parsed.data.reportPublicId)
      .maybeSingle();

    if (reportError) {
      return leadDatabaseFailureResponse(
        "REPORT_LOOKUP",
        reportError,
        "Unable to verify the report. Please try again."
      );
    }

    if (!report) {
      return NextResponse.json(
        { error: "The report could not be found." },
        { status: 404 }
      );
    }

    const parsedReport = costOptimizationReportSchema.safeParse(
      report.report_data
    );
    if (!parsedReport.success) {
      console.error(
        "[/api/leads] Saved report failed validation:",
        parsedReport.error.issues[0]?.message
      );
      return NextResponse.json(
        { error: "The report is unavailable for email delivery." },
        { status: 500 }
      );
    }

    const idempotencyKey = createReportEmailIdempotencyKey(
      parsed.data.email,
      parsed.data.reportPublicId
    );
    const { data: existingLead, error: lookupError } = await supabase
      .from("leads")
      .select(
        "id, email_report_requested, email_sent_at, idempotency_key"
      )
      .eq("email", parsed.data.email)
      .eq("report_public_id", parsed.data.reportPublicId)
      .limit(1)
      .maybeSingle();

    if (lookupError) {
      return leadDatabaseFailureResponse("LEAD_LOOKUP", lookupError);
    }

    let lead = existingLead;
    let status = 200;

    if (!lead) {
      const { data: insertedLead, error: insertError } = await supabase
        .from("leads")
        .insert({
          report_id: report.id,
          submission_key: randomUUID(),
          email: parsed.data.email,
          company_name: parsed.data.company,
          role: parsed.data.role,
          monthly_spend_band: parsed.data.monthlySpendBand ?? null,
          report_public_id: parsed.data.reportPublicId,
          email_report_requested: parsed.data.emailReportRequested,
          idempotency_key: idempotencyKey,
        })
        .select(
          "id, email_report_requested, email_sent_at, idempotency_key"
        )
        .single();

      if (insertError?.code === "23505") {
        const { data: duplicateLead, error: duplicateLookupError } =
          await supabase
            .from("leads")
            .select(
              "id, email_report_requested, email_sent_at, idempotency_key"
            )
            .eq("idempotency_key", idempotencyKey)
            .maybeSingle();

        if (duplicateLookupError || !duplicateLead) {
          if (duplicateLookupError) {
            return leadDatabaseFailureResponse(
              "LEAD_DUPLICATE_LOOKUP",
              duplicateLookupError
            );
          }
          return leadDatabaseFailureResponse("LEAD_INSERT", insertError);
        }

        lead = duplicateLead;
      } else if (insertError || !insertedLead) {
        if (insertError) {
          return leadDatabaseFailureResponse("LEAD_INSERT", insertError);
        }
        return NextResponse.json(
          {
            error: "The lead could not be saved. Please try again.",
            code: "LEAD_INSERT_FAILED",
          },
          { status: 500 }
        );
      } else {
        lead = insertedLead;
        status = 201;
      }
    }

    if (parsed.data.emailReportRequested && !lead.email_report_requested) {
      const { data: updatedLead, error: updateError } = await supabase
        .from("leads")
        .update({ email_report_requested: true })
        .eq("id", lead.id)
        .select(
          "id, email_report_requested, email_sent_at, idempotency_key"
        )
        .single();

      if (updateError || !updatedLead) {
        if (updateError) {
          return leadDatabaseFailureResponse(
            "LEAD_UPDATE",
            updateError,
            "Your details were saved, but your email request could not be recorded."
          );
        }
        return NextResponse.json(
          {
            error: "Your details were saved, but your email request could not be recorded.",
            code: "LEAD_UPDATE_FAILED",
          },
          { status: 500 }
        );
      }

      lead = updatedLead;
    }

    let reportEmailSent = Boolean(lead.email_sent_at);
    if (lead.email_report_requested && !reportEmailSent) {
      try {
        await sendReportEmail({
          email: parsed.data.email,
          reportUrl: getReportUrl(request, parsed.data.reportPublicId),
          monthlySavings: parsedReport.data.finalResult.monthlySavings,
          idempotencyKey,
        });
      } catch (error) {
        if (error instanceof ResendConfigurationError) {
          console.error("[/api/leads] Report email not sent: Resend is not configured.");
          return NextResponse.json(
            {
              error:
                "Your details were saved, but email delivery is not configured. Please try again later.",
              code: "EMAIL_NOT_CONFIGURED",
            },
            { status: 503 }
          );
        }

        if (error instanceof ResendDeliveryError) {
          console.error(
            "[/api/leads] Resend rejected the email:",
            { statusCode: error.statusCode, code: error.code }
          );

          const errorByCode = {
            RESEND_AUTH_FAILED: {
              error:
                "Your details were saved, but Resend rejected the API key. Verify RESEND_API_KEY, then retry.",
              code: "RESEND_AUTH_FAILED",
            },
            EMAIL_SENDER_NOT_VERIFIED: {
              error:
                "Your details were saved, but the sender domain is not verified in Resend. Verify the domain used by EMAIL_FROM, then retry.",
              code: "EMAIL_SENDER_NOT_VERIFIED",
            },
            RESEND_REQUEST_REJECTED: {
              error:
                "Your details were saved, but Resend rejected the email request. Check the email configuration and retry.",
              code: "RESEND_REQUEST_REJECTED",
            },
          } satisfies Record<
            ResendDeliveryError["code"],
            { error: string; code: string }
          >;

          return NextResponse.json(
            errorByCode[error.code],
            { status: 502 }
          );
        }

        console.error("[/api/leads] Resend request failed:", error);
        return NextResponse.json(
          {
            error:
              "Your details were saved, but the report email could not be sent. Please retry.",
            code: "EMAIL_DELIVERY_FAILED",
          },
          { status: 502 }
        );
      }

      const { error: sentStatusError } = await supabase
        .from("leads")
        .update({ email_sent_at: new Date().toISOString() })
        .eq("id", lead.id)
        .is("email_sent_at", null);

      if (sentStatusError) {
        return leadDatabaseFailureResponse(
          "EMAIL_STATUS_UPDATE",
          sentStatusError,
          "Your details were saved, but email delivery could not be confirmed. Please retry."
        );
      }

      reportEmailSent = true;
      console.info("[/api/leads] Report email delivered successfully.");
    } else if (reportEmailSent) {
      console.info("[/api/leads] Duplicate report email skipped; already sent.");
    }

    return NextResponse.json(
      { success: true, reportEmailSent },
      { status }
    );
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes("Missing Supabase environment variables")
    ) {
      return NextResponse.json(
        { error: "Lead storage is currently unavailable." },
        { status: 503 }
      );
    }

    console.error("[/api/leads] Lead submission failed:", error);
    return NextResponse.json(
      { error: "Unable to save your details. Please try again." },
      { status: 500 }
    );
  }
}
