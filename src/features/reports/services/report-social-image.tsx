import { ImageResponse } from "next/og";
import { notFound } from "next/navigation";
import { formatUsd } from "@/features/cost-engine/currency";
import {
  getReportByPublicId,
  PUBLIC_REPORT_ID_PATTERN,
} from "./get-report";

export const reportSocialImageSize = {
  width: 1200,
  height: 630,
};

export const reportSocialImageContentType = "image/png";
export const reportSocialImageAlt =
  "Meterline report showing potential monthly LLM savings, current costs, and optimized costs.";

export async function createReportSocialImage(
  params: Promise<{ publicId: string }>
): Promise<ImageResponse> {
  const { publicId } = await params;
  if (!PUBLIC_REPORT_ID_PATTERN.test(publicId)) {
    notFound();
  }

  const saved = await getReportByPublicId(publicId);
  if (!saved) {
    notFound();
  }

  const { report } = saved;

  return new ImageResponse(
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        width: "100%",
        height: "100%",
        padding: "52px 64px",
        backgroundColor: "#f3f7f4",
        color: "#14251d",
        fontFamily: "Arial, sans-serif",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 42,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div
            style={{
              display: "flex",
              width: 40,
              height: 40,
              alignItems: "center",
              justifyContent: "center",
              borderRadius: 12,
              backgroundColor: "#17663e",
              color: "#ffffff",
              fontSize: 24,
              fontWeight: 700,
            }}
          >
            M
          </div>
          <span style={{ fontSize: 25, fontWeight: 700 }}>Meterline</span>
        </div>
        <span
          style={{
            color: "#557365",
            fontSize: 15,
            fontWeight: 700,
            letterSpacing: 2,
          }}
        >
          LLM COST OPTIMIZATION
        </span>
      </div>

      <div style={{ display: "flex", marginBottom: 32 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <span style={{ color: "#17663e", fontSize: 18, fontWeight: 700 }}>
            YOUR PERSONALIZED REPORT
          </span>
          <span style={{ fontSize: 42, fontWeight: 700, lineHeight: 1.15 }}>
            A clearer path to lower LLM spend.
          </span>
          <span style={{ color: "#557365", fontSize: 19 }}>
            See where your AI budget can go further.
          </span>
        </div>
      </div>

      <div
        style={{
          display: "flex",
          flex: 1,
          gap: 18,
          alignItems: "stretch",
        }}
      >
        <div
          style={{
            display: "flex",
            flex: 1.2,
            flexDirection: "column",
            justifyContent: "center",
            padding: "24px 28px",
            border: "1px solid #c6e4d1",
            borderRadius: 16,
            backgroundColor: "#e5f4eb",
          }}
        >
          <span
            style={{
              marginBottom: 12,
              color: "#32634c",
              fontSize: 14,
              fontWeight: 700,
              letterSpacing: 1.5,
            }}
          >
            POTENTIAL MONTHLY SAVINGS
          </span>
          <span style={{ color: "#17663e", fontSize: 48, fontWeight: 700 }}>
            {formatUsd(report.finalResult.monthlySavings)}
          </span>
        </div>

        <div
          style={{
            display: "flex",
            flex: 1,
            flexDirection: "column",
            justifyContent: "center",
            gap: 18,
            padding: "24px 28px",
            border: "1px solid #dce6e0",
            borderRadius: 16,
            backgroundColor: "#ffffff",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <span style={{ color: "#718078", fontSize: 14 }}>
              CURRENT MONTHLY COST
            </span>
            <span style={{ fontSize: 30, fontWeight: 700 }}>
              {formatUsd(report.baseline.currentMonthlyCost)}
            </span>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <span style={{ color: "#718078", fontSize: 14 }}>
              OPTIMIZED MONTHLY COST
            </span>
            <span style={{ color: "#17663e", fontSize: 30, fontWeight: 700 }}>
              {formatUsd(report.finalResult.optimizedMonthlyCost)}
            </span>
          </div>
        </div>
      </div>
    </div>,
    reportSocialImageSize
  );
}
