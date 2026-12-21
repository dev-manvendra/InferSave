import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseServerClient } from "@/lib/supabase/server";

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

function getEmailIdempotencyKey(email: string, reportPublicId: string): string {
  const digest = createHash("sha256")
    .update(`${email}\0${reportPublicId}`)
    .digest("hex");
  return `report-email-${digest}`;
}

function getReportUrl(request: Request, reportPublicId: string): string {
  const baseUrl =
    process.env.NEXT_PUBLIC_APP_URL?.trim() || new URL(request.url).origin;
  return new URL(`/report/${reportPublicId}`, baseUrl).toString();
}

async function sendReportEmail({
  email,
  reportPublicId,
  request,
  idempotencyKey,
}: {
  email: string;
  reportPublicId: string;
  request: Request;
  idempotencyKey: string;
}): Promise<Response> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim();

  if (!apiKey || !from) {
    throw new Error("Resend email delivery is not configured.");
  }

  const reportUrl = getReportUrl(request, reportPublicId);
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "Idempotency-Key": idempotencyKey,
    },
    body: JSON.stringify({
      from,
      to: [email],
      subject: "Your InferSave cost optimization report",
      html: `<p>Your LLM cost optimization report is ready.</p><p><a href="${reportUrl}">View your report</a></p>`,
      text: `Your LLM cost optimization report is ready.\n\nView your report: ${reportUrl}`,
    }),
    signal: AbortSignal.timeout(10_000),
  });

  return response;
}

export async function POST(request: Request) {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Request body must be valid JSON.", code: "INVALID_JSON" },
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
      .select("id")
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

    const idempotencyKey = getEmailIdempotencyKey(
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
      let resendResponse: Response;
      try {
        resendResponse = await sendReportEmail({
          email: parsed.data.email,
          reportPublicId: parsed.data.reportPublicId,
          request,
          idempotencyKey,
        });
      } catch (error) {
        if (
          error instanceof Error &&
          error.message === "Resend email delivery is not configured."
        ) {
          return NextResponse.json(
            {
              error:
                "Your details were saved, but email delivery is not configured. Please try again later.",
              code: "EMAIL_NOT_CONFIGURED",
            },
            { status: 503 }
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

      if (!resendResponse.ok) {
        console.error(
          "[/api/leads] Resend rejected the email:",
          resendResponse.status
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
