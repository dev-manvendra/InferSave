import "server-only";

import { createHash } from "node:crypto";
import { createReportEmailTemplate } from "./report-email-template";

export class ResendConfigurationError extends Error {
  constructor() {
    super("Resend email delivery is not configured.");
    this.name = "ResendConfigurationError";
  }
}

export class ResendDeliveryError extends Error {
  constructor(readonly statusCode?: number) {
    super("Resend could not deliver the report email.");
    this.name = "ResendDeliveryError";
  }
}

export function createReportEmailIdempotencyKey(
  email: string,
  reportPublicId: string
): string {
  const digest = createHash("sha256")
    .update(`${email}\0${reportPublicId}`)
    .digest("hex");
  return `report-email-${digest}`;
}

export async function sendReportEmail({
  email,
  reportUrl,
  monthlySavings,
  idempotencyKey,
}: {
  email: string;
  reportUrl: string;
  monthlySavings: number;
  idempotencyKey: string;
}): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim();

  if (!apiKey || !from) {
    throw new ResendConfigurationError();
  }

  const template = createReportEmailTemplate({ reportUrl, monthlySavings });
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
      subject: "Your Meterline cost optimization report is ready",
      html: template.html,
      text: template.text,
    }),
    signal: AbortSignal.timeout(10_000),
  });

  if (!response.ok) {
    throw new ResendDeliveryError(response.status);
  }
}
