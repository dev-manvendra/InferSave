import "server-only";

import { randomUUID } from "node:crypto";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { costOptimizationReportSchema } from "../schemas/report-schema";
import type { CostOptimizationReport } from "../types/report";

export interface SaveReportResult {
  id: string;
  publicId: string;
  publicUrl: string;
  alreadyExisted: boolean;
}

export interface SaveReportOptions {
  reportInput: CostOptimizationReport;
  submissionId: string;
  fallbackBaseUrl?: string;
}

function resolveBaseUrl(fallbackBaseUrl?: string): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/$/, "");
  if (configured) return configured;

  const fallback = fallbackBaseUrl?.trim().replace(/\/$/, "");
  if (fallback) return fallback;

  throw new Error("Application URL is not configured.");
}

export async function saveReport(
  options: SaveReportOptions
): Promise<SaveReportResult> {
  const report = costOptimizationReportSchema.parse(options.reportInput);
  const submissionId = options.submissionId.trim();

  if (!submissionId) {
    throw new Error("Submission ID is required.");
  }

  const supabase = getSupabaseServerClient();
  const baseUrl = resolveBaseUrl(options.fallbackBaseUrl);

  // 1. Check whether a report for this submission already exists.
  const { data: existing, error: lookupError } = await supabase
    .from("reports")
    .select("id, public_id")
    .eq("submission_id", submissionId)
    .maybeSingle();

  if (lookupError) {
    console.error("Report lookup failed:", lookupError.message);
    throw new Error("Unable to verify existing report.");
  }

  if (existing) {
    return {
      id: existing.id,
      publicId: existing.public_id,
      publicUrl: `${baseUrl}/report/${existing.public_id}`,
      alreadyExisted: true,
    };
  }

  // 2. Otherwise, generate a secure public ID and save the report.
  const publicId = randomUUID();

  const { data, error } = await supabase
    .from("reports")
    .insert({
      public_id: publicId,
      submission_id: submissionId,
      report_data: report,
    })
    .select("id, public_id")
    .single();

  if (error) {
    // Handle concurrent duplicate submissions via unique constraint on submission_id.
    if (error.code === "23505") {
      const { data: raceExisting, error: raceError } = await supabase
        .from("reports")
        .select("id, public_id")
        .eq("submission_id", submissionId)
        .maybeSingle();

      if (!raceError && raceExisting) {
        return {
          id: raceExisting.id,
          publicId: raceExisting.public_id,
          publicUrl: `${baseUrl}/report/${raceExisting.public_id}`,
          alreadyExisted: true,
        };
      }
    }

    console.error("Report persistence failed:", error.message);
    throw new Error("Unable to save report.");
  }

  if (!data) {
    throw new Error("Unable to save report.");
  }

  return {
    id: data.id,
    publicId: data.public_id,
    publicUrl: `${baseUrl}/report/${data.public_id}`,
    alreadyExisted: false,
  };
}
