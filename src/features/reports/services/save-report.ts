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

export type SaveReportErrorCode =
  | "REPORT_SCHEMA_UNAVAILABLE"
  | "REPORT_LOOKUP_FAILED"
  | "REPORT_WRITE_FAILED"
  | "REPORT_CONFLICT"
  | "APP_URL_INVALID";

export class SaveReportError extends Error {
  constructor(
    readonly code: SaveReportErrorCode,
    message: string,
    readonly databaseCode?: string
  ) {
    super(message);
    this.name = "SaveReportError";
  }
}

interface DatabaseError {
  code?: string;
  message: string;
}

function isMissingReportSchema(error: DatabaseError): boolean {
  return ["42P01", "42703", "PGRST204", "PGRST205"].includes(
    error.code ?? ""
  );
}

function createStorageError(
  error: DatabaseError,
  operation: "lookup" | "write"
): SaveReportError {
  const code = error.code;
  console.error(`[reports] ${operation} failed:`, code, error.message);

  if (isMissingReportSchema(error)) {
    return new SaveReportError(
      "REPORT_SCHEMA_UNAVAILABLE",
      "Report storage is not initialized. Apply the Supabase migrations."
    );
  }

  return new SaveReportError(
    operation === "lookup" ? "REPORT_LOOKUP_FAILED" : "REPORT_WRITE_FAILED",
    operation === "lookup"
      ? "Unable to check for an existing report."
      : "Unable to save the report.",
    code
  );
}

function resolveBaseUrl(fallbackBaseUrl?: string): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/$/, "");
  const fallback = fallbackBaseUrl?.trim().replace(/\/$/, "");
  const baseUrl = configured || fallback;

  if (!baseUrl) {
    throw new SaveReportError(
      "APP_URL_INVALID",
      "Application URL is not configured."
    );
  }

  try {
    const parsedUrl = new URL(baseUrl);
    if (
      !["http:", "https:"].includes(parsedUrl.protocol) ||
      parsedUrl.username ||
      parsedUrl.password
    ) {
      throw new Error("Unsupported application URL.");
    }
    return parsedUrl.origin;
  } catch {
    throw new SaveReportError(
      "APP_URL_INVALID",
      "Set NEXT_PUBLIC_APP_URL to a valid HTTP(S) application origin."
    );
  }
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
    throw createStorageError(lookupError, "lookup");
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

      if (raceError) {
        throw createStorageError(raceError, "lookup");
      }

      if (raceExisting) {
        return {
          id: raceExisting.id,
          publicId: raceExisting.public_id,
          publicUrl: `${baseUrl}/report/${raceExisting.public_id}`,
          alreadyExisted: true,
        };
      }

      throw new SaveReportError(
        "REPORT_CONFLICT",
        "Report save conflicted with an existing record. Please retry."
      );
    }

    throw createStorageError(error, "write");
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
