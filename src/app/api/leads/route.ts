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

export async function POST(request: Request) {
  let allowance;
  try {
    allowance = await checkIpRateLimit(request, "leads");
  } catch (error) {
    if (error instanceof RateLimitServiceUnavailableError) {
      if (error.code === "RATE_LIMITING_NOT_CONFIGURED") {
        console.error("[/api/leads] Upstash rate limiting is not configured.");
      } else {
        console.error("[/api/leads] IP rate limiting unavailable:", error);
      }
    } else {
      console.error("[/api/leads] Unexpected rate limiting failure:", error);
    }
    return NextResponse.json(
      {
        error:
          error instanceof RateLimitServiceUnavailableError &&
          error.code === "RATE_LIMITING_NOT_CONFIGURED"
            ? "Lead submission is disabled until Upstash Redis is configured. Add UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN, then restart the server."
            : "Lead submission is temporarily unavailable. Please try again later.",
        code:
          error instanceof RateLimitServiceUnavailableError
            ? error.code
            : "RATE_LIMITING_UNAVAILABLE",
      },
      { status: 503 }
    );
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
      console.error("[/api/leads] Failed to verify report:", reportError.message);
      return NextResponse.json(
        { error: "Unable to verify the report. Please try again." },
        { status: 500 }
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
      console.error("[/api/leads] Failed to look up lead:", lookupError.message);
      return NextResponse.json(
        { error: "Unable to save your details. Please try again." },
        { status: 500 }
      );
    }

    let lead = existingLead;
    let status = 200;

    if (!lead) {
      const { data: insertedLead, error: insertError } = await supabase
        .from("leads")
        .insert({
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
          console.error(
            "[/api/leads] Failed to load duplicate lead:",
            duplicateLookupError?.message ?? insertError.message
          );
          return NextResponse.json(
            { error: "Unable to save your details. Please try again." },
            { status: 500 }
          );
        }

        lead = duplicateLead;
      } else if (insertError || !insertedLead) {
        console.error(
          "[/api/leads] Failed to save lead:",
          insertError?.message
        );
        return NextResponse.json(
          { error: "Unable to save your details. Please try again." },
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
        console.error(
          "[/api/leads] Failed to save email preference:",
          updateError?.message
        );
        return NextResponse.json(
          { error: "Your details were saved, but your email request could not be recorded." },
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
            error.statusCode
          );
          return NextResponse.json(
            {
              error:
                "Your details were saved, but the report email could not be sent. Please retry.",
              code: "EMAIL_DELIVERY_FAILED",
            },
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
        console.error(
          "[/api/leads] Failed to mark report email as sent:",
          sentStatusError.message
        );
        return NextResponse.json(
          {
            error:
              "Your details were saved, but email delivery could not be confirmed. Please retry.",
            code: "EMAIL_STATUS_UPDATE_FAILED",
          },
          { status: 502 }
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
