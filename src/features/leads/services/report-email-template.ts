function formatEmailSavings(amount: number): string {
  const roundedCents = Math.round(amount * 100);
  const hasCents = roundedCents % 100 !== 0;

  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: hasCents ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(amount);
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function createReportEmailTemplate({
  reportUrl,
  monthlySavings,
}: {
  reportUrl: string;
  monthlySavings: number;
}): { html: string; text: string } {
  const safeReportUrl = escapeHtml(reportUrl);
  const formattedSavings = formatEmailSavings(monthlySavings);

  return {
    html: `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Your Meterline report is ready</title>
  </head>
  <body style="margin:0;padding:0;background-color:#f3f5f4;font-family:Arial,Helvetica,sans-serif;color:#17221e;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f3f5f4;padding:32px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="width:100%;max-width:600px;background-color:#ffffff;border:1px solid #e2e8e4;border-radius:12px;overflow:hidden;">
            <tr>
              <td style="padding:24px 32px;background-color:#123b32;color:#ffffff;font-size:20px;font-weight:700;letter-spacing:0.2px;">
                Meterline
              </td>
            </tr>
            <tr>
              <td style="padding:32px;">
                <h1 style="margin:0 0 16px;font-size:26px;line-height:1.25;color:#17221e;">
                  Your LLM cost optimization report is ready.
                </h1>
                <p style="margin:0 0 12px;font-size:15px;line-height:1.6;color:#4b5b54;">
                  Thank you for using Meterline.
                </p>
                <p style="margin:0 0 24px;font-size:15px;line-height:1.6;color:#4b5b54;">
                  Your report contains your workload analysis, model recommendations, and potential cost savings.
                </p>
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:0 0 28px;background-color:#eff8f3;border:1px solid #cce8d8;border-radius:10px;">
                  <tr>
                    <td style="padding:20px 24px;">
                      <p style="margin:0 0 8px;font-size:11px;line-height:1.4;font-weight:700;letter-spacing:1px;color:#32634c;">
                        ESTIMATED MONTHLY SAVINGS
                      </p>
                      <p style="margin:0;font-size:36px;line-height:1.2;font-weight:700;color:#17663e;">
                        ${formattedSavings}
                      </p>
                      <p style="margin:8px 0 0;font-size:12px;line-height:1.5;color:#5a6e62;">
                        Potential savings based on the workload and assumptions in your report.
                      </p>
                    </td>
                  </tr>
                </table>
                <table role="presentation" cellspacing="0" cellpadding="0" style="margin:0 0 20px;">
                  <tr>
                    <td align="center" style="border-radius:7px;background-color:#17663e;">
                      <a href="${safeReportUrl}" style="display:inline-block;padding:14px 22px;color:#ffffff;text-decoration:none;font-size:15px;font-weight:700;">
                        View your optimization report
                      </a>
                    </td>
                  </tr>
                </table>
                <p style="margin:0 0 8px;font-size:12px;line-height:1.6;color:#65756d;">
                  If the button doesn&apos;t work, copy and paste this link into your browser:
                </p>
                <p style="margin:0;word-break:break-all;font-size:12px;line-height:1.6;">
                  <a href="${safeReportUrl}" style="color:#17663e;">${safeReportUrl}</a>
                </p>
              </td>
            </tr>
            <tr>
              <td style="padding:18px 32px;border-top:1px solid #e8edea;font-size:12px;line-height:1.6;color:#748179;">
                Meterline · LLM cost analysis and optimization
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`,
    text: `Meterline

Your LLM cost optimization report is ready.

Thank you for using Meterline.

Your report contains your workload analysis, model recommendations, and potential cost savings.

ESTIMATED MONTHLY SAVINGS
${formattedSavings}

Potential savings based on the workload and assumptions in your report.

View your optimization report:
${reportUrl}

Meterline - LLM cost analysis and optimization`,
  };
}
